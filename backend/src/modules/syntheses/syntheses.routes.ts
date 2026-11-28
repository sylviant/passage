import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { synthese, validerParametres } from "./syntheses.service.js";

export const synthesesRouter = Router();
synthesesRouter.get("/", authenticate, requireRole("responsable"), asyncHandler(async (req, res) => {
  const { classe, jour } = validerParametres(req.query.classe, req.query.jour);
  res.json(await synthese(classe, jour));
}));