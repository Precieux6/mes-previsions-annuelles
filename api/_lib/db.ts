import { Pool } from 'pg';

let pool: Pool | null = null;

/**
 * Supabase impose une connexion chiffrée. Le certificat est vérifié.
 * Si DATABASE_CA_CERT est défini (certificat racine Supabase, au format PEM,
 * avec les retours à la ligne écrits sous forme \n), il est utilisé comme autorité de confiance.
 */
function configurationSsl() {
  const ca = process.env.DATABASE_CA_CERT;
  return ca
    ? { ca: ca.replace(/\\n/g, '\n'), rejectUnauthorized: true }
    : { rejectUnauthorized: true };
}

export function getPool(): Pool {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL non configurée.');
    }
    pool = new Pool({
      connectionString,
      ssl: configurationSsl(),
    });
  }
  return pool;
}
