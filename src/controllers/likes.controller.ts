import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

export async function darLike(req: AuthRequest, res: Response) {
  try {
    const deUsuarioId = req.usuarioId!;
    const { a_usuario_id } = req.body;

    if (!a_usuario_id) {
      return res.status(400).json({ error: 'Falta a_usuario_id' });
    }

    if (deUsuarioId === Number(a_usuario_id)) {
      return res.status(400).json({ error: 'No puedes darte like a ti mismo' });
    }

    const userRes = await query('SELECT corazones, es_premium FROM usuarios WHERE id = $1', [deUsuarioId]);
    if (userRes.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    const { corazones, es_premium } = userRes.rows[0];

    if (!es_premium && corazones <= 0) {
      return res.status(403).json({ error: 'Sin corazones. Necesitas Love Pass o esperar regeneración.' });
    }

    await query(
      'INSERT INTO likes (de_usuario_id, a_usuario_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [deUsuarioId, a_usuario_id]
    );

    const matchRes = await query(
      'SELECT id FROM matches WHERE (usuario1_id = $1 AND usuario2_id = $2) OR (usuario1_id = $2 AND usuario2_id = $1)',
      [deUsuarioId, a_usuario_id]
    );

    res.json({
      mensaje: 'Like enviado',
      es_match: matchRes.rows.length > 0,
      match_id: matchRes.rows[0]?.id || null,
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}

export async function obtenerLikesRecibidos(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;

    const result = await query(
      `SELECT u.id, u.nombre, u.genero, u.biografia, u.ubicacion_texto,
              EXTRACT(YEAR FROM AGE(CURRENT_DATE, u.fecha_nacimiento)) AS edad,
              (SELECT url FROM fotos WHERE usuario_id = u.id ORDER BY orden LIMIT 1) AS foto_principal,
              l.creado_en
       FROM likes l
       JOIN usuarios u ON u.id = l.de_usuario_id
       WHERE l.a_usuario_id = $1
         AND NOT EXISTS (
           SELECT 1 FROM likes l2
           WHERE l2.de_usuario_id = $1 AND l2.a_usuario_id = u.id
         )
       ORDER BY l.creado_en DESC
       LIMIT 50`,
      [usuarioId]
    );

    res.json({ likes: result.rows });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}
