import type { RequestHandler } from "express";
import { AuthError, ForbiddenError } from "../errors.js";
import type { Role } from "../modules/auth/token.js";

export const requireRole =
  (...rolesAutorises: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new AuthError());
    if (!rolesAutorises.includes(req.user.role)) return next(new ForbiddenError());
    next();
  };