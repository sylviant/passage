import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../errors.js";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      erreur: "DONNEES_INVALIDES",
      details: err.issues.map((i) => ({ champ: i.path.join("."), message: i.message })),
    });
    return;
  }
  if (err instanceof AppError) {
    res.status(err.status).json({ erreur: err.code, message: err.message });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ erreur: "JSON_INVALIDE" });
    return;
  }
  console.error(err);
  res.status(500).json({ erreur: "ERREUR_INTERNE" });
};