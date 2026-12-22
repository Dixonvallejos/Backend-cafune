import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { iniciarWebSocket } from './websocket';

import authRoutes from './routes/auth.routes';
import perfilRoutes from './routes/perfil.routes';
import fotosRoutes from './routes/fotos.routes';
import candidatosRoutes from './routes/candidatos.routes';
import likesRoutes from './routes/likes.routes';
import matchesRoutes from './routes/matches.routes';
import vistasRoutes from './routes/vistas.routes';
import chatRoutes from './routes/chat.routes';
import bloqueosRoutes from './routes/bloqueos.routes';
import { pool } from './config/db';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const allowedPatterns = [
      /^http:\/\/localhost(:\d+)?$/,
      /^http:\/\/127\.0\.0\.1(:\d+)?$/,
      /^http:\/\/192\.168\.59\.\d+(:\d+)?$/,
    ];
    const ok = allowedPatterns.some((p) => p.test(origin));
    return ok ? callback(null, true) : callback(new Error('CORS no permitido'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '10mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ error: 'Demasiados intentos, esperá unos minutos' });
  },
});

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/perfil', perfilRoutes);
app.use('/api/fotos', fotosRoutes);
app.use('/api/candidatos', candidatosRoutes);
app.use('/api/likes', likesRoutes);
app.use('/api/matches', matchesRoutes);
app.use('/api/vistas', vistasRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/bloqueos', bloqueosRoutes);

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'conectada' });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'desconectada' });
  }
});

app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Error no capturado:', err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Cafune backend corriendo en http://0.0.0.0:${PORT}`);
  console.log(`📊 Health check: http://192.168.59.200:${PORT}/api/health`);
  console.log(`🌐 Aceptando conexiones desde la red local (192.168.59.x)`);
});

iniciarWebSocket(server);
