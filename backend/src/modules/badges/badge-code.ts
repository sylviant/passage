import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../../config.js";

const PREFIXE = "v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Secret dérivé : rien n'est stocké en base, une fuite de la base ne permet pas de fabriquer des codes.
function secretDuBadge(badgeId: string): Buffer {
  return createHmac("sha256", config.BADGE_MASTER_KEY).update(`badge:${badgeId}`).digest();
}

function signer(badgeId: string, creneau: number): string {
  return createHmac("sha256", secretDuBadge(badgeId))
    .update(`${badgeId}.${creneau}`)
    .digest("base64url")
    .slice(0, 22);
}

export function creneauDe(date: Date): number {
  return Math.floor(date.getTime() / 1000 / config.BADGE_CODE_TTL_SECONDS);
}

export function genererCode(badgeId: string, date: Date = new Date()) {
  const creneau = creneauDe(date);
  return {
    code: `${PREFIXE}.${badgeId}.${creneau}.${signer(badgeId, creneau)}`,
    expireLe: new Date((creneau + 1) * config.BADGE_CODE_TTL_SECONDS * 1000),
  };
}

export interface CodeLu {
  badgeId: string;
  creneau: number;
}

// Retourne null si le format est faux ou la signature invalide.
export function lireCode(code: string): CodeLu | null {
  const parties = code.trim().split(".");
  if (parties.length !== 4 || parties[0] !== PREFIXE) return null;
  const [, badgeId, creneauTexte, signature] = parties;
  if (!UUID.test(badgeId) || !/^\d{1,12}$/.test(creneauTexte)) return null;

  const creneau = Number(creneauTexte);
  const attendue = Buffer.from(signer(badgeId, creneau));
  const recue = Buffer.from(signature);
  if (attendue.length !== recue.length || !timingSafeEqual(attendue, recue)) return null;
  return { badgeId, creneau };
}

// L'heure du scan doit tomber dans le créneau, avec une tolérance de part et d'autre.
export function creneauValidePour(creneau: number, heureScan: Date): boolean {
  const ttl = config.BADGE_CODE_TTL_SECONDS * 1000;
  const tolerance = config.BADGE_CODE_GRACE_SECONDS * 1000;
  const debut = creneau * ttl;
  const t = heureScan.getTime();
  return t >= debut - tolerance && t <= debut + ttl + tolerance;
}