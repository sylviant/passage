import express from "express";
import helmet from "helmet";
import { errorHandler } from "./middleware/errorHandler.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { studentsRouter } from "./modules/students/students.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", createAuthRouter());
  app.use("/api/utilisateurs", usersRouter);
  app.use("/api/eleves", studentsRouter);

  app.use((_req, res) => {
    res.status(404).json({ erreur: "INTROUVABLE" });
  });
  app.use(errorHandler);

  return app;
}