import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import { ForbiddenError } from "../../errors.js";
import { evaluerApresEnregistrement } from "../anomalies/anomalies.service.js";
import { creneauValidePour, lireCode } from "../badges/badge-code.js";
import { envoyerEnAttente } from "../notifications/notifications.service.js";
import * as repo from "./passages.repository.js";

export interface EvenementScan {
  evenementLocalId: string;
  code: string;
  pointId: string;
  heureLocale: Date;
}
export interface Lot {
  appareilId: string;
  heureAppareilEnvoi: Date;
  evenements: EvenementScan[];
}
export interface ResultatEvenement {
  evenementLocalId: string;
  statut: "accepte" | "refuse" | "doublon";
  motif?: string;
}

export async function synchroniser(lot: Lot): Promise<ResultatEvenement[]> {
  // Décalage de l'horloge de l'appareil, mesuré au moment de l'envoi.
  const decalageMs = Date.now() - lot.heureAppareilEnvoi.getTime();
  const resultats: ResultatEvenement[] = [];
  for (const ev of lot.evenements) {
    resultats.push(await traiter(lot.appareilId, decalageMs, ev));
  }
  await envoyerEnAttente().catch((e) => console.error("[messages] envoi impossible", e));
  return resultats;
}

async function traiter(appareilId: string, decalageMs: number, ev: EvenementScan): Promise<ResultatEvenement> {
  const id = ev.evenementLocalId;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Un seul traitement à la fois pour un même événement (deux envois simultanés).
    await repo.verrouillerEvenement(client, `${appareilId}:${id}`);

    if (await repo.existe(client, appareilId, id)) {
      await client.query("COMMIT");
      return { evenementLocalId: id, statut: "doublon" };
    }
    if (!(await repo.pointExiste(client, ev.pointId))) {
      await client.query("COMMIT");
      return { evenementLocalId: id, statut: "refuse", motif: "point_inconnu" };
    }

    const heureCorrigee = new Date(ev.heureLocale.getTime() + decalageMs);
    const decalageSecondes = Math.round(decalageMs / 1000);
    const horlogeSuspecte = Math.abs(decalageSecondes) > config.CLOCK_SUSPECT_SECONDS;

    let motif: string | null = null;
    let badgeId: string | null = null;
    let eleveId: string | null = null;

    const lu = lireCode(ev.code);
    if (!lu) {
      motif = "code_invalide";
    } else {
      const badge = await repo.trouverBadge(client, lu.badgeId);
      if (!badge) {
        motif = "code_invalide";
      } else {
        badgeId = badge.id;
        eleveId = badge.eleve_id;
        if (badge.etat !== "actif") motif = "badge_inactif";
        else if (!creneauValidePour(lu.creneau, heureCorrigee)) motif = "code_expire";
        else if (!(await repo.marquerCodeUtilise(client, badge.id, lu.creneau))) motif = "code_rejoue";
      }
    }

    const passageId = await repo.inserer(client, {
      badgeId,
      eleveId,
      pointId: ev.pointId,
      appareilId,
      evenementLocalId: id,
      heureLocale: ev.heureLocale,
      heureCorrigee,
      decalageSecondes,
      horlogeSuspecte,
      statut: motif ? "refuse" : "valide",
      motifRefus: motif,
    });
    if (!passageId) {
      await client.query("ROLLBACK");
      return { evenementLocalId: id, statut: "doublon" };
    }
    await client.query("COMMIT");

    // Après l'enregistrement : une erreur de détection ne doit jamais faire perdre un scan.
    await evaluerApresEnregistrement({
      id: passageId,
      eleveId,
      pointId: ev.pointId,
      heureCorrigee,
      statut: motif ? "refuse" : "valide",
      motif,
    });

    return motif
      ? { evenementLocalId: id, statut: "refuse", motif }
      : { evenementLocalId: id, statut: "accepte" };
  } catch (erreur) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw erreur;
  } finally {
    client.release();
  }
}

export async function listerPassages(acteur: repo.Acteur) {
  if (acteur.role === "responsable") return repo.listerTous();
  if (acteur.role === "parent") return repo.listerPourParent(acteur.id);
  throw new ForbiddenError();
}