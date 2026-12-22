import { Router } from 'express';
import { registro, login } from '../controllers/auth.controller';

const router = Router();
router.post('/register', registro);
router.post('/login', login);

export default router;
