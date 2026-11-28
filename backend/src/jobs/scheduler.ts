import { config } from "../config.js";
import { detecterAbsences } from "../modules/anomalies/anomalies.service.js";
import { envoyerEnAttente } from "../modules/notifications/notifications.service.js";

let enCours = false;

async function cycle() {
  if (enCours) return; // un cycle lent ne se chevauche pas avec le suivant
  enCours = true;
  try {
    const n = await detecterAbsences();
    await envoyerEnAttente();
    if (n > 0) console.log(`[planificateur] ${n} absence(s) détectée(s)`);
  } catch (erreur) {
    console.error("[planificateur] erreur", erreur);
  } finally {
    enCours = false;
  }
}

export function demarrerPlanificateur() {
  void cycle(); // rattrapage au démarrage : fenêtres closes pendant un arrêt
  const minuteur = setInterval(cycle, config.ANOMALIE_JOB_INTERVAL_SECONDS * 1000);
  minuteur.unref();
  return minuteur;
}