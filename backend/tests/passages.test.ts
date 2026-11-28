import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { seed } from "../src/db/seed.js";
import { genererCode } from "../src/modules/badges/badge-code.js";
import { bearer, seConnecter } from "./helpers.js";

const app = createApp();
const TTL_MS = 30_000;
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

function evenement(badgeId: string, date: Date = new Date()) {
  return {
    evenementLocalId: randomUUID(),
    code: genererCode(badgeId, date).code,
    pointId: ids.points.entree,
    heureLocale: date.toISOString(),
  };
}

async function envoyer(token: string, evenements: unknown[], appareilId = "appareil-test-0001", heureEnvoi = new Date()) {
  return request(app)
    .post("/api/passages/sync")
    .set(bearer(token))
    .send({ appareilId, heureAppareilEnvoi: heureEnvoi.toISOString(), evenements });
}

const compterValides = async () =>
  Number((await pool.query("SELECT count(*) FROM passages WHERE statut = 'valide'")).rows[0].count);

describe("synchronisation hors ligne", () => {
  it("vingt scans donnent vingt passages, même renvoyés deux fois", async () => {
    const agent = await seConnecter(app, "agent1");
    const badges = Object.values(ids.badges);
    const evenements = Array.from({ length: 20 }, (_, i) =>
      evenement(badges[i % badges.length], new Date(Date.now() - i * TTL_MS)),
    );

    const premier = await envoyer(agent, evenements);
    expect(premier.body.resultats.every((r: { statut: string }) => r.statut === "accepte")).toBe(true);
    expect(await compterValides()).toBe(20);

    const second = await envoyer(agent, evenements);
    expect(second.body.resultats.every((r: { statut: string }) => r.statut === "doublon")).toBe(true);
    expect(await compterValides()).toBe(20);
  });

  it("une synchronisation interrompue puis relancée ne crée aucun doublon", async () => {
    const agent = await seConnecter(app, "agent1");
    const badges = Object.values(ids.badges);
    const evenements = Array.from({ length: 20 }, (_, i) =>
      evenement(badges[i % badges.length], new Date(Date.now() - i * TTL_MS)),
    );

    await envoyer(agent, evenements.slice(0, 8));
    const relance = await envoyer(agent, evenements);
    const statuts = relance.body.resultats.map((r: { statut: string }) => r.statut);
    expect(statuts.slice(0, 8).every((s: string) => s === "doublon")).toBe(true);
    expect(await compterValides()).toBe(20);
  });
});

describe("badge photographié ou invalide", () => {
  it("refuse le même code présenté une seconde fois depuis un autre appareil", async () => {
    const agent = await seConnecter(app, "agent1");
    const badge = ids.badges["Amina Fotso"];
    const date = new Date();
    const ev1 = evenement(badge, date);
    const ev2 = { ...evenement(badge, date), code: ev1.code };

    const a = await envoyer(agent, [ev1], "appareil-test-0001");
    const b = await envoyer(agent, [ev2], "appareil-test-0002");
    expect(a.body.resultats[0].statut).toBe("accepte");
    expect(b.body.resultats[0]).toMatchObject({ statut: "refuse", motif: "code_rejoue" });
  });

  it("refuse un code trop ancien", async () => {
    const agent = await seConnecter(app, "agent1");
    const ancien = evenement(ids.badges["Amina Fotso"], new Date(Date.now() - 5 * 60_000));
    const ev = { ...ancien, heureLocale: new Date().toISOString() };
    const r = await envoyer(agent, [ev]);
    expect(r.body.resultats[0]).toMatchObject({ statut: "refuse", motif: "code_expire" });
  });

  it("refuse un code dont la signature est modifiée", async () => {
    const agent = await seConnecter(app, "agent1");
    const ev = evenement(ids.badges["Amina Fotso"]);
    ev.code = ev.code.slice(0, -1) + (ev.code.endsWith("A") ? "B" : "A");
    const r = await envoyer(agent, [ev]);
    expect(r.body.resultats[0]).toMatchObject({ statut: "refuse", motif: "code_invalide" });
  });

  it("invalide l'ancien badge dès la réémission", async () => {
    const responsable = await seConnecter(app, "responsable");
    const agent = await seConnecter(app, "agent1");
    const nouveau = await request(app)
      .post("/api/badges")
      .set(bearer(responsable))
      .send({ eleveId: ids.eleves["Amina Fotso"] });
    expect(nouveau.status).toBe(201);

    const r = await envoyer(agent, [evenement(ids.badges["Amina Fotso"]), evenement(nouveau.body.id)]);
    const lecture = r.body.resultats.map((x: { statut: string; motif?: string }) => `${x.statut}:${x.motif ?? ""}`);
    expect(lecture).toEqual(["refuse:badge_inactif", "accepte:"]);
  });

  it("refuse un badge suspendu", async () => {
    const responsable = await seConnecter(app, "responsable");
    const agent = await seConnecter(app, "agent1");
    const maj = await request(app)
      .patch(`/api/badges/${ids.badges["Amina Fotso"]}/etat`)
      .set(bearer(responsable))
      .send({ etat: "suspendu" });
    expect(maj.status).toBe(200);
    const r = await envoyer(agent, [evenement(ids.badges["Amina Fotso"])]);
    expect(r.body.resultats[0]).toMatchObject({ statut: "refuse", motif: "badge_inactif" });
  });
});

describe("horloge de l'appareil", () => {
  it("corrige un décalage de deux heures et le signale", async () => {
    const agent = await seConnecter(app, "agent1");
    const reel = new Date();
    const deuxHeures = 2 * 3600 * 1000;
    const ev = { ...evenement(ids.badges["Amina Fotso"], reel), heureLocale: new Date(reel.getTime() + deuxHeures).toISOString() };

    const r = await envoyer(agent, [ev], "appareil-test-0001", new Date(Date.now() + deuxHeures));
    expect(r.body.resultats[0].statut).toBe("accepte");
    const ligne = (await pool.query("SELECT horloge_suspecte, decalage_secondes FROM passages")).rows[0];
    expect(ligne.horloge_suspecte).toBe(true);
    expect(Math.abs(ligne.decalage_secondes + 7200)).toBeLessThan(5);
  });
});

describe("consultation des passages", () => {
  it("un parent ne voit que les passages de ses enfants, l'agent n'y a pas accès", async () => {
    const agent = await seConnecter(app, "agent1");
    await envoyer(agent, [evenement(ids.badges["Amina Fotso"]), evenement(ids.badges["Carine Mbarga"])]);

    const parent1 = await seConnecter(app, "parent1");
    const liste = await request(app).get("/api/passages").set(bearer(parent1));
    expect(liste.status).toBe(200);
    expect(liste.body.map((p: { eleve: string }) => p.eleve)).toEqual(["Amina Fotso"]);

    expect((await request(app).get("/api/passages").set(bearer(agent))).status).toBe(403);
  });
});