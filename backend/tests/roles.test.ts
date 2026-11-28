import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { seed } from "../src/db/seed.js";
import { bearer, seConnecter } from "./helpers.js";

const app = createApp();
const nouveau = { nom: "Nouvel Agent", identifiant: "agent2", motDePasse: "Nouveau#Badge2026", role: "agent" };
beforeAll(async () => {
  await migrate();
  await seed();
});
afterAll(async () => {
  await pool.end();
});

describe("contrôle des rôles par le serveur", () => {
  it("interdit la liste des élèves à l'agent", async () => {
    const token = await seConnecter(app, "agent1");
    expect((await request(app).get("/api/eleves").set(bearer(token))).status).toBe(403);
  });

  it("interdit la création d'utilisateur à un parent", async () => {
    const token = await seConnecter(app, "parent1");
    expect((await request(app).post("/api/utilisateurs").set(bearer(token)).send(nouveau)).status).toBe(403);
  });

  it("rejette un mot de passe faible côté serveur", async () => {
    const token = await seConnecter(app, "responsable");
    const res = await request(app).post("/api/utilisateurs").set(bearer(token)).send({ ...nouveau, motDePasse: "faible" });
    expect(res.status).toBe(400);
  });

  it("crée un utilisateur sans jamais renvoyer le hash, puis refuse le doublon", async () => {
    const token = await seConnecter(app, "responsable");
    const ok = await request(app).post("/api/utilisateurs").set(bearer(token)).send(nouveau);
    expect(ok.status).toBe(201);
    expect(JSON.stringify(ok.body)).not.toContain("hash");
    const doublon = await request(app).post("/api/utilisateurs").set(bearer(token)).send(nouveau);
    expect(doublon.status).toBe(409);
  });
});