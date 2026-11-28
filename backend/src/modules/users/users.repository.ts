import { pool } from "../../db/pool.js";
import type { Role } from "../auth/token.js";

export interface UtilisateurRow {
  id: string;
  nom: string;
  identifiant: string;
  mot_de_passe_hash: string;
  role: Role;
  echecs_consecutifs: number;
  verrouille_jusqua: Date | null;
}

export async function trouverParIdentifiant(identifiant: string) {
  const r = await pool.query<UtilisateurRow>("SELECT * FROM utilisateurs WHERE identifiant = $1", [identifiant]);
  return r.rows[0];
}

export async function trouverParId(id: string) {
  const r = await pool.query<Pick<UtilisateurRow, "id" | "nom" | "identifiant" | "role">>(
    "SELECT id, nom, identifiant, role FROM utilisateurs WHERE id = $1",
    [id],
  );
  return r.rows[0];
}

export async function creer(nom: string, identifiant: string, hash: string, role: Role) {
  const r = await pool.query<Pick<UtilisateurRow, "id" | "nom" | "identifiant" | "role">>(
    `INSERT INTO utilisateurs (nom, identifiant, mot_de_passe_hash, role)
     VALUES ($1, $2, $3, $4) RETURNING id, nom, identifiant, role`,
    [nom, identifiant, hash, role],
  );
  return r.rows[0];
}

export async function enregistrerEchec(id: string, maxEchecs: number, minutesVerrou: number) {
  await pool.query(
    `UPDATE utilisateurs SET
       echecs_consecutifs = CASE WHEN echecs_consecutifs + 1 >= $2 THEN 0 ELSE echecs_consecutifs + 1 END,
       verrouille_jusqua = CASE WHEN echecs_consecutifs + 1 >= $2
                                THEN now() + make_interval(mins => $3::int)
                                ELSE verrouille_jusqua END
     WHERE id = $1`,
    [id, maxEchecs, minutesVerrou],
  );
}

export async function reinitialiserEchecs(id: string) {
  await pool.query("UPDATE utilisateurs SET echecs_consecutifs = 0, verrouille_jusqua = NULL WHERE id = $1", [id]);
}