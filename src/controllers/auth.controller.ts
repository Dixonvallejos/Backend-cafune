import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../config/db';

export async function registro(req: Request, res: Response) {
  try {
    const {
      email, password, nombre, fecha_nacimiento, genero, orientacion, busca,
      biografia, ubicacion_texto, latitud, longitud, intencion, estado_civil, intereses,
    } = req.body;

    if (!email || !password || !nombre || !fecha_nacimiento || !genero || !orientacion || !busca) {
      return res.status(400).json({ error: 'Faltan campos obligatorios' });
    }

    const existe = await query('SELECT id FROM usuarios WHERE email = $1', [email]);
    if (existe.rows.length > 0) {
      return res.status(409).json({ error: 'El email ya está registrado' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await query(
      `INSERT INTO usuarios 
       (email, password_hash, nombre, fecha_nacimiento, genero, orientacion, busca,
        biografia, ubicacion_texto, latitud, longitud, intencion, estado_civil)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id, uuid, email, nombre`,
      [email, passwordHash, nombre, fecha_nacimiento, genero, orientacion, busca,
       biografia || null, ubicacion_texto || null, latitud || null, longitud || null,
       intencion || null, estado_civil || null]
    );

    const usuario = result.rows[0];

    if (Array.isArray(intereses) && intereses.length > 0) {
      for (const interesId of intereses) {
        await query(
          'INSERT INTO usuarios_intereses (usuario_id, interes_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [usuario.id, interesId]
        );
      }
    }

    const token = jwt.sign(
      { id: usuario.id, uuid: usuario.uuid },
      process.env.JWT_SECRET!,
      { expiresIn: process.env.JWT_EXPIRES_IN as any }
    );

    res.status(201).json({
      mensaje: 'Usuario registrado',
      token,
      usuario: { id: usuario.id, uuid: usuario.uuid, email: usuario.email, nombre: usuario.nombre },
    });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: 'Error en el servidor', detalle: err.message });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Faltan email o contraseña' });
    }

    const result = await query(
      'SELECT id, uuid, email, nombre, password_hash, eliminado FROM usuarios WHERE email = $1',
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const usuario = result.rows[0];

    if (usuario.eliminado) {
      return res.status(403).json({ error: 'Cuenta eliminada' });
    }

    const valida = await bcrypt.compare(password, usuario.password_hash);
    if (!valida) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      { id: usuario.id, uuid: usuario.uuid },
      process.env.JWT_SECRET!,
      { expiresIn: process.env.JWT_EXPIRES_IN as any }
    );

    res.json({
      mensaje: 'Login exitoso',
      token,
      usuario: { id: usuario.id, uuid: usuario.uuid, email: usuario.email, nombre: usuario.nombre },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error en el servidor' });
  }
}
