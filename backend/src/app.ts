import express from "express";
import helmet from "helmet";
import { fileURLToPath } from "node:url";
import { errorHandler } from "./middleware/errorHandler.js";
import { createAuthRouter } from "./modules/auth/auth.routes.js";
import { badgesRouter } from "./modules/badges/badges.routes.js";
import { passagesRouter } from "./modules/passages/passages.routes.js";
import { studentsRouter } from "./modules/students/students.routes.js";
import { usersRouter } from "./modules/users/users.routes.js";
import { anomaliesRouter, exceptionsRouter, messagesRouter } from "./modules/anomalies/anomalies.routes.js";
import { itinerairesRouter, pointsRouter } from "./modules/itineraires/itineraires.routes.js";
import { synthesesRouter } from "./modules/syntheses/syntheses.routes.js";

const dossierPublic = fileURLToPath(new URL("../public", import.meta.url));

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  // HTTPS forcé et HSTS désactivés : l'application tourne en HTTP sur localhost. À réactiver derrière HTTPS.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: { ...helmet.contentSecurityPolicy.getDefaultDirectives(), "upgrade-insecure-requests": null },
      },
      hsts: false,
    }),
  );
  app.use(express.json({ limit: "100kb" }));
  app.use(express.static(dossierPublic));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.use("/api/auth", createAuthRouter());
  app.use("/api/utilisateurs", usersRouter);
  app.use("/api/eleves", studentsRouter);
  app.use("/api/badges", badgesRouter);
  app.use("/api/passages", passagesRouter);
    app.use("/api/anomalies", anomaliesRouter);
    app.use("/api/exceptions", exceptionsRouter);
    app.use("/api/messages", messagesRouter);
      app.use("/api/points-controle", pointsRouter);
      app.use("/api/itineraires", itinerairesRouter);
        app.use("/api/syntheses", synthesesRouter);

  app.use((_req, res) => {
    res.status(404).json({ erreur: "INTROUVABLE" });
  });
  app.use(errorHandler);

  return app;
}