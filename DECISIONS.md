# Décisions pendant la conception

Format de chaque décision : contexte, option retenue, option écartée, raison, conséquence.

## D1 — Empêcher la réutilisation d'un badge photographié

- Contexte : un badge photographie ne doit pas permettre de ce faire passer pour un eleve, un code statique contenat l'identifiantde l'eleve est interdit
- Option retenue :un code tournant a usage unique, le qr contient un identifiant de badge aleatoireun crenaux de 30 seconde et une signature Hmac-sh256calculer avec un secret propre 
- Option écartée : Qr statique signé, une image resterait valable indefinement
- Raison : une photo devient utilisable apres 30 secondeet rejouable une seul fois
- Conséquence pour l'agent de portail : le telephone de l'agent de garde aucune secret donc le code est validé par le serveur

## D2 — Un passage enregistré une seule fois

- Contexte : le client peut envoyer le meme lot plusieurs fois
- Option retenue : chaque scan recoit un UUID GENERER SUR l'appareilla base impose UNIQUE
- Option écartée : dedoublonner par badge et l'heure, deux scans legitime prochespourait etre perdus
- Raison : l'unicité est garantie par la base pas par code client.

## D3 — Heure locale fausse

- Contexte : l'horloge du telephone de l'agent peut etre décalé 
- Option retenue : concervé l'heur local, calculer le decalagea la synchronisation, seuil de 5 minutes, signalement
- Option écartée : ignorer les passages a l'heur fausse
- Raison : rien n'est perdu, rien n'est corrumpu et decalage reste donc visible
- Limite connue: le decalage mesuré à la synchronisation suppose que lhorloge n'a pas  ete modifiée entre le scan et l'envoi

## D4 — Détection d'une absence de passage

- Contexte : détecté q'1 événement ne s'est pas produit, sans que personne n'ouvre l'app
- Option retenue : un job planifier côté serveur, exécuté toutes les minute. Il cherche les  fenêtres terminées (fin + 2 min de tolérance) pour un jour d'application, sans exception du jour et sans passage valide, puis crée l'anomali. Contrainte unique
  (élève, fenêtre, date) : le job peut tourner plusieurs fois sans doublon. Au démarrage, il rattrape les fenêtres manquées pendant un arrêt.
- Option écartée : calculer l'absence quand quelqu'un consulte la liste, parce que l'anormali ne s'ouvre pas tanque personne n'ouvre l'application et les parent ne seraient pas au courant
- Raison : l événement est déclenché par le temps, pas par une action humaine.

## D5 — Cinquième anomalie(badge non actif scanné)

- Anomalie choisie : scan d'un badge suspendu, perdu ou révoquer, cinquième anomalie badge_inactif
- Option écartée :  horloge d'appareil dérivante ou retard cumuler
- Raison : liée au cycle de vie des badges, c'est un signal de sécurité

## D6 — Choix de la stack

- Option retenue : Node.js (Express, TypeScript), PostgreSQL, React en PWA, Docker Compose pour la base
- Options écartées : NestJS (plus lourd à justifier), SQLite (unpeu trop utiliser et fuseaux plus faibles), Flutter (plus lourd pour le hors-ligne , la démonstration et le plus important pour moi, dart est un peut  plus dificile que que le javaScript).
- Raison : maîtrise des outils, actuelement en plein apprentissage de Docker Compose, exigence d'unicité et de transactions couvertes par PostgreSQL, hors-ligne couvert par Service Worker et IndexedDB, lancement simple.

## D7 — Écarts avec le modèle de données indicatif

- Ajouts : table des code de badge utilisés (anti-rejeu), table des exceptions de jour, table des appels au modèle de langage (coût), table des jetons révoqués (déconnexion).
- Ajouts sur les passages : statut de validation, heur corrigé, statut de l'horloge.
- Raison : chaque ajout porte une exigence du sujet (rejeu, exceptions, coût plafonné, déconnexion effective).

## D8 — Authentification et session

- Option retenue : mot de passe haché avec argon2id (8 caractères minimum) jeton JWT de 30 minutes, déconnexion en révoquant l'identifiant du jeton, limitation des tentatives
  par compte et par adresse, message d'erreur identique que l'identifiant existe ou non.
