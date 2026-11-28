import { pool } from "../../db/pool.js";

export interface Badge {
  id: string;
  eleve_id: string;
  etat: "actif" | "suspendu" | "perdu" | "revoque";
  emis_le: Date;
  remplace_badge_id: string | null;
}

export async function trouver(id: string) {
  const r = await pool.query<Badge>("SELECT * FROM badges WHERE id = $1", [id]);
  return r.rows[0];
}

export async function trouverActifPourEleve(eleveId: string) {
  const r = await pool.query<Badge>("SELECT * FROM badges WHERE eleve_id = $1 AND etat = 'actif'", [eleveId]);
  return r.rows[0];
}

// Révoque l'ancien badge actif puis en crée un nouveau, dans une seule transaction.
export async function reemettre(eleveId: string): Promise<Badge> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const ancien = await client.query<{ id: string }>(
      "UPDATE badges SET etat = 'revoque' WHERE eleve_id = $1 AND etat = 'actif' RETURNING id",
      [eleveId],
    );
    const r = await client.query<Badge>(
      "INSERT INTO badges (eleve_id, remplace_badge_id) VALUES ($1, $2) RETURNING *",
      [eleveId, ancien.rows[0]?.id ?? null],
    );
    await client.query("COMMIT");
    return r.rows[0];
  } catch (erreur) {
    await client.query("ROLLBACK");
    throw erreur;
  } finally {
    client.release();
  }
}

export async function changerEtat(id: string, etat: string) {
  const r = await pool.query<Badge>("UPDATE badges SET etat = $2 WHERE id = $1 RETURNING *", [id, etat]);
  return r.rows[0];
}
