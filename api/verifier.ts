import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getPool } from './_lib/db.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Méthode non autorisée. Utilisez GET.' });
  }

  const code = typeof req.query.code === 'string' ? req.query.code.trim().toUpperCase() : '';
  if (!/^REC-[0-9A-F]{12}$/.test(code)) {
    return res.status(400).json({ valid: false, error: 'Code de vérification invalide.' });
  }

  res.setHeader('Cache-Control', 'no-store');

  try {
    const r = await getPool().query(
      `SELECT r.receipt_number, r.buyer_initials, r.amount, r.created_at, o.reference, o.status
       FROM receipts r
       JOIN orders o ON o.id = r.order_id
       WHERE r.verify_code = $1`,
      [code]
    );
    const row = r.rows[0];
    if (!row) {
      return res.status(404).json({ valid: false, error: 'Aucun reçu correspondant à ce code.' });
    }
    return res.status(200).json({
      valid: true,
      receipt_number: row.receipt_number,
      buyer_initials: row.buyer_initials,
      amount: Number(row.amount),
      currency: 'XOF',
      reference: row.reference,
      status: row.status,
      created_at: row.created_at,
    });
  } catch (err) {
    console.error('Erreur vérification reçu :', err);
    return res.status(500).json({ valid: false, error: 'Erreur interne lors de la vérification.' });
  }
}
