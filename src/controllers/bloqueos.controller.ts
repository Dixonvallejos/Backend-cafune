import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

export async function bloquearUsuario(req: AuthRequest, res: Response) {
  try {
    const bloqueadorId = req.usuarioId!;
    const bloqueadoId = Number(req.params.id);

    if (bloqueadorId === bloqueadoId) {
      return res.status(400).json({ error: 'No puedes bloquearte a ti mismo' });
    }

    await query(
      `INSERT INTO bloqueos (bloqueador_id, bloqueado_id)
       VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [bloqueadorId, bloqueadoId]
    );

    res.json({ mensaje: 'Usuario bloqueado' });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}

export async function desbloquearUsuario(req: AuthRequest, res: Response) {
  try {
    const bloqueadorId = req.usuarioId!;
    const bloqueadoId = Number(req.params.id);

    await query(
      'DELETE FROM bloqueos WHERE bloqueador_id = $1 AND bloqueado_id = $2',
      [bloqueadorId, bloqueadoId]
    );

    res.json({ mensaje: 'Usuario desbloqueado' });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}

export async function listarBloqueados(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;

    const result = await query(
      `SELECT u.id, u.nombre,
              (SELECT url FROM fotos WHERE usuario_id = u.id ORDER BY orden LIMIT 1) AS foto_principal
       FROM bloqueos b
       JOIN usuarios u ON u.id = b.bloqueado_id
       WHERE b.bloqueador_id = $1
       ORDER BY b.creado_en DESC`,
      [usuarioId]
    );

    res.json({ bloqueados: result.rows });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}
