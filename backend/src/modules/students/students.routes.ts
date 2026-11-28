import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { listerEleves, obtenirEleve } from "./students.service.js";

export const studentsRouter = Router();
studentsRouter.use(authenticate, requireRole("responsable", "parent"));

studentsRouter.get("/", asyncHandler(async (req, res) => {
  res.json(await listerEleves(req.user!));
}));

studentsRouter.get("/:id", asyncHandler(async (req, res) => {
  const id = z.string().uuid().parse(req.params.id);
  res.json(await obtenirEleve(req.user!, id));
}));