import { pool } from "../../db/pool.js";
import { config } from "../../config.js";

export interface Chiffres {
  presents: number;
  effectif: number;
  absences: number;
  hors_fenetre: number;
  points_non_prevus: number;
  doubles_lectures: number;
  badges_inactifs: number;
}

const compte = (v: unknown) => Number(v ?? 0);

export async function calculerChiffres(classe: string, jour: string): Promise<Chiffres> {
  const effectif = await pool.query(
    "SELECT count(*) AS n FROM eleves WHERE classe = $1 AND etat = 'actif'",
    [classe],
  );
  const presents = await pool.query(
    `SELECT count(DISTINCT p.eleve_id) AS n FROM passages p JOIN eleves e ON e.id = p.eleve_id
     WHERE e.classe = $1 AND p.statut = 'valide'
       AND (p.heure_corrigee AT TIME ZONE $3::text)::date = $2::date`,
    [classe, jour, config.ECOLE_FUSEAU],
  );
  const parType = await pool.query<{ type: string; n: string }>(
    `SELECT a.type, count(*) AS n FROM anomalies a JOIN eleves e ON e.id = a.eleve_id
     WHERE e.classe = $1 AND a.jour = $2::date GROUP BY a.type`,
    [classe, jour],
  );
  const t: Record<string, number> = {};
  for (const r of parType.rows) t[r.type] = compte(r.n);
  return {
    presents: compte(presents.rows[0].n),
    effectif: compte(effectif.rows[0].n),
    absences: t.absence ?? 0,
    hors_fenetre: t.hors_fenetre ?? 0,
    points_non_prevus: t.point_absent_itineraire ?? 0,
    doubles_lectures: t.double_scan ?? 0,
    badges_inactifs: t.badge_inactif ?? 0,
  };
}