import { pool } from "../../db/pool.js";

export interface FenetreEntree {
  pointId: string;
  heureDebut: string;
  heureFin: string;
  jours: number[];
}

export async function creerPoint(etablissement: string, libelle: string, type: string) {
  const r = await pool.query(
    "INSERT INTO points_controle (etablissement, libelle, type) VALUES ($1, $2, $3) RETURNING id, etablissement, libelle, type",
    [etablissement, libelle, type],
  );
  return r.rows[0];
}

export async function pointsExistants(ids: string[]) {
  const r = await pool.query<{ id: string }>("SELECT id FROM points_controle WHERE id = ANY($1::uuid[])", [ids]);
  return r.rows.map((x) => x.id);
}

export async function elevesDeClasse(classe: string) {
  const r = await pool.query<{ id: string }>("SELECT id FROM eleves WHERE classe = $1 AND etat = 'actif'", [classe]);
  return r.rows.map((x) => x.id);
}

export async function lister(eleveId: string) {
  const r = await pool.query(
    `SELECT f.ordre, f.point_id, pc.libelle AS point, f.heure_debut::text AS heure_debut,
            f.heure_fin::text AS heure_fin, f.jours
     FROM fenetres f JOIN points_controle pc ON pc.id = f.point_id
     WHERE f.eleve_id = $1 ORDER BY f.ordre`,
    [eleveId],
  );
  return r.rows;
}

// Remplace l'itinéraire de plusieurs élèves dans une seule transaction : tout ou rien.
export async function remplacer(eleveIds: string[], fenetres: FenetreEntree[]) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM fenetres WHERE eleve_id = ANY($1::uuid[])", [eleveIds]);
    for (const eleveId of eleveIds) {
      for (const [i, f] of fenetres.entries()) {
        await client.query(
          `INSERT INTO fenetres (eleve_id, point_id, ordre, heure_debut, heure_fin, jours)
           VALUES ($1, $2, $3, $4::time, $5::time, $6::smallint[])`,
          [eleveId, f.pointId, i + 1, f.heureDebut, f.heureFin, f.jours],
        );
      }
    }
    await client.query("COMMIT");
  } catch (erreur) {
    await client.query("ROLLBACK");
    throw erreur;
  } finally {
    client.release();
  }
}