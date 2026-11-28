CREATE TABLE syntheses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classe text NOT NULL,
  jour date NOT NULL,
  empreinte text NOT NULL,
  chiffres jsonb NOT NULL,
  texte text NOT NULL,
  origine text NOT NULL CHECK (origine IN ('modele', 'gabarit')),
  chemin text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  UNIQUE (classe, jour, empreinte)
);

CREATE TABLE appels_modele (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  horodatage timestamptz NOT NULL DEFAULT now(),
  modele text NOT NULL,
  tokens_entree integer NOT NULL DEFAULT 0,
  tokens_sortie integer NOT NULL DEFAULT 0,
  cout_estime_usd numeric(10,6) NOT NULL DEFAULT 0,
  statut text NOT NULL
);