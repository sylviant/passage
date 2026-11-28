CREATE TABLE points_controle (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  etablissement text NOT NULL,
  libelle text NOT NULL,
  type text NOT NULL CHECK (type IN ('portail', 'autobus')),
  UNIQUE (etablissement, libelle)
);

CREATE TABLE badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id uuid NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  etat text NOT NULL DEFAULT 'actif' CHECK (etat IN ('actif', 'suspendu', 'perdu', 'revoque')),
  emis_le timestamptz NOT NULL DEFAULT now(),
  remplace_badge_id uuid REFERENCES badges(id)
);
CREATE UNIQUE INDEX un_badge_actif_par_eleve ON badges (eleve_id) WHERE etat = 'actif';

CREATE TABLE codes_utilises (
  badge_id uuid NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  creneau bigint NOT NULL,
  utilise_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (badge_id, creneau)
);

CREATE TABLE passages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  badge_id uuid REFERENCES badges(id),
  eleve_id uuid REFERENCES eleves(id),
  point_id uuid NOT NULL REFERENCES points_controle(id),
  appareil_id text NOT NULL,
  evenement_local_id uuid NOT NULL,
  heure_locale timestamptz NOT NULL,
  heure_corrigee timestamptz NOT NULL,
  heure_serveur timestamptz NOT NULL DEFAULT now(),
  decalage_secondes integer NOT NULL,
  horloge_suspecte boolean NOT NULL DEFAULT false,
  statut text NOT NULL CHECK (statut IN ('valide', 'refuse')),
  motif_refus text,
  UNIQUE (appareil_id, evenement_local_id)
);
CREATE INDEX idx_passages_eleve_heure ON passages (eleve_id, heure_corrigee);