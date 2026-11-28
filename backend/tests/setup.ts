import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

if (!process.env.DATABASE_URL_TEST) {
  throw new Error("DATABASE_URL_TEST manquant : les tests n'utilisent jamais la base de développement");
}
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
process.env.LOGIN_IP_LIMIT = "1000";

if (!process.env.BADGE_MASTER_KEY) process.env.BADGE_MASTER_KEY = "cle-de-test-jetable-0123456789-abcdefghij";
process.env.BADGE_CODE_TTL_SECONDS = "30";
process.env.BADGE_CODE_GRACE_SECONDS = "15";
process.env.CLOCK_SUSPECT_SECONDS = "300";
process.env.ECOLE_FUSEAU = "Africa/Douala";
process.env.ABSENCE_TOLERANCE_SECONDS = "120";
process.env.MAX_MESSAGES_PER_STUDENT_PER_DAY = "1";

// Aucun message réel ni affichage en console pendant les tests.
const { definirFournisseur } = await import("../src/modules/notifications/provider.js");
definirFournisseur({ envoyer: async () => undefined });

process.env.LLM_API_KEY = "";
process.env.SYNTHESE_PLAFOND_APPELS_PAR_JOUR = "20";
process.env.SYNTHESE_MODELE = "modele-de-test";