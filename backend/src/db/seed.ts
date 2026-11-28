import { pool } from "./pool.js";
import { config } from "../config.js";
import { hashPassword } from "../modules/auth/password.js";

// Mots de passe de démonstration : uniquement pour ce dépôt, jamais réutilisés ailleurs.
export const COMPTES_DEMO = [
  { identifiant: "responsable", nom: "Marie Ngono", role: "responsable", motDePasse: "Resp#Passage26" },
  { identifiant: "agent1", nom: "Paul Etoa", role: "agent", motDePasse: "Agent#Passage26" },
  { identifiant: "parent1", nom: "Josiane Fotso", role: "parent", motDePasse: "Parent1#Passage26" },
  { identifiant: "parent2", nom: "Samuel Mbarga", role: "parent", motDePasse: "Parent2#Passage26" },
] as const;

const ELEVES_DEMO = [
  { nom: "Amina Fotso", parent: "parent1" },
  { nom: "Brice Fotso", parent: "parent1" },
  { nom: "Carine Mbarga", parent: "parent2" },
  { nom: "David Mbarga", parent: "parent2" },
  { nom: "Esther Tchamba", parent: "parent2" },
] as const;

export async function seed() {
  if (config.NODE_ENV === "production") throw new Error("seed interdit en production");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("TRUNCATE parents_eleves, eleves, utilisateurs, jetons_revoques CASCADE");

    const utilisateurs: Record<string, string> = {};
    for (const c of COMPTES_DEMO) {
      const hash = await hashPassword(c.motDePasse);
      const r = await client.query(
        "INSERT INTO utilisateurs (nom, identifiant, mot_de_passe_hash, role) VALUES ($1, $2, $3, $4) RETURNING id",
        [c.nom, c.identifiant, hash, c.role],
      );
      utilisateurs[c.identifiant] = r.rows[0].id;
    }

    const eleves: Record<string, string> = {};
    for (const e of ELEVES_DEMO) {
      const r = await client.query(
        "INSERT INTO eleves (nom, classe, etablissement) VALUES ($1, '6eA', 'Collège de démonstration') RETURNING id",
        [e.nom],
      );
      eleves[e.nom] = r.rows[0].id;
      await client.query("INSERT INTO parents_eleves (parent_id, eleve_id) VALUES ($1, $2)", [
        utilisateurs[e.parent],
        r.rows[0].id,
      ]);
    }

    await client.query("COMMIT");
    return { utilisateurs, eleves };
  } catch (erreur) {
    await client.query("ROLLBACK");
    throw erreur;
  } finally {
    client.release();
  }
}