# Journal d'usage de l'IA pendant la conception

## Outils utilisés
| Outil  | Usage                                                                                                             |
|--------|-------------------------------------------------------------------------------------------------------------------|
| Claude | une Analyse du sujet aprofondi, un plan de travail, conseille pour le choix des stacks approprieés pour ce projet |
| ChatGpt  | generation du squelete du projet                                                                                  |
## Ce que j'ai confié à l'IA
| Date  | Tâche                                                                                  | Résultat                                                                        | Ce que j'ai vérifié                                                                        |
|-------|----------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|
| 24/11 | Analyse du courriel et du sujet B                                                      | Liste des exigences, des pièges et des points éliminatoires                     | Relu le sujet moi-même, comparé avec la grille et l'analyse de claude                      |
| 24/11 | Proposition de stack et de plan de travail                                             | Node, PostgreSQL, React , python, vue ou html                                   | mais moi j'ai choisie Node.js (Express, TypeScript), PostgreSQL, React en PWA, Docker Compose pour la base |
| 25/11 | Squelette : .gitignore, .env.example, docker-compose, CI, API minimale et bien d'autre | Fichiers complet pret a etre developper                                         | Lancé typecheck, tests, base Docker, CI verte                                              |



## Refus et corrections
### Cas 1
- Ce que l'outil a proposé : la livraison duprojet au complet
- Pourquoi je l'ai refusé ou corrigé : ca serai la chute de mes competances, l'incapacité de comprendre le projet, de la modifié a ma guise et fin  non respect au regle du récrutement
- Ce que j'ai fait à la place : donner les taches a l'AI telque, la proposition des stack et le squelete du projet pour lancer rapidement le projet a cause du temp limiter

### Cas — donnée de test invalide produite par l'IA
- Ce que l'outil a produit : un test de création d'utilisateur dont le mot de passe
  (« Nouveau#Agent2026 ») contenait l'identifiant (« agent2 »).
- Ce qui n'allait pas : le serveur répondait 400, car la règle interdit un mot de passe
  contenant l'identifiant. Preuve : sortie de npm test, test roles « crée un utilisateur ».
- Ce que j'ai fait : corrigé la donnée de test, laissé la règle de sécurité intacte
  (commit : <hash>).
- Ce que j'en retiens : un test rouge peut venir du test et non du code, il faut lire
  le corps de la réponse avant de modifier quoi que ce soit.


## Capsule vidéo : outils utilisés
- j'utiliserai capcut pour pour la video 


# Journal d'usage de l'IA pendant le developpement

## Outils
- **Claude (chat)** : conception de l'architecture, génération du code, des tests et de la CI, diagnostic des erreurs.
- **[Outil de la capsule : CapCut / HeyGen / ElevenLabs, à nommer]** : voix off, sous-titres, montage de la capsule.
- Groq (`openai/gpt-oss-20b`) : modèle appelé *par le produit* pour la synthèse, pas un outil de travail.

## Ce que j'ai confié à l'IA
Squelette des modules, migrations, requêtes SQL (absence, idempotence), tests, workflow CI. Ce que j'ai fait moi-même : choix des décisions, lancement et lecture de tous les tests, répétition des scénarios, relecture du code [à confirmer].

## Refus et corrections (cas réels)
1. **Ligne de débogage au mauvais endroit** : `console.log(ok.body)` collé au niveau du fichier faisait planter `roles.test.ts` (`ReferenceError`, 0 test). Je l'ai supprimée ; elle ne se place qu'à l'intérieur du test.
2. **Donnée de test invalide** : le mot de passe contenait l'identifiant, le serveur le refusait à raison. J'ai corrigé la donnée, pas la règle.
3. **Tests en parallèle** : les fichiers partageaient la même base et s'effaçaient mutuellement ; j'ai forcé l'exécution séquentielle.
4. **Accolade perdue** : l'instruction de « remplacer la fin » de `synchroniser` a supprimé le `}` de la fonction ; j'ai remplacé le fichier complet.
5. **`seed.ts` collé en double** : 14 erreurs de doublons ; j'ai vidé le fichier avant de recoller.
6. **Nom de fichier** : `badges.route.ts` au lieu de `badges.routes.ts` ; j'ai renommé.
7. **Diagnostic CI faux, puis corrigé** : l'IA a d'abord attribué l'échec de `npm ci` à la version de Node, puis à un lockfile généré sous Windows (`@emnapi` manquant sous Linux). [Décrire la correction retenue.]
8. **Test qui appelait le vrai service** : un test « sans clé » avait utilisé ma clé réelle (ancien nom de variable). J'ai isolé les tests de mon `.env`.
9. **Modèle par défaut** : `claude-haiku-4-5` envoyé à Groq a produit des erreurs journalisées ; j'ai lu le journal des appels, constaté que `SYNTHESE_MODELE` n'était pas lu, puis corrigé le `.env`.
10. **Réponse du modèle** : j'ai gardé la vérification stricte des nombres plutôt que de faire confiance à la sortie.

## Production vidéo
capcut

## Sécurité de la clé
Une clé API a été exposée pendant les essais ; elle a été révoquée après la démonstration [à confirmer].