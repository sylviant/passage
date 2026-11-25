# Passage — suivi des passages d'élèves par badge

Test technique Afric'Éduc, sujet B. Module de suivi des passages en réseau dégradé,
avec synthèse assistée par IA.

## Technologies et justification
| Brique | Choix | Raison |
|---|---|---|
| API | Node.js, Express, TypeScript | Outil maîtrisé, même langage que l'interface, Express reste simple à expliquer |
| Base | PostgreSQL | Contraintes d'unicité, transactions, ON CONFLICT pour la synchronisation sans doublon |
| Interface | React, Vite, PWA | Scan utilisable hors ligne (Service Worker, IndexedDB), un code pour téléphone et ordinateur |
| Tests | Vitest, Supertest | Rapides, intégrés à GitHub Actions |
| Lancement | Docker Compose (base) | Base recréable depuis le dépôt |

## Installation et lancement

Détail des choix : voir DECISIONS.md.

## Installation et lancement
Prérequis : Node.js 20(ou une version stable ulterieur), Docker.

```bash
 git clone https://github.com/sylviant/passage.git
 cd passage
 cp .env.example .env        # puis renseigner les valeurs 
 docker compose up -d        # base PostgreSQL
 cd backend
 npm ci
 npm run dev     
 ```            

## Comptes de test
À compléter après le seed.

## Lancer les tests
```bash
cd backend
npm test
```

## Sécurité
| Point | Traitement prévu | État |
|---|---|---|
| Mots de passe | argon2id, 8 caractères minimum | à faire |
| Tentatives de connexion | limitation, message identique | à faire |
| Session | JWT 30 min, révocation à la déconnexion | à faire |
| Rôles | contrôle côté serveur par middleware | à faire |
| Cloisonnement | un parent ne lit que ses enfants, testé automatiquement | à faire |
| Entrées | validation Zod, requêtes paramétrées | à faire |
| XSS | échappement à l'affichage, aucun HTML brut | à faire |
| Secrets | variables d'environnement, .env ignoré, .env.example vide | fait |
| Badge | code tournant à usage unique, vérifié par le serveur | à faire |

Avec plus de temps : limitation de débit partagée entre instances, rotation des secrets
de badge, journal d'audit complet, analyse automatique des dépendances.


## Mode dégradé


## État d'avancement
**Fait**
- Dépôt, historique de commits, intégration continue verte
- Squelette de l'API (/health) et premier test
- Base PostgreSQL via Docker Compose
- Documents DECISIONS.md et JOURNAL-IA.md ouverts, décisions D1 à D8 posées

**En cours**
- Migrations et données de départ
- Authentification, rôles, cloisonnement

**À faire, dans cet ordre**
1. Badges et code tournant, scan hors ligne, synchronisation sans doublon
2. Fenêtres horaires et détection des anomalies (job planifié)
3. Messages sortants et plafond par élève
4. Synthèse IA avec les quatre garde-fous
5. Interface PWA minimale
6. Vidéos, finalisation de la documentation



**Non prévu faute de temps (à confirmer)**
- Interface soignée, hébergement, tests exhaustifs
