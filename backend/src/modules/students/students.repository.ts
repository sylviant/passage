import { pool } from "../../db/pool.js";

export interface Eleve {
  id: string;
  nom: string;
  classe: string;
  etablissement: string;
  etat: string;
}

const COLONNES = "e.id, e.nom, e.classe, e.etablissement, e.etat";

export async function lister() {
  const r = await pool.query<Eleve>(`SELECT ${COLONNES} FROM eleves e ORDER BY e.nom`);
  return r.rows;
}

export async function listerPourParent(parentId: string) {
  const r = await pool.query<Eleve>(
    `SELECT ${COLONNES} FROM eleves e
     JOIN parents_eleves pe ON pe.eleve_id = e.id
     WHERE pe.parent_id = $1 ORDER BY e.nom`,
    [parentId],
  );
  return r.rows;
}

export async function trouver(id: string) {
  const r = await pool.query<Eleve>(`SELECT ${COLONNES} FROM eleves e WHERE e.id = $1`, [id]);
  return r.rows[0];
}

export async function trouverPourParent(id: string, parentId: string) {
  const r = await pool.query<Eleve>(
    `SELECT ${COLONNES} FROM eleves e
     JOIN parents_eleves pe ON pe.eleve_id = e.id
     WHERE e.id = $1 AND pe.parent_id = $2`,
    [id, parentId],
  );
  return r.rows[0];
}