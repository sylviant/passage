import { config } from "../config.js";
import { pool } from "./pool.js";
import { detecterAbsences, evaluerPassage } from "../modules/anomalies/anomalies.service.js";
import { envoyerEnAttente } from "../modules/notifications/notifications.service.js";

// Passages du jour (heure locale de l'établissement) qui produisent des anomalies de types différents.
const SCANS = [
  { eleve: "Brice Fotso", point: "%entrée%", heure: "07:20:00" }, // normal
  { eleve: "Amina Fotso", point: "%entrée%", heure: "07:50:00" }, // hors fenêtre
  { eleve: "Carine Mbarga", point: "%entrée%", heure: "07:10:00" }, // double lecture
  { eleve: "Carine Mbarga", point: "%entrée%", heure: "07:10:30" },
];

export async function seedDemo() {
  if (config.NODE_ENV === "production") throw new Error("seed interdit en production");

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const s of SCANS) {
      const r = await client.query<{ id: string; eleve_id: string; point_id: string; heure_corrigee: Date }>(
        `INSERT INTO passages (badge_id, eleve_id, point_id, appareil_id, evenement_local_id,
           heure_locale, heure_corrigee, decalage_secondes, statut)
         SELECT b.id, e.id, pc.id, 'appareil-seed-0001', gen_random_uuid(), t.ts, t.ts, 0, 'valide'
         FROM eleves e
         JOIN badges b ON b.eleve_id = e.id AND b.etat = 'actif'
         JOIN points_controle pc ON pc.libelle LIKE $2
         CROSS JOIN LATERAL (
           SELECT ((((now() AT TIME ZONE $4::text)::date + $3::time)) AT TIME ZONE $4::text) AS ts
         ) t
         WHERE e.nom = $1
         RETURNING id, eleve_id, point_id, heure_corrigee`,
        [s.eleve, s.point, s.heure, config.ECOLE_FUSEAU],
      );
      const p = r.rows[0];
      await evaluerPassage(client, {
        id: p.id, eleveId: p.eleve_id, pointId: p.point_id,
        heureCorrigee: p.heure_corrigee, statut: "valide", motif: null,
      });
    }
    await client.query("COMMIT");
  } catch (erreur) {
    await client.query("ROLLBACK");
    throw erreur;
  } finally {
    client.release();
  }

  await detecterAbsences(); // les fenêtres déjà closes produisent des absences
  await envoyerEnAttente();
}