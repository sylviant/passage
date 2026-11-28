import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { seed } from "../src/db/seed.js";
import { detecterAbsences, evaluerPassage } from "../src/modules/anomalies/anomalies.service.js";
import { envoyerEnAttente } from "../src/modules/notifications/notifications.service.js";
import { bearer, seConnecter } from "./helpers.js";

const app = createApp();
const JOUR = "2026-11-30"; // un lundi
const REFERENCE = new Date("2026-11-30T16:00:00Z"); // 17 h à Douala : toutes les fenêtres du lundi sont closes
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

async function ajouterPassage(eleve: string, point: "entree" | "sortie", heure: string) {
  const client = await pool.connect();
  try {
    const r = await client.query<{ id: string; heure_corrigee: Date }>(
      `INSERT INTO passages (badge_id, eleve_id, point_id, appareil_id, evenement_local_id,
         heure_locale, heure_corrigee, decalage_secondes, statut)
       SELECT $1, $2, $3, 'appareil-test-0001', gen_random_uuid(), t.ts, t.ts, 0, 'valide'
       FROM (SELECT (($4::date + $5::time) AT TIME ZONE 'Africa/Douala') AS ts) t
       RETURNING id, heure_corrigee`,
      [ids.badges[eleve], ids.eleves[eleve], ids.points[point], JOUR, heure],
    );
    await evaluerPassage(client, {
      id: r.rows[0].id, eleveId: ids.eleves[eleve], pointId: ids.points[point],
      heureCorrigee: r.rows[0].heure_corrigee, statut: "valide", motif: null,
    });
  } finally {
    client.release();
  }
}

const compter = async (type: string) =>
  Number((await pool.query("SELECT count(*) FROM anomalies WHERE type = $1", [type])).rows[0].count);
const compterMessages = async (etat: string) =>
  Number((await pool.query("SELECT count(*) FROM messages_sortants WHERE etat = $1", [etat])).rows[0].count);

describe("absence détectée sans intervention", () => {
  it("détecte l'absence à la clôture de chaque fenêtre, une seule fois", async () => {
    expect(await detecterAbsences(REFERENCE)).toBe(10); // 5 élèves x 2 fenêtres
    expect(await detecterAbsences(REFERENCE)).toBe(0); // rejouer ne crée rien
    expect(await compter("absence")).toBe(10);
  });

  it("ne déclenche rien tant que la fenêtre n'est pas close", async () => {
    expect(await detecterAbsences(new Date("2026-11-30T06:30:00Z"))).toBe(0); // 07 h 30 à Douala
  });

  it("un passage dans la fenêtre évite l'anomalie, une exception suspend la détection", async () => {
    await ajouterPassage("Amina Fotso", "entree", "07:20:00");
    await pool.query("INSERT INTO exceptions_jour (eleve_id, jour, motif) VALUES ($1, $2, 'absence_justifiee')", [
      ids.eleves["Brice Fotso"],
      JOUR,
    ]);
    expect(await detecterAbsences(REFERENCE)).toBe(7); // 10 - 1 (Amina, entrée) - 2 (Brice, exception)
  });
});

describe("anomalies liées à un passage", () => {
  it("signale un passage hors fenêtre", async () => {
    await ajouterPassage("Amina Fotso", "entree", "07:50:00");
    expect(await compter("hors_fenetre")).toBe(1);
  });

  it("signale deux lectures à moins de soixante secondes", async () => {
    await ajouterPassage("Carine Mbarga", "entree", "07:10:00");
    await ajouterPassage("Carine Mbarga", "entree", "07:10:30");
    expect(await compter("double_scan")).toBe(1);
  });

  it("signale un passage à un point absent de l'itinéraire", async () => {
    await pool.query("DELETE FROM fenetres WHERE eleve_id = $1 AND point_id = $2", [
      ids.eleves["David Mbarga"],
      ids.points.sortie,
    ]);
    await ajouterPassage("David Mbarga", "sortie", "15:40:00");
    expect(await compter("point_absent_itineraire")).toBe(1);
  });
});

describe("messages aux parents", () => {
  it("applique le plafond par élève et par jour, et le rend visible", async () => {
    await detecterAbsences(REFERENCE); // 2 anomalies par élève, plafond fixé à 1 dans les tests
    expect(await compterMessages("non_emis")).toBe(5);
    expect(await compterMessages("en_attente")).toBe(5);
    const motifs = (await pool.query("SELECT DISTINCT motif_non_envoi FROM messages_sortants WHERE etat = 'non_emis'")).rows;
    expect(motifs).toEqual([{ motif_non_envoi: "plafond_quotidien_atteint" }]);

    await envoyerEnAttente();
    expect(await compterMessages("envoye")).toBe(5);
  });

  it("un parent ne voit que les anomalies de ses enfants, l'agent n'y a pas accès", async () => {
    await detecterAbsences(REFERENCE);
    const parent1 = await seConnecter(app, "parent1");
    const r = await request(app).get("/api/anomalies").set(bearer(parent1));
    expect(r.status).toBe(200);
    expect(r.body).toHaveLength(4); // Amina et Brice, deux fenêtres chacun
    expect(r.body.every((a: { eleve: string }) => ["Amina Fotso", "Brice Fotso"].includes(a.eleve))).toBe(true);

    const agent = await seConnecter(app, "agent1");
    expect((await request(app).get("/api/anomalies").set(bearer(agent))).status).toBe(403);
  });
});