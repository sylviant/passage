import { pool } from "./pool.js";
import { genererCode } from "../modules/badges/badge-code.js";

const N = Number(process.argv[2] ?? 20);

try {
  for (let i = 1; i <= N; i++) {
    const nom = `Élève Démo ${String(i).padStart(2, "0")}`;
    const existe = await pool.query("SELECT 1 FROM eleves WHERE nom = $1", [nom]);
    if (existe.rowCount) continue;
    const e = await pool.query(
      "INSERT INTO eleves (nom, classe, etablissement) VALUES ($1, '6eA', 'Collège de démonstration') RETURNING id",
      [nom],
    );
    await pool.query("INSERT INTO badges (eleve_id) VALUES ($1)", [e.rows[0].id]);
  }
  const r = await pool.query<{ id: string }>(
    `SELECT b.id FROM badges b JOIN eleves e ON e.id = b.eleve_id
     WHERE e.nom LIKE 'Élève Démo %' AND b.etat = 'actif' ORDER BY e.nom LIMIT $1`,
    [N],
  );
  for (const b of r.rows) console.log(genererCode(b.id).code);
} finally {
  await pool.end();
}