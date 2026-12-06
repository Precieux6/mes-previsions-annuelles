# Statut du projet — Mes prévisions annuelles (2027)

Mis à jour le 6 décembre 2026.

## Prestation livrée
- Document : PDF de 40 pages, soit 16 pages de présentation et de synthèse et 24 pages mensuelles. Référence unique : `NB_PAGES = 40` dans `packages/generator/pdf.ts`.
- Notes vocales : 14 pistes (12 mois, révélation annuelle, grandes tendances, profil sacré).
- Reçu PDF avec code de vérification.
- Le nom technique `pdf_36_pages` est un héritage. Il est conservé pour ne pas toucher le worker, l'API de téléchargement et les lignes déjà enregistrées. Il ne désigne plus le nombre de pages.

## Validé
- Banques mensuelles 2027 : 12 mois, au moins 30 fragments par domaine et par mois.
- Tendances annuelles communes : 75 phrases (5 thèmes × 15) et 10 conseils généraux, approuvés (`validations/relecture_annuel_2027.json`).
- Grandes tendances 2027 (lecture de M. Folly Valère Tossou) : validées et reprises dans `contenu/2027/commun.json`, source utilisée par le worker.
- Section des anges : 72 périodes, LEUVIAH conservé deux fois, noms à traits d'union conservés. La table est valable chaque année.
- Noms et périodes des 16 signes Mêdji alignés sur le manuscrit de référence (`geomancie_medji.json`, `geomancie_periodes.json`).
- Jours de naissance : référence « Tout savoir sur votre jour de naissance », corrections appliquées.
- Double influence (archange du jour et archange de la période de naissance) : règle confirmée.
- Année universelle 2027 : double lecture (11 maître, réduit à 2).
- Conseils mensuels : deux par domaine et par mois, en mode date comme en mode nom.

## Validations
- `relecture_2027.json` : approuvé le 17 novembre 2026 ; `relecture_annuel_2027.json` : approuvé le 18 novembre 2026. Approbateur : Précieux Trésor Tossou, chef de projet.
- Signature de M. Folly Valère Tossou : non requise. La base de données produit une analyse personnalisée ; la validation repose sur les champs `approuve` et `approuve_par`.
- Le worker refuse la production si une validation n'est pas approuvée.
- **À valider avant production** :
  - les deux phrases du bloc `annee_universelle` de `revelation.json` et les lectures de `annee_universelle.json` ;
  - les champs `conseil_2027` des 16 signes Mêdji, rédigés par le projet ;
  - les formulations de `geomancie_medji.json`, reprises du manuscrit.

## Décisions de contenu
- Contenus sensibles des signes Mêdji (perte d'enfants, veuvage, mort subite, inceste, etc.) : intégrés comme faits du manuscrit, reformulés.
- Décès, disparitions et séparations (`commun.json`) : formulations décidées par M. Tossou.
- Maladies : affections citées dans la source, avec renvoi à un avis professionnel.
- Divinités :
  - lundi (Sakpatè) : confirmée par la ressource des jours ;
  - mardi (Gou), jeudi (Hèviesso), vendredi (Nan) : non confirmées par la ressource, à compléter ;
  - mercredi, samedi, dimanche : aucune divinité dans la ressource (`null`) ;
  - Hoho (les Jumeaux) : non rattachée à un jour.
- Aucune citation d'une source protégée : les textes sont reformulés.
- Année personnelle, nombre maître 11 : double lecture retenue (`banks/2027/conventions/conventions.json`).

## Architecture de production
- Application et API : Vercel (`api/`). Le `.vercelignore` exclut `worker`, `packages/generator`, `scripts`, `banks/2027/mensuel` et `.github`.
- Worker principal : GitHub Actions (`.github/workflows/worker.yml`), déclenché à chaque paiement et, en secours, toutes les 10 minutes.
- Worker HTTP optionnel : Hugging Face Spaces (Docker), avec le `Dockerfile` à la racine.
- Base de données : Supabase (PostgreSQL). Stockage : Cloudflare R2 (bucket privé).

## Points ouverts
1. Nombre maître 11 pour l'année personnelle : la double lecture est tranchée dans `conventions.json`, mais `annee_universelle.json` indique encore « à trancher ». Ce fichier est à aligner. Le texte du nombre maître personnel reste à rédiger.
2. Divinités des mardi, jeudi et vendredi, et rattachement de Hoho.
3. Table cabalistique (`conventions.json`) : non utilisée par le code. À implémenter ou à retirer.
4. Affichage conditionnel de la divinité et du psaume dans `App.tsx` : à compléter.
5. Libellé « PDF 38 pages » dans `App.tsx` (étape 3) : à remplacer par « PDF 40 pages ».
6. `worker/run-once.ts` : à vérifier. S'il importe `traiterLot` depuis `worker/index.ts`, le workflow ne se termine pas (voir point bloquant 3).
7. Dates des rétrogradations de Mercure : fixées « à deux jours près » dans les documents. Vérifier les dates exactes avant impression.
8. Fichiers `sections.json` et `grandes-tendances.json` : conservés. Ils sont redondants avec `commun.json`, qui reste la référence du worker. Toute modification de contenu doit être répercutée dans `commun.json`.

## Bloquant avant production
1. Code non encore exécuté : lancer `npm run check`, qui enchaîne le typecheck, le contrôle des banques, le contrôle spirituel, les rapports en mode nom et en mode date, et le contrôle de variété. Puis `npm run build`.
2. PDF : vérifier qu'il compte exactement 40 pages sans débordement. Le contrôle est automatique dans `genererPdf`.
3. Worker GitHub Actions : vérifier `worker/run-once.ts` et lancer le workflow manuellement pour produire un premier jeu de documents, audios compris.
4. Services à configurer : Supabase (schéma puis migrations 002 à 005), bucket R2, secrets GitHub, variables Vercel, FedaPay (sandbox puis live).
5. Présentation : validation par M. Tossou en attente (`presentation`).
6. Test de sélection de la révélation, bloc `annee_universelle` compris.

## Journal de mise à jour (6 décembre 2026)
- Nombre de pages harmonisé à 40 dans STATUT, DEPLOIEMENT et `App.tsx`.
- `Dockerfile` unique à la racine : Piper v1.2.0 et voix v1.0.0, comme le workflow ; `NODE_ENV` défini après `npm ci` ; utilisateur non root ; port 7860. Le fichier `.dockerfile` est supprimé comme doublon.
- `sections.json` : correction de février (Abuhiah du 25 au 28) et précision des verbes d'entrée des planètes. Fichier conservé.
- `grandes-tendances.json` : dates de Mercure alignées sur les autres documents, marques de gras retirées. Fichier conservé.
- `package.json` : scripts `variete:check`, `rapport:test:date`, `check` ; `engines` Node ≥ 20.
- `.dockerignore` et `.vercelignore` : vérifiés, sans modification.
