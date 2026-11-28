import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

const dossier = fileURLToPath(new URL("../../migrations", import.meta.url));

export async function migrate() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      nom text PRIMARY KEY,
      applique_le timestamptz NOT NULL DEFAULT now()
    )`);

  const fichiers = (await fs.readdir(dossier)).filter((f) => f.endsWith(".sql")).sort();

  for (const fichier of fichiers) {
    const dejaFait = await pool.query("SELECT 1 FROM schema_migrations WHERE nom = $1", [fichier]);
    if (dejaFait.rowCount) continue;

    const sql = await fs.readFile(path.join(dossier, fichier), "utf8");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (nom) VALUES ($1)", [fichier]);
      await client.query("COMMIT");
      console.log("migration appliquée :", fichier);
    } catch (erreur) {
      await client.query("ROLLBACK");
      throw erreur;
    } finally {
      client.release();
    }
  }
}