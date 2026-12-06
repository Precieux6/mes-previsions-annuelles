// Webhook FedaPay : l'événement est journalisé avant traitement, puis le statut est relu auprès de FedaPay.
// Un événement déjà journalisé est ignoré, ce qui évite un double traitement sur rejeu.
// En cas d'échec de confirmation, l'événement est libéré pour qu'un rejeu soit traité.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPool } from '../_lib/db.js';
import { confirmerPaiement } from '../_lib/paiement.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const corps = (req.body ?? {}) as Record<string, any>;
  const entite = corps.entity ?? corps.data?.entity;
  const transactionId = entite?.id !== undefined && entite?.id !== null ? String(entite.id) : null;

  if (!transactionId) {
    // Événement sans transaction : inutilisable, inutile de le faire rejouer par FedaPay.
    console.warn('Webhook FedaPay sans identifiant de transaction ignoré.');
    return res.status(200).json({ received: true, ignored: true });
  }

  const eventId =
    corps.id !== undefined && corps.id !== null
      ? String(corps.id)
      : `${corps.name ?? 'event'}:${transactionId}`;

  const pool = getPool();

  try {
    // 1. Journalisation d'abord : la contrainte UNIQUE sur event_id empêche le double traitement.
    const journal = await pool.query(
      `INSERT INTO webhook_events (provider, event_id, payload)
       VALUES ('fedapay', $1, $2) ON CONFLICT (event_id) DO NOTHING RETURNING id`,
      [eventId, JSON.stringify(corps)]
    );
    if (journal.rowCount === 0) {
      return res.status(200).json({ received: true, duplicate: true });
    }

    // 2. Confirmation auprès de FedaPay (idempotente).
    try {
      const etat = await confirmerPaiement(transactionId);
      return res.status(200).json({ received: true, etat });
    } catch (err: unknown) {
      // Échec de confirmation : on libère l'événement pour qu'un rejeu soit traité.
      await pool
        .query(`DELETE FROM webhook_events WHERE event_id = $1`, [eventId])
        .catch((e) => console.error('Libération de l’événement impossible :', e));
      throw err;
    }
  } catch (err: unknown) {
    console.error('Webhook FedaPay en échec :', err);
    return res.status(500).json({ error: 'Traitement impossible, nouvelle tentative attendue.' });
  }
}
