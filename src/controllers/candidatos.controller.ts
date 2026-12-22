import { Response } from 'express';
import { query } from '../config/db';
import { AuthRequest } from '../middleware/auth';

export async function obtenerCandidatos(req: AuthRequest, res: Response) {
  try {
    const usuarioId = req.usuarioId!;

    let radioKm = 50;
    const radioParam = req.query.radioKm;

    if (radioParam !== undefined) {
      if (typeof radioParam !== 'string' || !/^\d+$/.test(radioParam)) {
        return res.status(400).json({
          error: 'El radio debe ser un número entero entre 5 y 500 km',
        });
      }

      radioKm = Number(radioParam);
    }

    if (radioKm < 5 || radioKm > 500) {
      return res.status(400).json({
        error: 'El radio debe estar entre 5 y 500 km',
      });
    }

    const usuarioRes = await query(
      `SELECT genero, busca, latitud, longitud, fecha_nacimiento
       FROM usuarios
       WHERE id = $1`,
      [usuarioId],
    );

    if (usuarioRes.rows.length === 0) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const yo = usuarioRes.rows[0];
    let latitud: number | null = null;
    let longitud: number | null = null;

    if (yo.latitud != null && yo.longitud != null) {
      latitud = Number(yo.latitud);
      longitud = Number(yo.longitud);

      if (
        !Number.isFinite(latitud) ||
        !Number.isFinite(longitud) ||
        latitud < -90 ||
        latitud > 90 ||
        longitud < -180 ||
        longitud > 180
      ) {
        return res.status(400).json({
          error: 'Tu ubicación guardada no es válida',
        });
      }
    }

    const edad = Math.floor(
      (Date.now() - new Date(yo.fecha_nacimiento).getTime()) /
        (365.25 * 24 * 60 * 60 * 1000),
    );
    const edadMin = Math.max(18, edad - 10);
    const edadMax = edad + 10;

    const filtroBusca =
      yo.busca === 'Hombres'
        ? 'Hombre'
        : yo.busca === 'Mujeres'
          ? 'Mujer'
          : null;

    const buscaCandidatos =
      yo.busca === 'Hombres'
        ? 'Mujeres'
        : yo.busca === 'Mujeres'
          ? 'Hombres'
          : null;

    const candidatosRes = await query(
      `SELECT
          u.id,
          u.nombre,
          u.genero,
          u.orientacion,
          u.biografia,
          u.ubicacion_texto,
          u.latitud,
          u.longitud,
          u.fecha_nacimiento,
          u.intencion,
          u.estado_civil,
          EXTRACT(YEAR FROM AGE(CURRENT_DATE, u.fecha_nacimiento)) AS edad,
          distancia.km::numeric(8, 1) AS distancia_km,
          (
            SELECT COUNT(*)
            FROM usuarios_intereses ui
            WHERE ui.usuario_id = u.id
              AND ui.interes_id IN (
                SELECT interes_id
                FROM usuarios_intereses
                WHERE usuario_id = $1
              )
          ) AS intereses_en_comun,
          (
            SELECT json_agg(
              json_build_object(
                'id', i.id,
                'nombre', i.nombre,
                'icono', i.icono
              )
            )
            FROM usuarios_intereses ui
            JOIN intereses i ON i.id = ui.interes_id
            WHERE ui.usuario_id = u.id
          ) AS intereses,
          (
            SELECT url
            FROM fotos
            WHERE usuario_id = u.id
            ORDER BY orden
            LIMIT 1
          ) AS foto_principal,
          (
            SELECT json_agg(
              json_build_object(
                'id', f.id,
                'url', f.url,
                'orden', f.orden
              )
              ORDER BY f.orden
            )
            FROM fotos f
            WHERE f.usuario_id = u.id
          ) AS fotos
       FROM usuarios u
       CROSS JOIN LATERAL (
         SELECT CASE
           WHEN $4::double precision IS NULL
             OR $5::double precision IS NULL
             OR u.latitud IS NULL
             OR u.longitud IS NULL
           THEN NULL
           ELSE 2 * 6371 * ASIN(
             SQRT(
               LEAST(
                 1.0,
                 POWER(
                   SIN(
                     RADIANS(
                       u.latitud::double precision - $4::double precision
                     ) / 2
                   ),
                   2
                 )
                 + COS(RADIANS($4::double precision))
                   * COS(RADIANS(u.latitud::double precision))
                   * POWER(
                       SIN(
                         RADIANS(
                           u.longitud::double precision - $5::double precision
                         ) / 2
                       ),
                       2
                     )
               )
             )
           )
         END AS km
       ) AS distancia
       WHERE u.id <> $1
         AND u.activo = TRUE
         AND u.eliminado = FALSE
         AND ($2::text IS NULL OR u.genero = $2::genero_enum)
         AND ($3::text IS NULL OR u.busca = $3::busca_enum)
         AND u.fecha_nacimiento BETWEEN
             CURRENT_DATE - ($7::integer * INTERVAL '1 year')
             AND CURRENT_DATE - ($8::integer * INTERVAL '1 year')
         AND (
           $4::double precision IS NULL
           OR (
             u.latitud IS NOT NULL
             AND u.longitud IS NOT NULL
             AND distancia.km <= $6::double precision
           )
         )
         AND NOT EXISTS (
           SELECT 1
           FROM bloqueos b
           WHERE (b.bloqueador_id = $1 AND b.bloqueado_id = u.id)
              OR (b.bloqueador_id = u.id AND b.bloqueado_id = $1)
         )
         AND NOT EXISTS (
           SELECT 1
           FROM likes l
           WHERE l.de_usuario_id = $1
             AND l.a_usuario_id = u.id
         )
       ORDER BY
         intereses_en_comun DESC,
         distancia.km ASC NULLS LAST,
         u.creado_en DESC
       LIMIT 20`,
      [
        usuarioId,
        filtroBusca,
        buscaCandidatos,
        latitud,
        longitud,
        radioKm,
        edadMax,
        edadMin,
      ],
    );

    return res.json({
      candidatos: candidatosRes.rows,
      radio_km: radioKm,
    });
  } catch (err: unknown) {
    console.error(err);

    return res.status(500).json({
      error: 'Error del servidor',
      detalle: err instanceof Error ? err.message : String(err),
    });
  }
}
