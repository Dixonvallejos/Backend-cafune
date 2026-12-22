import { Router } from 'express';
import {
  bloquearUsuario,
  desbloquearUsuario,
  listarBloqueados,
} from '../controllers/bloqueos.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

router.get('/', listarBloqueados);
router.post('/:id', bloquearUsuario);
router.delete('/:id', desbloquearUsuario);

export default router;
