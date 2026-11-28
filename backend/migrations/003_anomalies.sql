CREATE TABLE fenetres (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id uuid NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  point_id uuid NOT NULL REFERENCES points_controle(id),
  ordre integer NOT NULL,
  heure_debut time NOT NULL,
  heure_fin time NOT NULL,
  jours smallint[] NOT NULL DEFAULT '{1,2,3,4,5}',
  CONSTRAINT fenetre_ordonnee CHECK (heure_debut < heure_fin),
  UNIQUE (eleve_id, ordre)
);

CREATE TABLE exceptions_jour (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id uuid NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  jour date NOT NULL,
  motif text NOT NULL CHECK (motif IN ('jour_ferie', 'absence_justifiee', 'sortie_anticipee')),
  UNIQUE (eleve_id, jour)
);

CREATE TABLE anomalies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  eleve_id uuid NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('absence', 'hors_fenetre', 'point_absent_itineraire', 'double_scan', 'badge_inactif')),
  jour date NOT NULL,
  fenetre_id uuid REFERENCES fenetres(id) ON DELETE CASCADE,
  passage_id uuid REFERENCES passages(id) ON DELETE CASCADE,
  traitement text NOT NULL DEFAULT 'ouverte' CHECK (traitement IN ('ouverte', 'traitee')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cible_obligatoire CHECK (
    (type = 'absence' AND fenetre_id IS NOT NULL) OR (type <> 'absence' AND passage_id IS NOT NULL)
  )
);
CREATE UNIQUE INDEX anomalie_absence_unique ON anomalies (fenetre_id, jour) WHERE type = 'absence';
CREATE UNIQUE INDEX anomalie_passage_unique ON anomalies (passage_id, type) WHERE passage_id IS NOT NULL;

CREATE TABLE messages_sortants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  eleve_id uuid NOT NULL REFERENCES eleves(id) ON DELETE CASCADE,
  anomalie_id uuid NOT NULL REFERENCES anomalies(id) ON DELETE CASCADE,
  texte text NOT NULL,
  etat text NOT NULL CHECK (etat IN ('en_attente', 'envoye', 'non_emis')),
  motif_non_envoi text,
  cree_le timestamptz NOT NULL DEFAULT now(),
  UNIQUE (anomalie_id, parent_id)
);
CREATE INDEX idx_messages_eleve_jour ON messages_sortants (eleve_id, cree_le);