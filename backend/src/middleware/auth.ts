import type { NextFunction, Request, Response } from "express";
import { AuthError } from "../errors.js";
import { verifyToken } from "../modules/auth/token.js";
import { estRevoque } from "../modules/auth/tokens.repository.js";

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const entete = req.headers.authorization;
    if (!entete?.startsWith("Bearer ")) throw new AuthError();

    const payload = verifyToken(entete.slice(7));
    if (await estRevoque(payload.jti)) throw new AuthError("Session terminée");

    req.user = { id: payload.sub, role: payload.role, jti: payload.jti, exp: payload.exp };
    next();
  } catch (erreur) {
    next(erreur instanceof AuthError ? erreur : new AuthError("Session invalide ou expirée"));
  }
}