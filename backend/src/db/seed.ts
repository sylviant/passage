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
    await client.query(
      `TRUNCATE messages_sortants, anomalies, exceptions_jour, fenetres, passages, codes_utilises, badges,
                points_controle, parents_eleves, eleves, utilisateurs, jetons_revoques CASCADE`,
    );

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

    const badges: Record<string, string> = {};
    for (const [nom, eleveId] of Object.entries(eleves)) {
      const b = await client.query("INSERT INTO badges (eleve_id) VALUES ($1) RETURNING id", [eleveId]);
      badges[nom] = b.rows[0].id;
    }

    const points = { entree: "", sortie: "" };
    for (const [cle, libelle] of [
      ["entree", "Portail principal - entrée"],
      ["sortie", "Portail principal - sortie"],
    ] as const) {
      const p = await client.query(
        "INSERT INTO points_controle (etablissement, libelle, type) VALUES ('Collège de démonstration', $1, 'portail') RETURNING id",
        [libelle],
      );
      points[cle] = p.rows[0].id;
    }

    for (const eleveId of Object.values(eleves)) {
      await client.query(
        `INSERT INTO fenetres (eleve_id, point_id, ordre, heure_debut, heure_fin) VALUES
           ($1, $2, 1, '07:00', '07:45'), ($1, $3, 2, '15:30', '16:15')`,
        [eleveId, points.entree, points.sortie],
      );
    }

    await client.query("COMMIT");
    return { utilisateurs, eleves, badges, points };
  } catch (erreur) {
    await client.query("ROLLBACK");
    throw erreur;
  } finally {
    client.release();
  }
}