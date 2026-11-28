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
| Mots de passe | argon2id, 8 caractères minimum | fait |
| Tentatives de connexion | limitation, message identique | fait |
| Session | JWT 30 min, révocation à la déconnexion |  fait |
| Rôles | contrôle côté serveur par middleware | fait |
| Cloisonnement | un parent ne lit que ses enfants, testé automatiquement | fait |
| Entrées | validation Zod, requêtes paramétrées | fait |
| XSS | échappement à l'affichage, aucun HTML brut | fait |
| Secrets | variables d'environnement, .env ignoré, .env.example vide | fait |
| Badge | code tournant à usage unique, vérifié par le serveur | à fait |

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

**À fait, dans cet ordre**
1. Badges et code tournant, scan hors ligne, synchronisation sans doublon
2. Fenêtres horaires et détection des anomalies (job planifié)
3. Messages sortants et plafond par élève
4. Synthèse IA avec les quatre garde-fous
5. Interface PWA minimale
6. Vidéos, finalisation de la documentation



# Passage : suivi des passages d'élèves par badge

Module réduit de SchoolLogs (test technique Afric'Éduc, sujet B). Badge à code tournant, scan hors ligne, détection d'anomalies, messages aux parents, synthèse assistée par IA.

## Technologies et justification
- **Node.js 24, Express, TypeScript** : maîtrise de la stack, typage strict, séparation routes / services / repositories.
- **PostgreSQL (Docker Compose)** : contraintes d'intégrité (clés uniques, CHECK, index partiels) qui portent l'idempotence et l'unicité du badge actif.
- **Interface HTML/JS sans framework** dans `backend/public` : l'énoncé ne valorise pas l'interface ; une CSP stricte reste possible sans script en ligne.
- **Vitest + Supertest**, **GitHub Actions**.

## Installation
```powershell
docker compose up -d
Copy-Item .env.example .env      # puis renseigner BADGE_MASTER_KEY (voir le fichier)
cd backend
npm ci
npm run db:setup                 # migrations + données de départ + démonstration
npm run dev                      # http://localhost:3000
```

## Comptes de test
| Rôle | Identifiant | Mot de passe |
|---|---|---|
| Responsable | responsable | Resp#Passage26 |
| Agent de portail | agent1 | Agent#Passage26 |
| Parent (Amina et Brice) | parent1 | Parent1#Passage26 |
| Parent (Carine, David, Esther) | parent2 | Parent2#Passage26 |

Comptes de démonstration propres à ce dépôt.

## Tests
```powershell
cd backend
npm test
```
Ils couvrent : authentification et verrouillage, rôles, cloisonnement des parents, hachage, code de badge (signature, expiration, rejeu), synchronisation sans doublon (20 scans, interruption), correction d'horloge, détection d'absence, anomalies, plafond de messages, itinéraires, synthèse (aucun chiffre inventé).

## Sécurité
- Mots de passe hachés en **argon2id**, 8 caractères minimum.
- **5 échecs** verrouillent le compte ; réponse identique pour identifiant inconnu et mauvais mot de passe.
- Jeton à durée limitée, **déconnexion effective** (jetons révoqués en base).
- **Rôles contrôlés par le serveur** (middleware), pas seulement dans l'interface.
- **Cloisonnement** : un parent obtient 404/403 sur l'élève d'un autre, même en changeant l'identifiant dans l'adresse (testé).
- Entrées validées côté serveur (zod) ; requêtes toutes paramétrées.
- **XSS** : tout affichage passe par `textContent`, CSP helmet active, aucun script en ligne.
- **Badge** : code `v1.<id aléatoire>.<créneau 30 s>.<HMAC>`, aucune donnée nominative, signature vérifiée par le serveur, **usage unique** (clé primaire badge+créneau), refus après expiration.
- Secrets dans `.env` (ignoré par git) ; `.env.example` sans valeur réelle.
- **Limites connues** : jeton stocké dans `localStorage` (une XSS le volerait) ; pas de HTTPS en local ; pas de limitation de débit globale, seulement sur la connexion. Avec plus de temps : cookie HttpOnly, HTTPS, rotation des clés, journal d'audit.

## Mode dégradé
- **Sans réseau** : l'écran de scan fonctionne (Service Worker + file locale) ; les scans partent au retour du réseau.
- **Sans clé d'API IA, ou service en erreur** : la synthèse est produite par un **gabarit** exact. Le chemin emprunté (`modele`, `gabarit_sans_cle`, `gabarit_apres_echec`, `gabarit_plafond_atteint`) est enregistré en base.
- Tous les chiffres sont calculés par le code ; la sortie du modèle est refusée si elle contient un nombre absent de ces chiffres.
- Appels journalisés (horodatage, modèle, tokens, coût estimé), plafond quotidien configurable, cache par empreinte.
- Fournisseur : API compatible OpenAI (testée avec Groq, `openai/gpt-oss-20b`).

## Ce qui n'est pas terminé
- [Lecture caméra du QR : à retirer de cette liste si elle fonctionne.]
- Pas de table `itineraires` : la table `fenetres` porte élève, point, ordre et jours.
- Pas d'écran pour les exceptions de jour ni pour l'émission d'un badge (API seulement).
- `journal_audit` (journal des consultations) non réalisé.
- Envoi réel de SMS non réalisé (interface `FournisseurMessages` prête).
- Pas de notion de « retard » dans la synthèse : elle compte les passages hors horaire.
- Un test de synthèse dépend de la configuration locale [à retirer si corrigé].
- Planificateur : un seul processus ; en production, cron ou file avec verrou.



**Non prévu faute de temps (à confirmer)**
- Interface soignée, hébergement, tests exhaustifs


