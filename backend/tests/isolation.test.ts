import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { seed } from "../src/db/seed.js";
import { bearer, seConnecter } from "./helpers.js";

const app = createApp();
let eleves: Record<string, string>;

beforeAll(async () => {
  await migrate();
  eleves = (await seed()).eleves;
});
afterAll(async () => {
  await pool.end();
});

describe("cloisonnement des données", () => {
  it("un parent ne voit que ses propres enfants", async () => {
    const token = await seConnecter(app, "parent1");
    const res = await request(app).get("/api/eleves").set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.map((e: { nom: string }) => e.nom).sort()).toEqual(["Amina Fotso", "Brice Fotso"]);
  });

  it("refuse l'élève d'un autre parent en changeant l'identifiant dans l'adresse", async () => {
    const token = await seConnecter(app, "parent1");
    const res = await request(app).get(`/api/eleves/${eleves["Carine Mbarga"]}`).set(bearer(token));
    expect(res.status).toBe(404);
    expect(JSON.stringify(res.body)).not.toContain("Carine");
  });

  it("autorise le parent concerné", async () => {
    const token = await seConnecter(app, "parent2");
    const res = await request(app).get(`/api/eleves/${eleves["Carine Mbarga"]}`).set(bearer(token));
    expect(res.status).toBe(200);
  });

  it("rejette un identifiant qui n'est pas un UUID", async () => {
    const token = await seConnecter(app, "parent1");
    expect((await request(app).get("/api/eleves/1").set(bearer(token))).status).toBe(400);
  });

  it("le responsable voit les cinq élèves", async () => {
    const token = await seConnecter(app, "responsable");
    const res = await request(app).get("/api/eleves").set(bearer(token));
    expect(res.body).toHaveLength(5);
  });
});