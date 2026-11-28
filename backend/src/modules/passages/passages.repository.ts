import type { PoolClient } from "pg";
import { pool } from "../../db/pool.js";
import type { Role } from "../auth/token.js";

export async function verrouillerEvenement(client: PoolClient, cle: string) {
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [cle]);
}

export async function existe(client: PoolClient, appareilId: string, evenementId: string) {
  const r = await client.query(
    "SELECT 1 FROM passages WHERE appareil_id = $1 AND evenement_local_id = $2",
    [appareilId, evenementId],
  );
  return (r.rowCount ?? 0) > 0;
}

export async function pointExiste(client: PoolClient, pointId: string) {
  const r = await client.query("SELECT 1 FROM points_controle WHERE id = $1", [pointId]);
  return (r.rowCount ?? 0) > 0;
}

export async function trouverBadge(client: PoolClient, id: string) {
  const r = await client.query<{ id: string; eleve_id: string; etat: string }>(
    "SELECT id, eleve_id, etat FROM badges WHERE id = $1",
    [id],
  );
  return r.rows[0];
}

export async function marquerCodeUtilise(client: PoolClient, badgeId: string, creneau: number) {
  const r = await client.query(
    "INSERT INTO codes_utilises (badge_id, creneau) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [badgeId, creneau],
  );
  return (r.rowCount ?? 0) > 0;
}

export interface NouveauPassage {
  badgeId: string | null;
  eleveId: string | null;
  pointId: string;
  appareilId: string;
  evenementLocalId: string;
  heureLocale: Date;
  heureCorrigee: Date;
  decalageSecondes: number;
  horlogeSuspecte: boolean;
  statut: "valide" | "refuse";
  motifRefus: string | null;
}

export async function inserer(client: PoolClient, p: NouveauPassage) {
  const r = await client.query<{ id: string }>(
    `INSERT INTO passages (badge_id, eleve_id, point_id, appareil_id, evenement_local_id,
       heure_locale, heure_corrigee, decalage_secondes, horloge_suspecte, statut, motif_refus)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT (appareil_id, evenement_local_id) DO NOTHING
     RETURNING id`,
    [p.badgeId, p.eleveId, p.pointId, p.appareilId, p.evenementLocalId, p.heureLocale, p.heureCorrigee,
     p.decalageSecondes, p.horlogeSuspecte, p.statut, p.motifRefus],
  );
  return r.rows[0]?.id;
}

export async function listerPoints() {
  const r = await pool.query<{ id: string; libelle: string; type: string }>(
    "SELECT id, libelle, type FROM points_controle ORDER BY libelle",
  );
  return r.rows;
}

const COLONNES = `p.id, e.nom AS eleve, pc.libelle AS point, p.heure_corrigee, p.statut,
                  p.motif_refus, p.horloge_suspecte`;

export async function listerTous() {
  const r = await pool.query(
    `SELECT ${COLONNES} FROM passages p
     JOIN points_controle pc ON pc.id = p.point_id
     LEFT JOIN eleves e ON e.id = p.eleve_id
     ORDER BY p.heure_corrigee DESC LIMIT 200`,
  );
  return r.rows;
}

export async function listerPourParent(parentId: string) {
  const r = await pool.query(
    `SELECT ${COLONNES} FROM passages p
     JOIN points_controle pc ON pc.id = p.point_id
     JOIN eleves e ON e.id = p.eleve_id
     JOIN parents_eleves pe ON pe.eleve_id = p.eleve_id AND pe.parent_id = $1
     WHERE p.statut = 'valide'
     ORDER BY p.heure_corrigee DESC LIMIT 200`,
    [parentId],
  );
  return r.rows;
}

export type Acteur = { id: string; role: Role };