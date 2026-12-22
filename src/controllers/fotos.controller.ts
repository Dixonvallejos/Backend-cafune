import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads/fotos';
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const nombre = `foto_${Date.now()}_${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, nombre);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const esImagenPorMime = file.mimetype.startsWith('image/');
    const extensionesValidas = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.heic', '.heif'];
    const ext = path.extname(file.originalname).toLowerCase();
    const esImagenPorExtension = extensionesValidas.includes(ext);

    if (esImagenPorMime || esImagenPorExtension) {
      cb(null, true);
    } else {
      cb(new Error('Solo se permiten archivos de imagen'));
    }
  },
});

export async function subirFoto(req: AuthRequest, res: Response) {
  console.log('=== subirFoto ===');
  console.log('req.file:', req.file);
  console.log('req.usuarioId:', req.usuarioId);
  console.log('req.body:', req.body);

  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No se recibió ninguna imagen' });
    }
    const usuarioId = req.usuarioId!;
    const url = `/uploads/fotos/${req.file.filename}`;
    const esPerfil = req.body.es_perfil === 'true' || req.body.es_perfil === true;

    console.log('esPerfil:', esPerfil);

    let orden: number;
    if (esPerfil) {
      // Si es foto de perfil, desplazamos todas las demás +1
      await query(
        'UPDATE fotos SET orden = orden + 1 WHERE usuario_id = $1',
        [usuarioId]
      );
      orden = 0;
    } else {
      const count = await query('SELECT COUNT(*) FROM fotos WHERE usuario_id = $1', [usuarioId]);
      orden = Number(count.rows[0].count);
    }

    const result = await query(
      'INSERT INTO fotos (usuario_id, url, orden) VALUES ($1, $2, $3) RETURNING id, url, orden',
      [usuarioId, url, orden]
    );
    console.log('result:', result.rows);

    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    console.error('ERROR en subirFoto:', err.message);
    console.error('Stack:', err.stack);
    res.status(500).json({ error: 'Error al subir foto', detalle: err.message });
  }
}

export async function listarFotos(req: AuthRequest, res: Response) {
  try {
    const result = await query(
      'SELECT id, url, orden FROM fotos WHERE usuario_id = $1 ORDER BY orden',
      [req.usuarioId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
}

export async function borrarFoto(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;
    const fotoId = Number(req.params.id);

    // Verificar que la foto pertenece al usuario
    const fotoRes = await query(
      'SELECT id, url FROM fotos WHERE id = $1 AND usuario_id = $2',
      [fotoId, usuarioId]
    );

    if (fotoRes.rows.length === 0) {
      return res.status(404).json({ error: 'Foto no encontrada' });
    }

    const url = fotoRes.rows[0].url;

    // Borrar de la base de datos
    await query('DELETE FROM fotos WHERE id = $1 AND usuario_id = $2', [fotoId, usuarioId]);

    // Borrar el archivo físico
    const filename = path.basename(url);
    const filepath = path.join(UPLOAD_DIR, filename);
    if (fs.existsSync(filepath)) {
      fs.unlinkSync(filepath);
    }

    // Renumerar las fotos restantes (para que no queden huecos)
    await query(
      `UPDATE fotos SET orden = sub.rn - 1
       FROM (
         SELECT id, ROW_NUMBER() OVER (PARTITION BY usuario_id ORDER BY orden) AS rn
         FROM fotos
         WHERE usuario_id = $1
       ) sub
       WHERE fotos.id = sub.id`,
      [usuarioId]
    );

    res.json({ mensaje: 'Foto borrada' });
  } catch (err: any) {
    console.error('ERROR en borrarFoto:', err.message);
    res.status(500).json({ error: 'Error al borrar foto', detalle: err.message });
  }
}
