import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

export async function obtenerPerfil(req: AuthRequest, res: Response) {
  try {
    const id = req.usuarioId!;
    const result = await query(
      `SELECT id, uuid, email, nombre, fecha_nacimiento, genero, orientacion, busca,
              biografia, ubicacion_texto, latitud, longitud, intencion, estado_civil,
              corazones, corazones_max, es_premium, love_pass_expira, verificado, creado_en
       FROM usuarios WHERE id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const usuario = result.rows[0];

    const intereses = await query(
      `SELECT i.id, i.categoria, i.nombre, i.icono
       FROM intereses i
       JOIN usuarios_intereses ui ON ui.interes_id = i.id
       WHERE ui.usuario_id = $1`,
      [id]
    );
    usuario.intereses = intereses.rows;

    const fotos = await query(
      'SELECT id, url, orden FROM fotos WHERE usuario_id = $1 ORDER BY orden',
      [id]
    );
    usuario.fotos = fotos.rows;

    res.json(usuario);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
}

export async function actualizarPerfil(req: AuthRequest, res: Response) {
  try {
    const id = req.usuarioId!;
    const {
      nombre, biografia, ubicacion_texto, latitud, longitud, intencion,
      genero, orientacion, busca, fecha_nacimiento, estado_civil, intereses
    } = req.body;

    const result = await query(
      `UPDATE usuarios SET
        nombre = COALESCE($1, nombre),
        biografia = COALESCE($2, biografia),
        ubicacion_texto = COALESCE($3, ubicacion_texto),
        latitud = COALESCE($4, latitud),
        longitud = COALESCE($5, longitud),
        intencion = COALESCE($6, intencion),
        genero = COALESCE($7, genero),
        orientacion = COALESCE($8, orientacion),
        busca = COALESCE($9, busca),
        fecha_nacimiento = COALESCE($10, fecha_nacimiento),
        estado_civil = COALESCE($11, estado_civil)
       WHERE id = $12
       RETURNING id, nombre, biografia, ubicacion_texto, intencion, fecha_nacimiento, estado_civil`,
      [nombre, biografia, ubicacion_texto, latitud, longitud, intencion,
       genero, orientacion, busca, fecha_nacimiento || null, estado_civil || null, id]
    );

    if (Array.isArray(intereses) && intereses.length > 0) {
      await query('DELETE FROM usuarios_intereses WHERE usuario_id = $1', [id]);

      for (const nombreInteres of intereses) {
        const interesRes = await query(
          'SELECT id FROM intereses WHERE LOWER(nombre) = LOWER($1) LIMIT 1',
          [nombreInteres]
        );
        if (interesRes.rows.length > 0) {
          await query(
            'INSERT INTO usuarios_intereses (usuario_id, interes_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
            [id, interesRes.rows[0].id]
          );
        }
      }
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
}

export async function obtenerPerfilPublico(req: AuthRequest, res: Response) {
  try {
    const id = Number(req.params.id);

    const result = await query(
      `SELECT id, nombre, fecha_nacimiento, genero, orientacion, busca,
              biografia, ubicacion_texto, intencion, estado_civil
       FROM usuarios
       WHERE id = $1 AND activo = TRUE AND eliminado = FALSE`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const usuario = result.rows[0];

    const intereses = await query(
      `SELECT i.id, i.categoria, i.nombre, i.icono
       FROM intereses i
       JOIN usuarios_intereses ui ON ui.interes_id = i.id
       WHERE ui.usuario_id = $1`,
      [id]
    );
    usuario.intereses = intereses.rows;

    const fotos = await query(
      'SELECT id, url, orden FROM fotos WHERE usuario_id = $1 ORDER BY orden',
      [id]
    );
    usuario.fotos = fotos.rows;

    res.json(usuario);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error del servidor' });
  }
}
