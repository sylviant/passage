import type { PoolClient } from "pg";
import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import type { TypeAnomalie } from "../notifications/notifications.service.js";

export interface FenetreJour {
  id: string;
  point_id: string;
  debut: Date;
  fin: Date;
}

export async function jourLocal(client: PoolClient, instant: Date) {
  const r = await client.query<{ jour: string }>(
    "SELECT (($1::timestamptz AT TIME ZONE $2::text)::date)::text AS jour",
    [instant, config.ECOLE_FUSEAU],
  );
  return r.rows[0].jour;
}

export async function exceptionExiste(client: PoolClient, eleveId: string, jour: string) {
  const r = await client.query("SELECT 1 FROM exceptions_jour WHERE eleve_id = $1 AND jour = $2::date", [eleveId, jour]);
  return (r.rowCount ?? 0) > 0;
}

export async function fenetresDuJour(client: PoolClient, eleveId: string, jour: string) {
  const r = await client.query<FenetreJour>(
    `SELECT f.id, f.point_id,
            (($2::date + f.heure_debut) AT TIME ZONE $3::text) AS debut,
            (($2::date + f.heure_fin) AT TIME ZONE $3::text) AS fin
     FROM fenetres f
     WHERE f.eleve_id = $1 AND EXTRACT(ISODOW FROM $2::date)::smallint = ANY (f.jours)`,
    [eleveId, jour, config.ECOLE_FUSEAU],
  );
  return r.rows;
}

export async function passageVoisin(client: PoolClient, eleveId: string, passageId: string, instant: Date, secondes: number) {
  const r = await client.query<{ id: string; heure_corrigee: Date }>(
    `SELECT id, heure_corrigee FROM passages
     WHERE eleve_id = $1 AND statut = 'valide' AND id <> $2
       AND abs(extract(epoch FROM (heure_corrigee - $3::timestamptz))) < $4::int
     ORDER BY abs(extract(epoch FROM (heure_corrigee - $3::timestamptz))) LIMIT 1`,
    [eleveId, passageId, instant, secondes],
  );
  return r.rows[0];
}

export async function creer(
  client: PoolClient,
  a: { eleveId: string; type: TypeAnomalie; jour: string; fenetreId?: string; passageId?: string },
) {
  const r = await client.query<{ id: string }>(
    `INSERT INTO anomalies (eleve_id, type, jour, fenetre_id, passage_id)
     VALUES ($1, $2, $3::date, $4, $5) ON CONFLICT DO NOTHING RETURNING id`,
    [a.eleveId, a.type, a.jour, a.fenetreId ?? null, a.passageId ?? null],
  );
  return r.rows[0]?.id;
}

// Fenêtres closes (fin + tolérance) sur aujourd'hui et hier, sans passage valide ni exception.
// Les index uniques rendent la requête rejouable : seules les nouvelles anomalies sont retournées.
export async function insererAbsences(client: PoolClient, reference: Date) {
  const r = await client.query<{ id: string; eleve_id: string }>(
    `INSERT INTO anomalies (eleve_id, type, jour, fenetre_id)
     SELECT f.eleve_id, 'absence', j.jour, f.id
     FROM fenetres f
     JOIN eleves e ON e.id = f.eleve_id AND e.etat = 'actif'
     CROSS JOIN LATERAL (
       SELECT ((($1::timestamptz AT TIME ZONE $2::text)::date) - d) AS jour FROM generate_series(0, 1) AS d
     ) j
     WHERE EXTRACT(ISODOW FROM j.jour)::smallint = ANY (f.jours)
       AND ((j.jour + f.heure_fin) AT TIME ZONE $2::text) + make_interval(secs => $3::int) <= $1::timestamptz
       AND NOT EXISTS (SELECT 1 FROM exceptions_jour x WHERE x.eleve_id = f.eleve_id AND x.jour = j.jour)
       AND NOT EXISTS (
         SELECT 1 FROM passages p
         WHERE p.eleve_id = f.eleve_id AND p.point_id = f.point_id AND p.statut = 'valide'
           AND p.heure_corrigee >= ((j.jour + f.heure_debut) AT TIME ZONE $2::text)
           AND p.heure_corrigee <= ((j.jour + f.heure_fin) AT TIME ZONE $2::text) + make_interval(secs => $3::int)
       )
     ON CONFLICT DO NOTHING
     RETURNING id, eleve_id`,
    [reference, config.ECOLE_FUSEAU, config.ABSENCE_TOLERANCE_SECONDS],
  );
  return r.rows;
}

const COLONNES = "a.id, e.nom AS eleve, a.type, a.jour::text AS jour, a.traitement, a.cree_le";

export async function listerTout() {
  const r = await pool.query(
    `SELECT ${COLONNES} FROM anomalies a JOIN eleves e ON e.id = a.eleve_id
     ORDER BY a.cree_le DESC, a.id LIMIT 200`,
  );
  return r.rows;
}

export async function listerPourParent(parentId: string) {
  const r = await pool.query(
    `SELECT ${COLONNES} FROM anomalies a
     JOIN eleves e ON e.id = a.eleve_id
     JOIN parents_eleves pe ON pe.eleve_id = a.eleve_id AND pe.parent_id = $1
     ORDER BY a.cree_le DESC, a.id LIMIT 200`,
    [parentId],
  );
  return r.rows;
}

export async function enregistrerException(eleveId: string, jour: string, motif: string) {
  const r = await pool.query(
    `INSERT INTO exceptions_jour (eleve_id, jour, motif) VALUES ($1, $2::date, $3)
     ON CONFLICT (eleve_id, jour) DO UPDATE SET motif = EXCLUDED.motif
     RETURNING id, eleve_id, jour::text AS jour, motif`,
    [eleveId, jour, motif],
  );
  return r.rows[0];
}