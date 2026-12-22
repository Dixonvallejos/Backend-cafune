import { Router } from 'express';
import { obtenerMensajes, enviarMensaje } from '../controllers/chat.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);
router.get('/:matchId/mensajes', obtenerMensajes);
router.post('/:matchId/mensajes', enviarMensaje);
export default router;
