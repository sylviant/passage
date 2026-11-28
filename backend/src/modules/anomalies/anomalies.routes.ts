import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { requireRole } from "../../middleware/roles.js";
import { listerMessages } from "../notifications/notifications.service.js";
import { declarerException, listerAnomalies } from "./anomalies.service.js";

export const anomaliesRouter = Router();
anomaliesRouter.get("/", authenticate, requireRole("responsable", "parent"), asyncHandler(async (req, res) => {
  res.json(await listerAnomalies(req.user!));
}));

const exceptionSchema = z.object({
  eleveId: z.string().uuid(),
  jour: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((j) => {
      const d = new Date(`${j}T00:00:00Z`);
      return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(j);
    }, "Date invalide"),
  motif: z.enum(["jour_ferie", "absence_justifiee", "sortie_anticipee"]),
});

export const exceptionsRouter = Router();
exceptionsRouter.post("/", authenticate, requireRole("responsable"), asyncHandler(async (req, res) => {
  const { eleveId, jour, motif } = exceptionSchema.parse(req.body ?? {});
  res.status(201).json(await declarerException(eleveId, jour, motif));
}));

export const messagesRouter = Router();
messagesRouter.get("/", authenticate, requireRole("responsable"), asyncHandler(async (_req, res) => {
  res.json(await listerMessages());
}));