import type { Express } from "express";
import request from "supertest";
import { COMPTES_DEMO } from "../src/db/seed.js";

export const mdp = (identifiant: string) => COMPTES_DEMO.find((c) => c.identifiant === identifiant)!.motDePasse;

export async function seConnecter(app: Express, identifiant: string): Promise<string> {
  const res = await request(app).post("/api/auth/login").send({ identifiant, motDePasse: mdp(identifiant) });
  return res.body.token as string;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });