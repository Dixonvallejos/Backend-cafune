import { Router } from 'express';
import {
  obtenerPerfil,
  actualizarPerfil,
  obtenerPerfilPublico,
} from '../controllers/perfil.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);

router.get('/', obtenerPerfil);
router.put('/', actualizarPerfil);
router.get('/:id', obtenerPerfilPublico);

export default router;
