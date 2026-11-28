import { AppError, NotFoundError } from "../../errors.js";
import * as students from "../students/students.repository.js";
import * as repo from "./itineraires.repository.js";

export async function creerPoint(etablissement: string, libelle: string, type: string) {
  try {
    return await repo.creerPoint(etablissement, libelle, type);
  } catch (erreur) {
    if ((erreur as { code?: string }).code === "23505") {
      throw new AppError(409, "POINT_EXISTANT", "Ce point de contrôle existe déjà");
    }
    throw erreur;
  }
}

async function verifierPoints(fenetres: repo.FenetreEntree[]) {
  const demandes = [...new Set(fenetres.map((f) => f.pointId))];
  const trouves = await repo.pointsExistants(demandes);
  if (trouves.length !== demandes.length) throw new NotFoundError("Point de contrôle introuvable");
}

export async function definirPourEleve(eleveId: string, fenetres: repo.FenetreEntree[]) {
  if (!(await students.trouver(eleveId))) throw new NotFoundError("Élève introuvable");
  await verifierPoints(fenetres);
  await repo.remplacer([eleveId], fenetres);
  return { eleves: 1, fenetres: fenetres.length };
}

export async function definirPourClasse(classe: string, fenetres: repo.FenetreEntree[]) {
  const eleves = await repo.elevesDeClasse(classe);
  if (eleves.length === 0) throw new NotFoundError("Classe introuvable ou vide");
  await verifierPoints(fenetres);
  await repo.remplacer(eleves, fenetres);
  return { eleves: eleves.length, fenetres: fenetres.length };
}

export async function itinerairePourEleve(eleveId: string) {
  if (!(await students.trouver(eleveId))) throw new NotFoundError("Élève introuvable");
  return repo.lister(eleveId);
}