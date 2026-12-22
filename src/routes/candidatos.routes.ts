import { Router } from 'express';
import { obtenerCandidatos } from '../controllers/candidatos.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);
router.get('/', obtenerCandidatos);
export default router;
