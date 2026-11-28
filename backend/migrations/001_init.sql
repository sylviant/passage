CREATE TYPE role_utilisateur AS ENUM ('agent', 'responsable', 'parent');

CREATE TABLE utilisateurs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  identifiant text NOT NULL UNIQUE,
  mot_de_passe_hash text NOT NULL,
  role role_utilisateur NOT NULL,
  echecs_consecutifs integer NOT NULL DEFAULT 0,
  verrouille_jusqua timestamptz,
  cree_le timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT identifiant_en_minuscules CHECK (identifiant = lower(identifiant))
);

CREATE TABLE eleves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nom text NOT NULL,
  classe text NOT NULL,
  etablissement text NOT NULL,
  etat text NOT NULL DEFAULT 'actif' CHECK (etat IN ('actif', 'inactif')),
  cree_le timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE parents_eleves (
  parent_id uuid NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  eleve_id uuid NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  PRIMARY KEY (parent_id, eleve_id)
);
CREATE INDEX idx_parents_eleves_eleve ON parents_eleves (eleve_id);

CREATE TABLE jetons_revoques (
  jti uuid PRIMARY KEY,
  expire_le timestamptz NOT NULL
);