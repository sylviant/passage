import QRCode from "qrcode";
import { AppError, NotFoundError } from "../../errors.js";
import { obtenirEleve } from "../students/students.service.js";
import * as students from "../students/students.repository.js";
import type { Role } from "../auth/token.js";
import { genererCode } from "./badge-code.js";
import * as repo from "./badges.repository.js";

export async function emettreBadge(eleveId: string) {
  if (!(await students.trouver(eleveId))) throw new NotFoundError("Élève introuvable");
  return repo.reemettre(eleveId);
}

export async function modifierEtat(badgeId: string, etat: string) {
  const badge = await repo.trouver(badgeId);
  if (!badge) throw new NotFoundError("Badge introuvable");
  if (badge.etat === "revoque") throw new AppError(409, "BADGE_REVOQUE", "Un badge révoqué est définitif");
  try {
    return await repo.changerEtat(badgeId, etat);
  } catch (erreur) {
    if ((erreur as { code?: string }).code === "23505") {
      throw new AppError(409, "BADGE_ACTIF_EXISTANT", "Cet élève a déjà un badge actif");
    }
    throw erreur;
  }
}

// Le cloisonnement est appliqué par obtenirEleve : un parent n'obtient que le code de ses enfants.
export async function codePourParent(acteur: { id: string; role: Role }, eleveId: string) {
  await obtenirEleve(acteur, eleveId);
  const badge = await repo.trouverActifPourEleve(eleveId);
  if (!badge) throw new NotFoundError("Aucun badge actif pour cet élève");
  const { code, expireLe } = genererCode(badge.id);
  return { code, expireLe, qr: await QRCode.toDataURL(code, { margin: 1, width: 240 }) };
}