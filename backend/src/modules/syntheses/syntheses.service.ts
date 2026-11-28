import { createHash } from "node:crypto";
import { z } from "zod";
import { config } from "../../config.js";
import { pool } from "../../db/pool.js";
import { AppError } from "../../errors.js";
import { calculerChiffres, type Chiffres } from "./chiffres.js";

const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`;

// Gabarit : exact, sec, sans modèle. Sert de repli.
export function gabarit(c: Chiffres): string {
  const parties = [`${pluriel(c.presents, "élève présent", "élèves présents")} sur ${c.effectif}`];
  if (c.absences) parties.push(pluriel(c.absences, "absence", "absences"));
  if (c.hors_fenetre) parties.push(pluriel(c.hors_fenetre, "passage hors horaire", "passages hors horaire"));
  if (c.points_non_prevus) parties.push(pluriel(c.points_non_prevus, "passage à un point non prévu", "passages à un point non prévu"));
  if (c.doubles_lectures) parties.push(pluriel(c.doubles_lectures, "double lecture", "doubles lectures"));
  if (c.badges_inactifs) parties.push(pluriel(c.badges_inactifs, "badge désactivé présenté", "badges désactivés présentés"));
  return parties.join(", ") + ".";
}

const sortieSchema = z.object({ texte: z.string().min(10).max(600) }).strict();

// Tout nombre du texte doit appartenir aux chiffres calculés : sinon le texte est refusé.
export function nombresAutorises(texte: string, c: Chiffres): boolean {
  const permis = new Set(Object.values(c).map(String));
  const trouves = texte.match(/\d+/g) ?? [];
  return trouves.every((n) => permis.has(n));
}

async function appelsDuJour(): Promise<number> {
  const r = await pool.query(
    "SELECT count(*) AS n FROM appels_modele WHERE statut <> 'plafond' AND horodatage::date = now()::date",
  );
  return Number(r.rows[0].n);
}

async function journaliser(statut: string, tIn = 0, tOut = 0) {
  const cout = (tIn * config.SYNTHESE_COUT_ENTREE_PAR_MTOK + tOut * config.SYNTHESE_COUT_SORTIE_PAR_MTOK) / 1_000_000;
  await pool.query(
    "INSERT INTO appels_modele (modele, tokens_entree, tokens_sortie, cout_estime_usd, statut) VALUES ($1,$2,$3,$4,$5)",
    [config.SYNTHESE_MODELE, tIn, tOut, cout, statut],
  );
}

type Appel = (c: Chiffres) => Promise<{ texte: string; tIn: number; tOut: number }>;

// Appel réel au modèle (API compatible OpenAI, ici Groq). Il ne reçoit que des chiffres déjà calculés.
const appelModele: Appel = async (c) => {
  const res = await fetch(config.LLM_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${config.LLM_API_KEY}`,
    },
    body: JSON.stringify({
      model: config.SYNTHESE_MODELE,
      max_tokens: 1500,
      reasoning_effort: "low",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Tu rédiges une phrase de synthèse en français pour un chef d\'établissement. Utilise UNIQUEMENT les nombres fournis, sans en calculer ni en inventer. Réponds seulement par un JSON {"texte": "..."}.',
        },
        { role: "user", content: JSON.stringify(c) },
      ],
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    choices: { message: { content?: string } }[];
    usage: { prompt_tokens: number; completion_tokens: number };
  };
  return {
    texte: data.choices?.[0]?.message?.content ?? "",
    tIn: data.usage?.prompt_tokens ?? 0,
    tOut: data.usage?.completion_tokens ?? 0,
  };
};

let appel: Appel = appelModele;
export const definirAppel = (a: Appel) => {
  appel = a;
};

function lireSortie(brut: string, c: Chiffres): string | null {
  try {
    const json = JSON.parse(brut.replace(/```json|```/g, "").trim());
    const { texte } = sortieSchema.parse(json);
    return nombresAutorises(texte, c) ? texte : null;
  } catch {
    return null;
  }
}

export async function synthese(classe: string, jour: string) {
  const chiffres = await calculerChiffres(classe, jour);
  const empreinte = createHash("sha256").update(JSON.stringify(chiffres)).digest("hex");

  // Deux demandes identiques ne sont pas facturées deux fois.
  const cache = await pool.query("SELECT * FROM syntheses WHERE classe=$1 AND jour=$2::date AND empreinte=$3", [classe, jour, empreinte]);
  if (cache.rows[0]) return cache.rows[0];

  let texte = gabarit(chiffres);
  let origine: "modele" | "gabarit" = "gabarit";
  let chemin = "gabarit_sans_cle";

  if (config.LLM_API_KEY) {
    if ((await appelsDuJour()) >= config.SYNTHESE_PLAFOND_APPELS_PAR_JOUR) {
      await journaliser("plafond");
      chemin = "gabarit_plafond_atteint";
    } else {
      chemin = "gabarit_apres_echec";
      for (let essai = 1; essai <= 2; essai++) {
        try {
          const r = await appel(chiffres);
          await journaliser("ok", r.tIn, r.tOut);
          const lu = lireSortie(r.texte, chiffres);
          if (lu) {
            texte = lu;
            origine = "modele";
            chemin = essai === 1 ? "modele" : "modele_apres_nouvel_essai";
            break;
          }
        } catch {
          await journaliser("erreur");
          break; // service indisponible : pas de nouvel essai, repli immédiat
        }
      }
    }
  }

  const r = await pool.query(
    `INSERT INTO syntheses (classe, jour, empreinte, chiffres, texte, origine, chemin)
     VALUES ($1,$2::date,$3,$4,$5,$6,$7) ON CONFLICT (classe, jour, empreinte) DO UPDATE SET texte = EXCLUDED.texte
     RETURNING *`,
    [classe, jour, empreinte, JSON.stringify(chiffres), texte, origine, chemin],
  );
  return r.rows[0];
}

export function validerParametres(classe: unknown, jour: unknown) {
  const p = z.object({ classe: z.string().min(1).max(20), jour: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).safeParse({ classe, jour });
  if (!p.success) throw new AppError(400, "PARAMETRES_INVALIDES", "classe et jour (AAAA-MM-JJ) requis");
  return p.data;
}