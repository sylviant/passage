import { AuthError } from "../../errors.js";
import * as users from "../users/users.repository.js";
import * as tokens from "./tokens.repository.js";
import { hashPassword, verifyPassword } from "./password.js";
import { signToken } from "./token.js";

const MAX_ECHECS = 5;
const MINUTES_VERROU = 15;
const MESSAGE = "Identifiant ou mot de passe incorrect";

let faussHash: Promise<string> | undefined;
const hashFactice = () => (faussHash ??= hashPassword("mot-de-passe-factice-pour-le-timing"));

export async function login(identifiantSaisi: string, motDePasse: string) {
  const identifiant = identifiantSaisi.trim().toLowerCase();
  const user = await users.trouverParIdentifiant(identifiant);

  // On vérifie toujours un hash, même si l'identifiant n'existe pas (temps de réponse comparable).
  const ok = await verifyPassword(user?.mot_de_passe_hash ?? (await hashFactice()), motDePasse);
  const verrouille = !!user?.verrouille_jusqua && user.verrouille_jusqua > new Date();

  if (!user || verrouille || !ok) {
    if (user && !verrouille) await users.enregistrerEchec(user.id, MAX_ECHECS, MINUTES_VERROU);
    throw new AuthError(MESSAGE);
  }

  await users.reinitialiserEchecs(user.id);
  return {
    token: signToken(user.id, user.role),
    utilisateur: { id: user.id, nom: user.nom, role: user.role },
  };
}

export async function logout(user: { jti: string; exp: number }) {
  await tokens.revoquer(user.jti, new Date(user.exp * 1000));
}

export async function moi(id: string) {
  const u = await users.trouverParId(id);
  if (!u) throw new AuthError("Session invalide");
  return u;
}