- Option écartée : jeton sans possibilité de révocation (la déconnexion ne serait pas effective), hachage rapide de type SHA-256 (interdit par le sujet).


# Décisions pendant le developpement 

## D1. Badge copié : code tournant à usage unique
- **Retenu** : `v1.<id badge aléatoire>.<créneau 30 s>.<HMAC>`, secret dérivé de `BADGE_MASTER_KEY` (rien en base), tolérance de 15 s, usage unique par (badge, créneau).
- **Écarté** : QR statique (interdit par le sujet) ; jeton à usage unique stocké (demande une connexion au moment d'afficher).
- **Raison** : une photo ne vaut que quelques secondes et un seul scan. **Contrainte pour l'agent** : le téléphone du parent doit afficher le code en direct ; l'agent ne peut pas valider seul, c'est le serveur qui vérifie.

## D2. Un passage enregistré une seule fois
- **Retenu** : UUID d'événement généré sur l'appareil, contrainte `UNIQUE (appareil, événement)`, verrou `pg_advisory_xact_lock`, retrait de la file seulement sur accusé du serveur.
- **Écarté** : déduplication par heure + badge (fragile avec des horloges fausses).
- **Raison** : le client peut renvoyer le même lot ; la base est l'arbitre. Sans verrou, deux envois simultanés pourraient passer la vérification en même temps.

## D3. Heure locale fausse : corriger et signaler
- **Retenu** : décalage = heure serveur − heure de l'appareil à l'envoi ; heure corrigée utilisée pour tout ; heure brute conservée ; passage marqué `horloge_suspecte` au-delà de 5 min.
- **Écarté** : rejeter (on perdrait un vrai passage) ; ignorer (données corrompues).
- **Limite** : suppose que l'horloge ne dérive pas entre le scan et l'envoi.

## D4. Détecter une absence sans que personne n'ouvre l'application
- **Retenu** : job serveur toutes les 60 s, fenêtres closes (fin + 2 min) sans passage valide ni exception, rattrapage au démarrage (aujourd'hui et hier), index uniques pour l'idempotence.
- **Écarté** : calcul à l'ouverture de l'écran (rien ne se passerait seul).
- **Limite** : un seul processus ; en production, cron ou file de jobs avec verrou.

## D5. Cinquième anomalie : `badge_inactif`
- **Retenu** : un badge suspendu, perdu ou révoqué qui est présenté déclenche une anomalie.
- **Raison** : signal de sécurité réel (badge perdu utilisé) ; les scans refusés sont enregistrés pour cela.

## D6. Évaluation des anomalies après le COMMIT
- **Retenu** : transaction séparée, après l'enregistrement du passage.
- **Écarté** : même transaction (un bug de détection ferait perdre un scan).
- **Limite** : un arrêt entre les deux manquerait l'anomalie ; piste : table outbox.

## D7. Synthèse : le modèle ne compte pas
- **Retenu** : chiffres calculés par le code, modèle limité à la rédaction, sortie JSON validée par schéma, tout nombre vérifié contre les chiffres, une seule nouvelle tentative, puis gabarit ; cache par empreinte, plafond d'appels, journal des coûts.
- **Écarté** : laisser le modèle interroger la base ou calculer.
- **Raison** : aucune donnée inventée, comportement identique sans clé.

## D8. File locale en `localStorage`, saisie du code
- **Retenu** : `localStorage` (simple, suffisant pour des centaines de scans).
- **Écarté** : IndexedDB (plus robuste, plus long).
- **Limites** : ~5 Mo, synchrone, inaccessible au Service Worker.

## D9. Écarts au modèle de données
- Pas de table `itineraires` : `fenetres` porte élève, point, ordre, jours.
- Remplacer un itinéraire supprime les anciennes fenêtres (et leurs anomalies d'absence, par cascade) ; en production on désactiverait plutôt.
- Messages aux parents : prénom seul, ni heure ni lieu ; plafond par élève, parent et jour ; destinataire = identifiant du parent (pas de téléphone dans le modèle).