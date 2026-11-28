import { ForbiddenError, NotFoundError } from "../../errors.js";
import * as repo from "./students.repository.js";

type Acteur = { id: string; role: "agent" | "responsable" | "parent" };

export async function listerEleves(acteur: Acteur) {
  if (acteur.role === "responsable") return repo.lister();
  if (acteur.role === "parent") return repo.listerPourParent(acteur.id);
  throw new ForbiddenError();
}

export async function obtenirEleve(acteur: Acteur, id: string) {
  let eleve;
  if (acteur.role === "responsable") eleve = await repo.trouver(id);
  else if (acteur.role === "parent") eleve = await repo.trouverPourParent(id, acteur.id);
  else throw new ForbiddenError();

  if (!eleve) throw new NotFoundError("Élève introuvable");
  return eleve;
}