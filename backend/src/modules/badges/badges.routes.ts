import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { codePourParent, emettreBadge, modifierEtat } from "./badges.service.js";

export const badgesRouter = Router();
badgesRouter.use(authenticate);

const uuid = z.string().uuid();

badgesRouter.post("/", requireRole("responsable"), asyncHandler(async (req, res) => {
  const { eleveId } = z.object({ eleveId: uuid }).parse(req.body ?? {});
  res.status(201).json(await emettreBadge(eleveId));
}));

badgesRouter.patch("/:id/etat", requireRole("responsable"), asyncHandler(async (req, res) => {
  const id = uuid.parse(req.params.id);
  const { etat } = z.object({ etat: z.enum(["actif", "suspendu", "perdu", "revoque"]) }).parse(req.body ?? {});
  res.json(await modifierEtat(id, etat));
}));

badgesRouter.get("/eleve/:eleveId/code", requireRole("parent"), asyncHandler(async (req, res) => {
  const eleveId = uuid.parse(req.params.eleveId);
  res.set("Cache-Control", "no-store");
  res.json(await codePourParent(req.user!, eleveId));
}));