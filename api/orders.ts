import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { getPool } from './_lib/db.js';
import { validateOrderInput } from './_lib/validation.js';
import { generateAccessToken } from './_lib/tokens.js';
import { creerTransaction } from './_lib/providers/fedapay.js';
import { PAYMENT_CONFIG, publicBaseUrl } from './_lib/config/payments.js';
import { requeteAutorisee } from './_lib/rateLimit.js';

// 5 commandes maximum par adresse IP et par heure.
const MAX_COMMANDES = 5;
const FENETRE_SECONDES = 3600;

function adresseClient(req: VercelRequest): string {
  const entete = req.headers['x-forwarded-for'];
  const brute = Array.isArray(entete) ? entete[0] : entete;
  return (brute ?? req.socket.remoteAddress ?? 'inconnue').split(',')[0].trim();
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Méthode non autorisée. Utilisez POST.' });
  }

  const pool = getPool();

  try {
    // L'IP est stockée sous forme d'empreinte, jamais en clair.
    const empreinte = crypto.createHash('sha256').update(adresseClient(req)).digest('hex');
    const autorisee = await requeteAutorisee(pool, `commande:${empreinte}`, MAX_COMMANDES, FENETRE_SECONDES);
    if (!autorisee) {
      return res.status(429).json({ error: 'Trop de demandes. Veuillez réessayer dans une heure.' });
    }

    const v = validateOrderInput(req.body);
    if (!v.valid) {
      return res.status(400).json({ error: v.error });
    }
    const { fullName, birthdate, contact, signId, phone, email, paymentPhone } = v.data;

    const reference = `AST2027-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const { rawToken, tokenHash } = generateAccessToken();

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
      return res.status(500).json({ error: 'Le service est momentanément indisponible. Veuillez réessayer.' });
    }

    let paiement;
    try {
      paiement = await creerTransaction(
        { reference, nomClient: fullName, contact, phone, email, paymentPhone },
        `${publicBaseUrl()}/api/return?ref=${reference}`
      );
    } catch (err: unknown) {
      console.error('Passerelle FedaPay indisponible :', err);
      await pool.query(`UPDATE orders SET status = 'failed' WHERE id = $1`, [orderId]).catch(() => {});
      return res.status(502).json({
        error: 'La passerelle de paiement est temporairement indisponible. Veuillez réessayer dans un instant.',
      });
    }

    await pool.query(
      `INSERT INTO payments (order_id, provider, transaction_id, amount, currency, status)
       VALUES ($1, 'fedapay', $2, $3, $4, 'pending')`,
      [orderId, paiement.transactionId, PAYMENT_CONFIG.prix, PAYMENT_CONFIG.devise]
    );

    return res.status(200).json({
      reference,
      accessToken: rawToken,
      paymentUrl: paiement.paymentUrl,
    });
  } catch (err: unknown) {
    console.error('Erreur globale orders :', err);
    return res.status(500).json({ error: 'Une erreur inattendue est survenue. Veuillez réessayer.' });
  }
}
