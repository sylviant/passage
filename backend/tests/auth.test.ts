import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { config } from "../src/config.js";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { seed } from "../src/db/seed.js";
import { bearer, mdp, seConnecter } from "./helpers.js";

const app = createApp();
const connexion = (identifiant: string, motDePasse: string) =>
  request(app).post("/api/auth/login").send({ identifiant, motDePasse });

beforeAll(async () => {
  await migrate();
  await seed();
});
afterAll(async () => {
  await pool.end();
});

describe("authentification", () => {
  it("renvoie un jeton pour des identifiants valides", async () => {
    const res = await connexion("responsable", mdp("responsable"));
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf("string");
    expect(res.body.utilisateur.role).toBe("responsable");
  });

  it("répond de façon identique pour un identifiant inconnu et un mauvais mot de passe", async () => {
    const inconnu = await connexion("inconnu", "Nimporte#Quoi2026");
    const faux = await connexion("agent1", "Faux#MotDePasse2026");
    expect(inconnu.status).toBe(401);
    expect(faux.status).toBe(401);
    expect(inconnu.body).toEqual(faux.body);
  });

  it("refuse une route protégée sans jeton", async () => {
    expect((await request(app).get("/api/eleves")).status).toBe(401);
  });

  it("refuse un jeton expiré", async () => {
    const expire = jwt.sign({ role: "parent" }, config.JWT_SECRET, {
      algorithm: "HS256",
      subject: randomUUID(),
      jwtid: randomUUID(),
      expiresIn: -10,
    });
    expect((await request(app).get("/api/eleves").set(bearer(expire))).status).toBe(401);
  });

  it("invalide le jeton après la déconnexion", async () => {
    const token = await seConnecter(app, "agent1");
    expect((await request(app).get("/api/auth/me").set(bearer(token))).status).toBe(200);
    expect((await request(app).post("/api/auth/logout").set(bearer(token))).status).toBe(204);
    expect((await request(app).get("/api/auth/me").set(bearer(token))).status).toBe(401);
  });

  // À garder en dernier : verrouille le compte parent2.
  it("verrouille le compte après 5 échecs, même avec le bon mot de passe ensuite", async () => {
    for (let i = 0; i < 5; i++) await connexion("parent2", "Mauvais#MotDePasse1");
    const res = await connexion("parent2", mdp("parent2"));
    expect(res.status).toBe(401);
  });
});