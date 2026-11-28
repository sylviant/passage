import { pool } from "../../db/pool.js";

export async function revoquer(jti: string, expireLe: Date) {
  await pool.query("DELETE FROM jetons_revoques WHERE expire_le < now()");
  await pool.query(
    "INSERT INTO jetons_revoques (jti, expire_le) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    [jti, expireLe],
  );
}

export async function estRevoque(jti: string): Promise<boolean> {
  const r = await pool.query("SELECT 1 FROM jetons_revoques WHERE jti = $1", [jti]);
  return (r.rowCount ?? 0) > 0;
}