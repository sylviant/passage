import "./env.js";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL manquant"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET doit faire au moins 32 caractères"),
  JWT_TTL_MINUTES: z.coerce.number().int().positive().default(30),
  LOGIN_IP_LIMIT: z.coerce.number().int().positive().default(20),
    BADGE_MASTER_KEY: z.string().min(32, "BADGE_MASTER_KEY doit faire au moins 32 caractères"),
    BADGE_CODE_TTL_SECONDS: z.coerce.number().int().min(10).default(30),
    BADGE_CODE_GRACE_SECONDS: z.coerce.number().int().min(0).default(15),
    CLOCK_SUSPECT_SECONDS: z.coerce.number().int().positive().default(300),
      ECOLE_FUSEAU: z.string().default("Africa/Douala"),
      ABSENCE_TOLERANCE_SECONDS: z.coerce.number().int().min(0).default(120),
      ANOMALIE_JOB_INTERVAL_SECONDS: z.coerce.number().int().min(1).default(60),
      MAX_MESSAGES_PER_STUDENT_PER_DAY: z.coerce.number().int().min(0).default(3),
  LLM_API_KEY: z.string().default(""),
  LLM_URL: z.string().url().default("https://api.groq.com/openai/v1/chat/completions"),        SYNTHESE_MODELE: z.string().default("claude-haiku-4-5"),
        SYNTHESE_PLAFOND_APPELS_PAR_JOUR: z.coerce.number().int().min(0).default(20),
        SYNTHESE_COUT_ENTREE_PAR_MTOK: z.coerce.number().min(0).default(1),
        SYNTHESE_COUT_SORTIE_PAR_MTOK: z.coerce.number().min(0).default(5),
});

export const config = schema.parse(process.env);