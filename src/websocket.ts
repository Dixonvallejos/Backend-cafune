import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import jwt from 'jsonwebtoken';

interface ClienteConectado {
  ws: WebSocket;
  usuarioId: number;
  matchIds: Set<number>;
}

const clientes: ClienteConectado[] = [];

export function iniciarWebSocket(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token) {
      ws.close(1008, 'Token requerido');
      return;
    }

    let usuarioId: number;
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET!) as { id: number };
      usuarioId = payload.id;
    } catch {
      ws.close(1008, 'Token inválido');
      return;
    }

    const cliente: ClienteConectado = {
      ws,
      usuarioId,
      matchIds: new Set(),
    };
    clientes.push(cliente);
    console.log(`🔌 Cliente conectado: usuario ${usuarioId}`);

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'suscribir' && Array.isArray(msg.matchIds)) {
          cliente.matchIds = new Set(msg.matchIds);
        }
      } catch (e) {
        console.error('Mensaje WS inválido:', e);
      }
    });

    ws.on('close', () => {
      const idx = clientes.indexOf(cliente);
      if (idx >= 0) clientes.splice(idx, 1);
      console.log(`🔌 Cliente desconectado: usuario ${usuarioId}`);
    });
  });

  console.log('🔌 WebSocket server listo en /ws');
  return wss;
}

export function notificarMensajeNuevo(
  matchId: number,
  usuario1Id: number,
  usuario2Id: number,
  mensaje: any,
) {
  const payload = JSON.stringify({
    type: 'mensaje_nuevo',
    matchId,
    mensaje,
  });

  for (const cliente of clientes) {
    if (
      cliente.matchIds.has(matchId) ||
      cliente.usuarioId === usuario1Id ||
      cliente.usuarioId === usuario2Id
    ) {
      if (cliente.ws.readyState === WebSocket.OPEN) {
        cliente.ws.send(payload);
      }
    }
  }
}
