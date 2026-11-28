import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

if (!process.env.DATABASE_URL_TEST) {
  throw new Error("DATABASE_URL_TEST manquant : les tests n'utilisent jamais la base de développement");
}
process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
process.env.LOGIN_IP_LIMIT = "1000";