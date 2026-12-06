import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { getPool } from './_lib/db.js';
import { validateOrderInput } from './_lib/validation.js';
import { generateAccessToken } from './_lib/tokens.js';
import { creerTransaction } from './_lib/providers/fedapay.js';
import { PAYMENT_CONFIG, publicBaseUrl } from './_lib/config/payments.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Méthode non autorisée. Utilisez POST.' });
  }

  try {
    const v = validateOrderInput(req.body);
    if (!v.valid) {
      return res.status(400).json({ error: v.error });
    }
    const { fullName, birthdate, contact, signId, phone, email, paymentPhone } = v.data;

    const reference = `AST2027-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { rawToken, tokenHash } = generateAccessToken();
    const pool = getPool();

    let orderId: number;
    try {
      const o = await pool.query(
        `INSERT INTO orders (reference, token_hash, full_name, birthdate, contact, sign_id, status, annee)
         VALUES ($1, $2, $3, $4, $5, $6, 'created', 2027) RETURNING id`,
        [reference, tokenHash, fullName, birthdate ?? null, contact, signId]
      );
      orderId = o.rows[0].id;
    } catch (err: unknown) {
      console.error('Création de commande impossible :', err);
      return res.status(500).json({
        error: 'Impossible d’enregistrer la commande pour le moment. Veuillez réessayer dans un instant.',
      });
    }

    let paiement;
    try {
      paiement = await creerTransaction(
        { reference, nomClient: fullName, contact, phone, email, paymentPhone },
        `${publicBaseUrl()}/api/return?ref=${reference}`
      );
    } catch (err: unknown) {
      // Le détail du prestataire reste dans les journaux, jamais dans la réponse publique.
      console.error('Passerelle FedaPay indisponible :', err);
      await pool
        .query(`UPDATE orders SET status = 'failed' WHERE id = $1`, [orderId])
        .catch((e) => console.error('Passage de la commande en échec impossible :', e));
      return res.status(502).json({
        error:
          'Le service de paiement est temporairement indisponible. Veuillez réessayer dans un instant.',
      });
    }

    try {
      await pool.query(
        `INSERT INTO payments (order_id, provider, transaction_id, amount, currency, status)
         VALUES ($1, 'fedapay', $2, $3, $4, 'pending')`,
        [orderId, paiement.transactionId, PAYMENT_CONFIG.prix, PAYMENT_CONFIG.devise]
      );
    } catch (err: unknown) {
      // La transaction existe chez FedaPay mais n'est pas tracée : la commande est marquée en échec
      // pour éviter une facturation sans suivi. À rapprocher manuellement si un paiement arrive.
      console.error('Enregistrement du paiement impossible, transaction', paiement.transactionId, err);
      await pool
        .query(`UPDATE orders SET status = 'failed' WHERE id = $1`, [orderId])
        .catch((e) => console.error('Passage de la commande en échec impossible :', e));
      return res.status(500).json({
        error: 'Impossible de finaliser la commande pour le moment. Veuillez réessayer dans un instant.',
      });
    }

    return res.status(200).json({
      reference,
      accessToken: rawToken,
      paymentUrl: paiement.paymentUrl,
    });
  } catch (globalErr: unknown) {
    console.error('Erreur globale orders handler :', globalErr);
    return res.status(500).json({
      error: 'Une erreur inattendue est survenue lors de la création de la commande.',
    });
  }
}
