import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { migrate } from "../src/db/migrate.js";
import { pool } from "../src/db/pool.js";
import { seed } from "../src/db/seed.js";
import { config } from "../src/config.js";
import { detecterAbsences } from "../src/modules/anomalies/anomalies.service.js";
import { calculerChiffres } from "../src/modules/syntheses/chiffres.js";
import { definirAppel, nombresAutorises, synthese } from "../src/modules/syntheses/syntheses.service.js";

const JOUR = "2026-11-30";
const REFERENCE = new Date("2026-11-30T16:00:00Z");

beforeAll(async () => {
  await migrate();
});
beforeEach(async () => {
  await seed();
  await pool.query("TRUNCATE syntheses, appels_modele");
  (config as { ANTHROPIC_API_KEY: string }).ANTHROPIC_API_KEY = "";
  await detecterAbsences(REFERENCE);
});
afterAll(async () => {
  await pool.end();
});

describe("synthèse : aucun chiffre inventé", () => {
  it("sans clé, le gabarit reprend exactement les chiffres de la base", async () => {
    const c = await calculerChiffres("6eA", JOUR);
    const s = await synthese("6eA", JOUR);
    expect(s.origine).toBe("gabarit");
    expect(nombresAutorises(s.texte, c)).toBe(true);
    expect(s.texte).toContain(`${c.absences} absences`);
  });

  it("un texte du modèle avec un chiffre inventé est refusé et remplacé par le gabarit", async () => {
    (config as { ANTHROPIC_API_KEY: string }).ANTHROPIC_API_KEY = "cle-factice";
    definirAppel(async () => ({ texte: '{"texte":"Aujourd\'hui 99 élèves sont présents dans la classe."}', tIn: 10, tOut: 10 }));
    const s = await synthese("6eA", JOUR);
    expect(s.origine).toBe("gabarit");
    expect(s.texte).not.toContain("99");
  });

  it("un texte du modèle fidèle aux chiffres est accepté, et l'appel est journalisé", async () => {
    (config as { ANTHROPIC_API_KEY: string }).ANTHROPIC_API_KEY = "cle-factice";
    const c = await calculerChiffres("6eA", JOUR);
    definirAppel(async () => ({
      texte: JSON.stringify({ texte: `Sur ${c.effectif} élèves, ${c.presents} sont présents et ${c.absences} absences sont signalées.` }),
      tIn: 100,
      tOut: 40,
    }));
    const s = await synthese("6eA", JOUR);
    expect(s.origine).toBe("modele");
    const n = (await pool.query("SELECT count(*) FROM appels_modele WHERE statut='ok'")).rows[0].count;
    expect(Number(n)).toBe(1);
    await synthese("6eA", JOUR); // identique : servie depuis la base, pas refacturée
    expect(Number((await pool.query("SELECT count(*) FROM appels_modele")).rows[0].count)).toBe(1);
  });

  it("si le service est en erreur, la synthèse reste produite", async () => {
    (config as { ANTHROPIC_API_KEY: string }).ANTHROPIC_API_KEY = "cle-factice";
    definirAppel(async () => {
      throw new Error("indisponible");
    });
    const s = await synthese("6eA", JOUR);
    expect(s.origine).toBe("gabarit");
  });
});