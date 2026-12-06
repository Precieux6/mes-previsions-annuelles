# Déploiement — Mes prévisions annuelles

Ordre impératif : base de données, stockage, worker, API et application, puis le lien depuis l'horoscope.

## 1. Supabase (base PostgreSQL)
1. Créer un projet. Noter la chaîne de connexion PostgreSQL.
2. Exécuter `db/schema.sql`, puis les migrations dans l'ordre : `002_paiement.sql`, `003_documents.sql`, `004_annee.sql`, `005_jobs_started_at.sql`.
3. Ne jamais exposer la clé de service côté navigateur.

## 2. Cloudflare R2 (stockage des documents)
1. Créer le bucket `mes-previsions-documents`, privé (pas d'accès public).
2. Créer un jeton d'API R2 avec lecture et écriture sur ce bucket.
3. Noter l'adresse S3 du compte (`https://<id-compte>.r2.cloudflarestorage.com`).

## 3. Worker intégré via GitHub Actions (gratuit, sans Railway/GCP/Oracle)
Le projet embarque son propre worker dans `.github/workflows/worker.yml` + `worker/run-once.ts`. Il fonctionne directement depuis votre dépôt GitHub (100 % gratuit, sans carte bancaire).

1. S'assurer que le dossier `.github/workflows/worker.yml` se trouve bien à la racine du dépôt GitHub (ou dans le sous-dossier `mes-previsions-annuelles-main/` si c'est le cas).
2. Dans votre dépôt GitHub → **Settings → Secrets and variables → Actions → New repository secret**, ajouter les 7 secrets suivants :
   - `DATABASE_URL`
   - `PUBLIC_BASE_URL`
   - `R2_ENDPOINT`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET`
   - `RECEIPT_SECRET` (chaîne aléatoire longue, ne jamais changer ensuite)
3. Pour que la génération démarre **dès la seconde suivant le paiement** (sans attendre le cron de secours toutes les 10 minutes), créer un jeton GitHub (*Fine-grained personal access token*) limité à ce dépôt avec la permission **Actions : Read and write**, puis ajouter sur **Vercel** :
   - `GITHUB_REPO` = `votre-utilisateur/votre-depot`
   - `GITHUB_WORKFLOW_TOKEN` = ce jeton GitHub
   - `GITHUB_WORKFLOW_REF` = `main` (nom de votre branche principale)
4. Tester le worker manuellement depuis l'onglet **Actions → Worker — Génération PDF & Audios → Run workflow** sur GitHub.

*(Alternative optionnelle : un déploiement Docker HTTP sur Hugging Face Spaces reste possible via `.dockerfile` + `WORKER_URL`/`WORKER_TOKEN`.)*

## 4. Vercel (application et API)
1. Importer le dépôt. Framework : Vite.
2. Renseigner les variables de l'API (section 6).
3. Déployer. Tester `GET /api/status` sans jeton : doit répondre 401.

## 5. FedaPay
1. Compte marchand. Commencer par le bac à sable (`FEDAPAY_ENV=sandbox`).
2. Renseigner l'URL du webhook : `https://<domaine>/api/webhooks/fedapay`.
3. Tester un paiement de bout en bout, puis passer en production (`FEDAPAY_ENV=live`).

## 6. Variables d'environnement

| Variable | Où | Rôle |
|---|---|---|
| `DATABASE_URL` | Vercel, GitHub Secrets | Connexion PostgreSQL (Supabase) |
| `FEDAPAY_SECRET_KEY` | Vercel | Clé secrète FedaPay |
| `FEDAPAY_ENV` | Vercel | `sandbox` ou `live` |
| `PUBLIC_BASE_URL` | Vercel, GitHub Secrets | Adresse publique du site |
| `R2_ENDPOINT` | Vercel, GitHub Secrets | Adresse S3 du compte R2 |
| `R2_ACCESS_KEY_ID` | Vercel, GitHub Secrets | Identifiant du jeton R2 |
| `R2_SECRET_ACCESS_KEY` | Vercel, GitHub Secrets | Clé secrète du jeton R2 |
| `R2_BUCKET` | Vercel, GitHub Secrets | Nom du bucket |
| `RECEIPT_SECRET` | GitHub Secrets | Clé des codes de vérification (ne jamais changer ensuite) |
| `GITHUB_REPO` | Vercel | Dépôt GitHub (`utilisateur/depot`) pour déclencher le worker au paiement |
| `GITHUB_WORKFLOW_TOKEN` | Vercel | Jeton GitHub (*Actions: Read and write*) pour lancer `worker.yml` |
| `GITHUB_WORKFLOW_REF` | Vercel (optionnel) | Branche GitHub (défaut : `main`) |
| `WORKER_URL` | Vercel (optionnel) | URL d'un worker HTTP alternatif (HF Spaces / Docker) |
| `WORKER_TOKEN` | Optionnel (Docker) | Jeton secret protégeant `POST /traiter` (`X-Worker-Token`) |

Ne jamais écrire ces valeurs dans le dépôt. Utiliser `.env.example` comme modèle, sans les valeurs réelles.

## 7. Lien depuis l'horoscope
Dans l'application horoscope, ajouter un onglet qui ouvre la plateforme dans un nouvel onglet :

```tsx
<a href="https://mes-previsions-annuelles.vercel.app" target="_blank" rel="noopener noreferrer"
   className="bg-purple-800 text-white px-4 py-2 rounded-xl text-sm font-bold">
  Mes prévisions annuelles 2027
</a>
```

Remplacer l'adresse par le domaine définitif.

## 8. Contrôles avant ouverture au public
- `npm run build` réussit.
- Une commande de test en mode date et une autre en mode nom produisent un PDF de 40 pages, sans débordement.
- Le reçu se télécharge et son code se vérifie.
- Un audio se lit correctement.
- Le paiement sandbox passe de bout en bout.
