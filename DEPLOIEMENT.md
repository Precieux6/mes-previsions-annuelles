# Déploiement — Mes prévisions annuelles

Ordre impératif : base de données, stockage, worker, application et API, puis le lien depuis l'horoscope.

## 1. Supabase (base PostgreSQL)
1. Créer un projet. Noter la chaîne de connexion PostgreSQL.
2. Exécuter `db/schema.sql`, puis les migrations dans l'ordre : `002_paiement.sql`, `003_documents.sql`, `004_annee.sql`, `005_jobs_started_at.sql`.
3. Ne jamais exposer la clé de service côté navigateur.

## 2. Cloudflare R2 (stockage des documents)
1. Créer le bucket `mes-previsions-documents`, privé (pas d'accès public).
2. Créer un jeton d'API R2 avec lecture et écriture sur ce bucket.
3. Noter l'adresse S3 du compte (`https://<id-compte>.r2.cloudflarestorage.com`).

## 3. Worker de génération (GitHub Actions, principal)
Le worker tourne sur GitHub Actions avec `.github/workflows/worker.yml`. C'est gratuit et sans carte bancaire. Il est déclenché à chaque paiement et, en secours, toutes les 10 minutes. Il exécute `npm run worker:once`. Le workflow détecte la racine du projet, y compris dans un sous-dossier. Le dossier `.github/` doit donc être présent à la racine du dépôt.

1. Dans le dépôt GitHub : **Settings → Secrets and variables → Actions → New repository secret**. Ajouter les 7 secrets suivants :
   - `DATABASE_URL`
   - `PUBLIC_BASE_URL`
   - `R2_ENDPOINT`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET`
   - `RECEIPT_SECRET` (chaîne aléatoire longue, à ne jamais changer ensuite)
2. Pour que la génération démarre dès le paiement, créer un jeton GitHub (*fine-grained personal access token*) limité à ce dépôt, avec la permission **Actions : Read and write**. Puis l'ajouter sur **Vercel** :
   - `GITHUB_REPO` = `votre-utilisateur/votre-depot`
   - `GITHUB_WORKFLOW_TOKEN` = ce jeton
   - `GITHUB_WORKFLOW_REF` = `main` (nom de la branche principale)
   - `GITHUB_WORKFLOW_FILE` = `worker.yml` (optionnel, valeur par défaut)
3. Premier test : onglet **Actions → Worker — Génération PDF & Audios → Run workflow**.

## 3 bis. Worker HTTP (Hugging Face Spaces, optionnel)
Un worker HTTP peut compléter GitHub Actions. Le `Dockerfile` à la racine sert à cet usage. Les deux workers se partagent la file de jobs sans risque de doublon, grâce au verrou `FOR UPDATE SKIP LOCKED`.

1. Créer un Space de type **Docker**.
2. Dans le README du Space, ajouter en tête :
