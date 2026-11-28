import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { config } from "../../config.js";

export type Role = "agent" | "responsable" | "parent";
const ROLES: Role[] = ["agent", "responsable", "parent"];

export interface TokenPayload {
  sub: string;
  role: Role;
  jti: string;
  exp: number;
}

export function signToken(userId: string, role: Role): string {
  return jwt.sign({ role }, config.JWT_SECRET, {
    algorithm: "HS256",
    subject: userId,
    jwtid: randomUUID(),
    expiresIn: config.JWT_TTL_MINUTES * 60,
  });
}

export function verifyToken(token: string): TokenPayload {
  const p = jwt.verify(token, config.JWT_SECRET, { algorithms: ["HS256"] });
  if (typeof p === "string" || !p.sub || !p.jti || !p.exp || !ROLES.includes(p.role)) {
    throw new Error("jeton invalide");
  }
  return { sub: p.sub, role: p.role, jti: p.jti, exp: p.exp };
}