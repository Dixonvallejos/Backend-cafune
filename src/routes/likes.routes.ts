import { Router } from 'express';
import { darLike, obtenerLikesRecibidos } from '../controllers/likes.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);
router.post('/', darLike);
router.get('/recibidos', obtenerLikesRecibidos);

export default router;
