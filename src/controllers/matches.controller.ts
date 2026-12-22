import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

export async function obtenerMatches(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;

    const result = await query(
      `SELECT
          m.id AS match_id,
          m.creado_en,
          u.id AS usuario_id,
          u.nombre,
          u.biografia,
          u.ubicacion_texto,
          (
            SELECT url
            FROM fotos
            WHERE usuario_id = u.id
            ORDER BY orden
            LIMIT 1
          ) AS foto_principal,
          (
            SELECT COUNT(*)
            FROM mensajes
            WHERE match_id = m.id
              AND leido = FALSE
              AND de_usuario_id <> $1
          ) AS no_leidos,
          (
            SELECT contenido
            FROM mensajes
            WHERE match_id = m.id
            ORDER BY creado_en DESC
            LIMIT 1
          ) AS ultimo_mensaje
       FROM matches m
       JOIN usuarios u
         ON u.id = CASE
           WHEN m.usuario1_id = $1 THEN m.usuario2_id
           ELSE m.usuario1_id
         END
       WHERE (m.usuario1_id = $1 OR m.usuario2_id = $1)
         AND NOT EXISTS (
           SELECT 1
           FROM bloqueos b
           WHERE (b.bloqueador_id = $1 AND b.bloqueado_id = u.id)
              OR (b.bloqueador_id = u.id AND b.bloqueado_id = $1)
         )
       ORDER BY m.creado_en DESC`,
      [usuarioId],
    );

    return res.json({ matches: result.rows });
  } catch (err: any) {
    console.error(err);
    return res.status(500).json({
      error: 'Error del servidor',
      detalle: err.message,
    });
  }
}
