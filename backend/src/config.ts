import "./env.js";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL manquant"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET doit faire au moins 32 caractères"),
  JWT_TTL_MINUTES: z.coerce.number().int().positive().default(30),
  LOGIN_IP_LIMIT: z.coerce.number().int().positive().default(20),
});

export const config = schema.parse(process.env);