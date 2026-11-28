import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { listerPoints } from "./passages.repository.js";
import { listerPassages, synchroniser } from "./passages.service.js";

export const passagesRouter = Router();
passagesRouter.use(authenticate);

const lotSchema = z.object({
  appareilId: z.string().regex(/^[A-Za-z0-9-]{8,100}$/),
  heureAppareilEnvoi: z.coerce.date(),
  evenements: z
    .array(
      z.object({
        evenementLocalId: z.string().uuid(),
        code: z.string().min(1).max(300),
        pointId: z.string().uuid(),
        heureLocale: z.coerce.date(),
      }),
    )
    .min(1)
    .max(200),
});

passagesRouter.post("/sync", requireRole("agent", "responsable"), asyncHandler(async (req, res) => {
  const lot = lotSchema.parse(req.body ?? {});
  res.json({ resultats: await synchroniser(lot) });
}));

passagesRouter.get("/points", requireRole("agent", "responsable"), asyncHandler(async (_req, res) => {
  res.json(await listerPoints());
}));

passagesRouter.get("/", requireRole("responsable", "parent"), asyncHandler(async (req, res) => {
  res.json(await listerPassages(req.user!));
}));