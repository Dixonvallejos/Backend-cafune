import { Router } from 'express';
import { obtenerVistas } from '../controllers/vistas.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);
router.get('/', obtenerVistas);
export default router;
