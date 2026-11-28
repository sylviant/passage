import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { creerPoint, definirPourClasse, definirPourEleve, itinerairePourEleve } from "./itineraires.service.js";

const uuid = z.string().uuid();
const heure = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const fenetre = z
  .object({
    pointId: uuid,
    heureDebut: heure,
    heureFin: heure,
    jours: z.array(z.number().int().min(1).max(7)).min(1).max(7).default([1, 2, 3, 4, 5]),
  })
  .refine((f) => f.heureDebut < f.heureFin, "L'heure de début doit précéder l'heure de fin");

const corps = z.object({ fenetres: z.array(fenetre).min(1).max(10) });

export const pointsRouter = Router();
pointsRouter.post("/", authenticate, requireRole("responsable"), asyncHandler(async (req, res) => {
  const d = z
    .object({
      etablissement: z.string().min(1).max(100),
      libelle: z.string().min(1).max(100),
      type: z.enum(["portail", "autobus"]),
    })
    .parse(req.body ?? {});
  res.status(201).json(await creerPoint(d.etablissement, d.libelle, d.type));
}));

export const itinerairesRouter = Router();
itinerairesRouter.use(authenticate, requireRole("responsable"));

itinerairesRouter.get("/eleve/:eleveId", asyncHandler(async (req, res) => {
  res.json(await itinerairePourEleve(uuid.parse(req.params.eleveId)));
}));

itinerairesRouter.put("/eleve/:eleveId", asyncHandler(async (req, res) => {
  const { fenetres } = corps.parse(req.body ?? {});
  res.json(await definirPourEleve(uuid.parse(req.params.eleveId), fenetres));
}));

itinerairesRouter.put("/classe/:classe", asyncHandler(async (req, res) => {
  const { fenetres } = corps.parse(req.body ?? {});
  const classe = z.string().min(1).max(20).parse(req.params.classe);
  res.json(await definirPourClasse(classe, fenetres));
}));