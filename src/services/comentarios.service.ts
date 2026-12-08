import * as db from '../db';
import type { Comentario } from '../tipos';

/** Datos de una reseña validados por el consumidor del servicio. */
export interface NuevoComentario {
  autor: string;
  texto: string;
  calificacion: number;
}

/** Lista reseñas en orden descendente de ID, con página opcional. */
export async function listar(pagina?: db.PaginaConsulta): Promise<Comentario[]> {
  const { rows } = await db.query<Comentario>(
    'SELECT * FROM comentarios ORDER BY id DESC',
    [],
    pagina,
  );
  return rows;
}

/** Crea un comentario. */
export async function crear({ autor, texto, calificacion }: NuevoComentario): Promise<Comentario> {
  const { rows } = await db.query<Comentario>(
    `INSERT INTO comentarios (autor, texto, calificacion)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [autor, texto, calificacion]
  );
  return rows[0];
}

/** Elimina un comentario. */
export async function eliminar(id: number | string): Promise<Comentario | null> {
  const { rows } = await db.query<Comentario>(
    'DELETE FROM comentarios WHERE id = $1 RETURNING *',
    [id]
  );
  return rows[0] || null;
}
