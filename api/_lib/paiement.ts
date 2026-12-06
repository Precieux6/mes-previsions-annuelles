// Confirmation d'un paiement : statut, montant, devise et référence relus auprès de FedaPay. Idempotent.
import { getPool } from './db.js';
import { verifierTransaction } from './providers/fedapay.js';

export type EtatPaiement = 'paid' | 'pending' | 'failed';

/** Statuts FedaPay considérés comme définitivement échoués. */
const STATUTS_ECHEC = new Set(['declined', 'canceled', 'cancelled', 'failed', 'refunded']);

function declencherWorkers(): void {
  // Worker HTTP optionnel (Hugging Face Spaces / Docker).
  const workerUrl = process.env.WORKER_URL?.replace(/\/$/, '');
  const workerToken = process.env.WORKER_TOKEN;
  if (workerUrl && workerToken) {
    fetch(`${workerUrl}/traiter`, {
      method: 'POST',
      headers: { 'X-Worker-Token': workerToken },
      signal: AbortSignal.timeout(3000),
    }).catch((err) => console.error('Déclenchement du worker HTTP impossible :', err));
  }

  // Worker GitHub Actions (principal). Le cron de secours reprend si cet appel échoue.
  const ghRepo = process.env.GITHUB_REPO?.trim();
  const ghToken = process.env.GITHUB_WORKFLOW_TOKEN?.trim();
  const ghRef = process.env.GITHUB_WORKFLOW_REF?.trim() || 'main';
  const ghWorkflow = process.env.GITHUB_WORKFLOW_FILE?.trim() || 'worker.yml';
  if (ghRepo && ghToken) {
    fetch(`https://api.github.com/repos/${ghRepo}/actions/workflows/${ghWorkflow}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ghToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
        'User-Agent': 'mes-previsions-annuelles-vercel',
      },
      body: JSON.stringify({ ref: ghRef }),
      signal: AbortSignal.timeout(3000),
    }).catch((err) => console.error('Déclenchement du worker GitHub impossible :', err));
  }
}

export async function confirmerPaiement(transactionId: string): Promise<EtatPaiement> {
  const distant = await verifierTransaction(transactionId);
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const res = await client.query(
      `SELECT p.id, p.order_id, p.amount, p.status AS payment_status, o.reference
       FROM payments p JOIN orders o ON o.id = p.order_id
       WHERE p.transaction_id = $1 FOR UPDATE OF p, o`,
      [transactionId]
    );
    const local = res.rows[0];
    if (!local) throw new Error(`Paiement inconnu : ${transactionId}`);

    const montantOk = Number(local.amount) === distant.amount;
    const devOk = distant.currency === 'XOF';
    const refOk = distant.reference === local.reference;

    if (!montantOk || !devOk || !refOk) {
      // Transaction incohérente : elle n'est jamais validée, quel que soit le statut distant.
      await client.query(`UPDATE payments SET status = 'rejected', raw_payload = $2 WHERE id = $1`, [
        local.id,
        JSON.stringify(distant.raw),
      ]);
      await client.query('COMMIT');
      return 'failed';
    }

    if (distant.status !== 'approved') {
      const echec = STATUTS_ECHEC.has(distant.status);
      await client.query(`UPDATE payments SET status = $2, raw_payload = $3 WHERE id = $1`, [
        local.id,
        echec ? distant.status : 'pending',
        JSON.stringify(distant.raw),
      ]);
      // Une commande déjà payée ne repasse jamais en échec.
      if (echec && local.payment_status !== 'approved') {
        await client.query(`UPDATE orders SET status = 'failed' WHERE id = $1 AND status = 'created'`, [
          local.order_id,
        ]);
      }
      await client.query('COMMIT');
      return echec ? 'failed' : 'pending';
    }

    if (local.payment_status === 'approved') {
      await client.query('COMMIT');
      return 'paid';
    }

    await client.query(`UPDATE payments SET status = 'approved', raw_payload = $2 WHERE id = $1`, [
      local.id,
      JSON.stringify(distant.raw),
    ]);
    await client.query(`UPDATE orders SET status = 'paid' WHERE id = $1 AND status = 'created'`, [
      local.order_id,
    ]);
    await client.query(
      `INSERT INTO jobs (order_id, job_type, status) VALUES ($1, 'generate_order', 'pending')
       ON CONFLICT (order_id, job_type) DO NOTHING`,
      [local.order_id]
    );
    await client.query('COMMIT');

    // Déclenchement après COMMIT : le job existe déjà en base, un échec ici ne perd rien.
    declencherWorkers();
    return 'paid';
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
