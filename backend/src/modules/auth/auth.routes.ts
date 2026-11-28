import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { config } from "../../config.js";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { authenticate } from "../../middleware/auth.js";
import { login, logout, moi } from "./auth.service.js";

const loginSchema = z.object({
  identifiant: z.string().min(1).max(100),
  motDePasse: z.string().min(1).max(128),
});

export function createAuthRouter() {
  const router = Router();

  const limiteurIp = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: config.LOGIN_IP_LIMIT,
    standardHeaders: true,
    legacyHeaders: false,
    message: { erreur: "TROP_DE_TENTATIVES", message: "Trop de tentatives, réessayez plus tard" },
  });

  router.post("/login", limiteurIp, asyncHandler(async (req, res) => {
    const { identifiant, motDePasse } = loginSchema.parse(req.body ?? {});
    res.json(await login(identifiant, motDePasse));
  }));

  router.post("/logout", authenticate, asyncHandler(async (req, res) => {
    await logout(req.user!);
    res.status(204).end();
  }));

  router.get("/me", authenticate, asyncHandler(async (req, res) => {
    res.json(await moi(req.user!.id));
  }));

  return router;
}