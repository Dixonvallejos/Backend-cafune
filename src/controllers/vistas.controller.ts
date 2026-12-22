import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

export async function obtenerVistas(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;

    // Los primeros 3 que vieron tu perfil (más recientes)
    const result = await query(
      `SELECT u.id, u.nombre, u.biografia, u.ubicacion_texto,
              (SELECT url FROM fotos WHERE usuario_id = u.id ORDER BY orden LIMIT 1) AS foto_principal,
              vp.creado_en
       FROM vistas_perfil vp
       JOIN usuarios u ON u.id = vp.vio_usuario_id
       WHERE vp.visto_usuario_id = $1
       ORDER BY vp.creado_en DESC
       LIMIT 3`,
      [usuarioId]
    );

    // Contar total de vistas
    const totalRes = await query(
      'SELECT COUNT(*) FROM vistas_perfil WHERE visto_usuario_id = $1',
      [usuarioId]
    );

    res.json({
      vistas: result.rows,
      total_vistas: Number(totalRes.rows[0].count),
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}
