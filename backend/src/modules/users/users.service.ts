import { z } from "zod";
import { AppError } from "../../errors.js";
import { hashPassword, passwordSchema } from "../auth/password.js";
import * as users from "./users.repository.js";

export const creationSchema = z
  .object({
    nom: z.string().trim().min(1).max(100),
    identifiant: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,50}$/, "3 à 50 caractères : lettres, chiffres, . _ -"),
    motDePasse: passwordSchema,
    role: z.enum(["agent", "responsable", "parent"]),
  })
  .refine((d) => !d.motDePasse.toLowerCase().includes(d.identifiant), {
    path: ["motDePasse"],
    message: "Le mot de passe ne doit pas contenir l'identifiant",
  });

export async function creerUtilisateur(entree: z.infer<typeof creationSchema>) {
  const hash = await hashPassword(entree.motDePasse);
  try {
    return await users.creer(entree.nom, entree.identifiant, hash, entree.role);
  } catch (erreur) {
    if ((erreur as { code?: string }).code === "23505") {
      throw new AppError(409, "IDENTIFIANT_EXISTANT", "Cet identifiant existe déjà");
    }
    throw erreur;
  }
}