import { Router } from 'express';
import { obtenerMatches } from '../controllers/matches.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);
router.get('/', obtenerMatches);
export default router;
