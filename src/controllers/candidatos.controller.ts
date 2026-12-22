import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

export async function obtenerCandidatos(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;

    const usuarioRes = await query(
      'SELECT genero, orientacion, busca, latitud, longitud, fecha_nacimiento FROM usuarios WHERE id = $1',
      [usuarioId]
    );
    if (usuarioRes.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    const yo = usuarioRes.rows[0];

    const edad = Math.floor((Date.now() - new Date(yo.fecha_nacimiento).getTime()) / (365.25 * 24 * 60 * 60 * 1000));
    const edadMin = Math.max(18, edad - 10);
    const edadMax = edad + 10;

    const filtroBusca = yo.busca === 'Hombres' ? 'Hombre' :
                        yo.busca === 'Mujeres' ? 'Mujer' : null;

    const candidatosRes = await query(
      `SELECT u.id, u.nombre, u.genero, u.orientacion, u.biografia, u.ubicacion_texto,
              u.latitud, u.longitud, u.fecha_nacimiento, u.intencion, u.estado_civil,
              EXTRACT(YEAR FROM AGE(CURRENT_DATE, u.fecha_nacimiento)) AS edad,
              (SELECT COUNT(*) FROM usuarios_intereses ui
               WHERE ui.usuario_id = u.id AND ui.interes_id IN (
                 SELECT interes_id FROM usuarios_intereses WHERE usuario_id = $1
               )) AS intereses_en_comun,
              (SELECT json_agg(json_build_object('id', i.id, 'nombre', i.nombre, 'icono', i.icono))
               FROM usuarios_intereses ui
               JOIN intereses i ON i.id = ui.interes_id
               WHERE ui.usuario_id = u.id) AS intereses,
              (SELECT url FROM fotos WHERE usuario_id = u.id ORDER BY orden LIMIT 1) AS foto_principal,
              (SELECT json_agg(json_build_object('id', f.id, 'url', f.url, 'orden', f.orden) ORDER BY f.orden)
               FROM fotos f WHERE f.usuario_id = u.id) AS fotos
       FROM usuarios u
       WHERE u.id <> $1
         AND u.activo = TRUE
         AND u.eliminado = FALSE
         AND ($2::text IS NULL OR u.genero = $2::genero_enum)
         AND ($3::text IS NULL OR u.busca = $3::busca_enum)
         AND u.fecha_nacimiento BETWEEN CURRENT_DATE - INTERVAL '${edadMax} years'
                                     AND CURRENT_DATE - INTERVAL '${edadMin} years'
         AND NOT EXISTS (SELECT 1 FROM likes WHERE de_usuario_id = $1 AND a_usuario_id = u.id)
       ORDER BY intereses_en_comun DESC, u.creado_en DESC
       LIMIT 20`,
      [usuarioId, filtroBusca, yo.busca === 'Hombres' ? 'Mujeres' : yo.busca === 'Mujeres' ? 'Hombres' : null]
    );

    res.json({ candidatos: candidatosRes.rows });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor', detalle: err.message });
  }
}
