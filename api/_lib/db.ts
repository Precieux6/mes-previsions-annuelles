import { Pool } from 'pg';

let pool: Pool | null = null;

function configurationSsl(): { ca?: string; rejectUnauthorized: boolean } {
  const ca = process.env.DATABASE_CA_CERT?.trim();
  if (ca) {
    // Certificat racine Supabase fourni : la connexion est chiffrée et le serveur vérifié.
    return { ca: ca.replace(/\\n/g, '\n'), rejectUnauthorized: true };
  }
  // Pas de certificat fourni : la connexion reste chiffrée, mais la chaîne n'est pas vérifiée.
  return { rejectUnauthorized: false };
}

export function getPool(): Pool {
  if (!pool) {
    const brut = process.env.DATABASE_URL;
    if (!brut) throw new Error('DATABASE_URL non configurée.');
    // Retirer sslmode : sinon il écrase la configuration ssl ci-dessus.
    const url = new URL(brut);
    url.searchParams.delete('sslmode');
    pool = new Pool({ connectionString: url.toString(), ssl: configurationSsl() });
  }
  return pool;
}
