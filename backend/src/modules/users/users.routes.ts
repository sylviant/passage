import { Router } from "express";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { creationSchema, creerUtilisateur } from "./users.service.js";

export const usersRouter = Router();

usersRouter.post("/", authenticate, requireRole("responsable"), asyncHandler(async (req, res) => {
  const entree = creationSchema.parse(req.body ?? {});
  res.status(201).json(await creerUtilisateur(entree));
}));