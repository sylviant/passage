import type { PoolClient } from "pg";
import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import { fournisseur } from "./provider.js";

export type TypeAnomalie = "absence" | "hors_fenetre" | "point_absent_itineraire" | "double_scan" | "badge_inactif";

// Messages neutres : prénom seul, ni heure ni lieu, compréhensibles sans l'application.
const MODELES: Record<TypeAnomalie, string> = {
  absence: "{prenom} n'a pas été enregistré(e) au point de contrôle prévu. Si cette absence est prévue, aucune action n'est nécessaire.",
  hors_fenetre: "Un passage de {prenom} a été enregistré en dehors de l'horaire prévu.",
  point_absent_itineraire: "Un passage de {prenom} a été enregistré à un endroit non prévu dans son parcours.",
  double_scan: "Le badge de {prenom} a été lu deux fois en moins d'une minute.",
  badge_inactif: "Un badge désactivé de {prenom} a été présenté. Contactez l'établissement si besoin.",
};

export async function creerMessages(client: PoolClient, anomalieId: string, eleveId: string, type: TypeAnomalie) {
  const parents = await client.query<{ parent_id: string; nom: string }>(
    `SELECT pe.parent_id, e.nom FROM parents_eleves pe JOIN eleves e ON e.id = pe.eleve_id WHERE pe.eleve_id = $1`,
    [eleveId],
  );

  for (const p of parents.rows) {
    const deja = await client.query<{ n: string }>(
      `SELECT count(*) AS n FROM messages_sortants
       WHERE eleve_id = $1 AND parent_id = $2 AND etat <> 'non_emis'
         AND (cree_le AT TIME ZONE $3::text)::date = (now() AT TIME ZONE $3::text)::date`,
      [eleveId, p.parent_id, config.ECOLE_FUSEAU],
    );
    const plafondAtteint = Number(deja.rows[0].n) >= config.MAX_MESSAGES_PER_STUDENT_PER_DAY;
    const prenom = p.nom.split(" ")[0];

    await client.query(
      `INSERT INTO messages_sortants (parent_id, eleve_id, anomalie_id, texte, etat, motif_non_envoi)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (anomalie_id, parent_id) DO NOTHING`,
      [
        p.parent_id,
        eleveId,
        anomalieId,
        MODELES[type].replace("{prenom}", () => prenom),
        plafondAtteint ? "non_emis" : "en_attente",
        plafondAtteint ? "plafond_quotidien_atteint" : null,
      ],
    );
  }
}

// Le destinataire est l'identifiant du parent : le modèle de test ne contient pas de téléphone.
export async function envoyerEnAttente() {
  const r = await pool.query<{ id: string; texte: string; identifiant: string }>(
    `SELECT m.id, m.texte, u.identifiant FROM messages_sortants m
     JOIN utilisateurs u ON u.id = m.parent_id
     WHERE m.etat = 'en_attente' ORDER BY m.cree_le LIMIT 100`,
  );
  for (const m of r.rows) {
    try {
      await fournisseur().envoyer(m.identifiant, m.texte);
      await pool.query("UPDATE messages_sortants SET etat = 'envoye' WHERE id = $1", [m.id]);
    } catch {
      // Le message reste en attente : nouvel essai au prochain passage du job.
    }
  }
}

export async function listerMessages() {
  const r = await pool.query(
    `SELECT m.id, e.nom AS eleve, u.identifiant AS destinataire, m.texte, m.etat, m.motif_non_envoi, m.cree_le
     FROM messages_sortants m
     JOIN eleves e ON e.id = m.eleve_id
     JOIN utilisateurs u ON u.id = m.parent_id
     ORDER BY m.cree_le DESC LIMIT 200`,
  );
  return r.rows;
}