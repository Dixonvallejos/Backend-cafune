import { Router } from 'express';
import { upload, subirFoto, listarFotos, borrarFoto } from '../controllers/fotos.controller';
import { authMiddleware } from '../middleware/auth';

const router = Router();
router.use(authMiddleware);
router.post('/', upload.single('foto'), subirFoto);
router.get('/', listarFotos);
router.delete('/:id', borrarFoto);

export default router;
