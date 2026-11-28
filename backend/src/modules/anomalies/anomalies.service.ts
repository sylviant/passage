import type { PoolClient } from "pg";
import { pool } from "../../db/pool.js";
import { ForbiddenError, NotFoundError } from "../../errors.js";
import type { Role } from "../auth/token.js";
import { creerMessages, type TypeAnomalie } from "../notifications/notifications.service.js";
import * as students from "../students/students.repository.js";
import * as repo from "./anomalies.repository.js";

export interface PassageEvalue {
  id: string;
  eleveId: string | null;
  pointId: string;
  heureCorrigee: Date;
  statut: "valide" | "refuse";
  motif: string | null;
}

async function declarer(
  client: PoolClient,
  eleveId: string,
  type: TypeAnomalie,
  jour: string,
  cible: { fenetreId?: string; passageId?: string },
) {
  const id = await repo.creer(client, { eleveId, type, jour, ...cible });
  if (id) await creerMessages(client, id, eleveId, type); // message seulement pour une anomalie nouvelle
}

export async function evaluerPassage(client: PoolClient, p: PassageEvalue) {
  if (!p.eleveId) return;
  const jour = await repo.jourLocal(client, p.heureCorrigee);
  if (await repo.exceptionExiste(client, p.eleveId, jour)) return; // l'exception suspend la détection

  if (p.statut === "refuse") {
    if (p.motif === "badge_inactif") await declarer(client, p.eleveId, "badge_inactif", jour, { passageId: p.id });
    return;
  }

  const fenetres = await repo.fenetresDuJour(client, p.eleveId, jour);
  if (fenetres.length > 0) {
    const auPoint = fenetres.filter((f) => f.point_id === p.pointId);
    const t = p.heureCorrigee.getTime();
    if (auPoint.length === 0) {
      await declarer(client, p.eleveId, "point_absent_itineraire", jour, { passageId: p.id });
    } else if (!auPoint.some((f) => t >= f.debut.getTime() && t <= f.fin.getTime())) {
      await declarer(client, p.eleveId, "hors_fenetre", jour, { passageId: p.id });
    }
  }

  const voisin = await repo.passageVoisin(client, p.eleveId, p.id, p.heureCorrigee, 60);
  if (voisin) {
    // L'anomalie est rattachée à la lecture la plus tardive, quel que soit l'ordre de traitement.
    const plusTardif = voisin.heure_corrigee.getTime() > p.heureCorrigee.getTime() ? voisin.id : p.id;
    await declarer(client, p.eleveId, "double_scan", jour, { passageId: plusTardif });
  }
}

// Appelée après l'enregistrement du passage : une erreur de détection ne doit jamais faire perdre un scan.
export async function evaluerApresEnregistrement(p: PassageEvalue) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await evaluerPassage(client, p);
    await client.query("COMMIT");
  } catch (erreur) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("[anomalies] évaluation impossible", erreur);
  } finally {
    client.release();
  }
}

export async function detecterAbsences(reference: Date = new Date()): Promise<number> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const nouvelles = await repo.insererAbsences(client, reference);
    for (const a of nouvelles) await creerMessages(client, a.id, a.eleve_id, "absence");
    await client.query("COMMIT");
    return nouvelles.length;
  } catch (erreur) {
    await client.query("ROLLBACK");
    throw erreur;
  } finally {
    client.release();
  }
}

export async function listerAnomalies(acteur: { id: string; role: Role }) {
  if (acteur.role === "responsable") return repo.listerTout();
  if (acteur.role === "parent") return repo.listerPourParent(acteur.id);
  throw new ForbiddenError();
}

export async function declarerException(eleveId: string, jour: string, motif: string) {
  if (!(await students.trouver(eleveId))) throw new NotFoundError("Élève introuvable");
  return repo.enregistrerException(eleveId, jour, motif);
}