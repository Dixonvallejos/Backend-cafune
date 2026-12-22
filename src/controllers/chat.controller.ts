import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import { notificarMensajeNuevo } from '../websocket';

export async function obtenerMensajes(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;
    const matchId = Number(req.params.matchId);

    const matchRes = await query(
      'SELECT id FROM matches WHERE id = $1 AND (usuario1_id = $2 OR usuario2_id = $2)',
      [matchId, usuarioId]
    );
    if (matchRes.rows.length === 0) {
      return res.status(403).json({ error: 'No tienes acceso a este chat' });
    }

    const result = await query(
      `SELECT m.id, m.contenido, m.de_usuario_id, m.leido, m.creado_en,
              u.nombre AS de_nombre
       FROM mensajes m
       JOIN usuarios u ON u.id = m.de_usuario_id
       WHERE m.match_id = $1
       ORDER BY m.creado_en ASC`,
      [matchId]
    );

    await query(
      'UPDATE mensajes SET leido = TRUE WHERE match_id = $1 AND de_usuario_id <> $2 AND leido = FALSE',
      [matchId, usuarioId]
    );

    res.json({ mensajes: result.rows });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}

export async function enviarMensaje(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;
    const matchId = Number(req.params.matchId);
    const { contenido } = req.body;

    if (!contenido || contenido.trim().length === 0) {
      return res.status(400).json({ error: 'El mensaje no puede estar vacío' });
    }

    const matchRes = await query(
      'SELECT id, usuario1_id, usuario2_id FROM matches WHERE id = $1 AND (usuario1_id = $2 OR usuario2_id = $2)',
      [matchId, usuarioId]
    );
    if (matchRes.rows.length === 0) {
      return res.status(403).json({ error: 'No tienes acceso a este chat' });
    }

    const result = await query(
      'INSERT INTO mensajes (match_id, de_usuario_id, contenido) VALUES ($1, $2, $3) RETURNING id, contenido, de_usuario_id, creado_en',
      [matchId, usuarioId, contenido.trim()]
    );

    const mensajeCreado = result.rows[0];

    // Obtener el nombre del usuario que envía
    const usuarioRes = await query(
      'SELECT nombre FROM usuarios WHERE id = $1',
      [usuarioId]
    );
    const mensajeConNombre = {
      ...mensajeCreado,
      de_nombre: usuarioRes.rows[0]?.nombre ?? '',
    };

    // Notificar por WebSocket
    const { usuario1_id, usuario2_id } = matchRes.rows[0];
    notificarMensajeNuevo(matchId, usuario1_id, usuario2_id, mensajeConNombre);

    res.status(201).json(mensajeConNombre);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}
