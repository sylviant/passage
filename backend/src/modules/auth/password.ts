import { hash, verify, argon2id } from "argon2";
import { z } from "zod";

const COURANTS = new Set(["password1!", "motdepasse1!", "azerty123!", "qwerty123!", "admin123!"]);

export const passwordSchema = z
  .string()
  .min(10, "10 caractères minimum")
  .max(128, "128 caractères maximum")
  .regex(/[a-z]/, "Une minuscule requise")
  .regex(/[A-Z]/, "Une majuscule requise")
  .regex(/[^A-Za-z0-9]/, "Un caractère spécial requis")
  .refine((p) => !COURANTS.has(p.toLowerCase()), "Mot de passe trop courant");

export function hashPassword(motDePasse: string): Promise<string> {
  return hash(motDePasse, { type: argon2id });
}

export async function verifyPassword(hashStocke: string, motDePasse: string): Promise<boolean> {
  try {
    return await verify(hashStocke, motDePasse);
  } catch {
    return false;
  }
}