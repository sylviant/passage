import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { seed } from "../src/db/seed.js";
import { bearer, seConnecter } from "./helpers.js";

const app = createApp();
let ids: Awaited<ReturnType<typeof seed>>;

beforeAll(async () => {
  await migrate();
});
beforeEach(async () => {
  ids = await seed();
});
afterAll(async () => {
  await pool.end();
});

describe("gestion des itinéraires", () => {
  it("le responsable remplace l'itinéraire d'une classe, l'agent n'en a pas le droit", async () => {
    const responsable = await seConnecter(app, "responsable");
    const agent = await seConnecter(app, "agent1");
    const corps = { fenetres: [{ pointId: ids.points.entree, heureDebut: "08:00", heureFin: "08:30", jours: [1, 2, 3, 4, 5] }] };

    expect((await request(app).put("/api/itineraires/classe/6eA").set(bearer(agent)).send(corps)).status).toBe(403);

    const r = await request(app).put("/api/itineraires/classe/6eA").set(bearer(responsable)).send(corps);
    expect(r.status).toBe(200);
    expect(Number((await pool.query("SELECT count(*) FROM fenetres")).rows[0].count)).toBe(5);

    const inverse = { fenetres: [{ ...corps.fenetres[0], heureDebut: "09:00" }] };
    expect((await request(app).put("/api/itineraires/classe/6eA").set(bearer(responsable)).send(inverse)).status).toBe(400);
  });
});