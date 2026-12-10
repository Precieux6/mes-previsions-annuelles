// Traitement d'un lot unique de commandes payées (utilisé par GitHub Actions).
// Ne démarre pas le serveur HTTP : le processus se termine dès que le lot est traité.
process.env.WORKER_MODE = 'once';

import { getPool } from '../api/_lib/db.js';

async function main(): Promise<void> {
  const { traiterLot } = await import('./index.js');
  try {
    const resultat = await traiterLot();
    console.log('Lot terminé :', JSON.stringify(resultat));
  } finally {
    await getPool().end().catch(() => {});
  }
}

main().catch((err) => {
  console.error('Traitement du lot impossible :', err);
  process.exit(1);
});
