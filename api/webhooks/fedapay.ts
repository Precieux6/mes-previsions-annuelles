import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import { getPool } from '../_lib/db.js';
import { confirmerPaiement } from '../_lib/paiement.js';

// Le corps doit rester brut pour pouvoir vérifier la signature.
export const config = { api: { bodyParser: false } };

// Tolérance sur l'horodatage, pour limiter les rejeux d'un appel intercepté.
const TOLERANCE_SECONDES = 300;

async function lireCorpsBrut(req: VercelRequest): Promise<string> {
  const morceaux: Buffer[] = [];
  for await (const morceau of req) {
    morceaux.push(Buffer.isBuffer(morceau) ? morceau : Buffer.from(morceau));
  }
  return Buffer.concat(morceaux).toString('utf8');
}

/**
 * Vérifie la signature HMAC-SHA256 de l'appel.
 * Entête attendu : « t=<horodatage>,v1=<signature> », calculée sur « <horodatage>.<corps> ».
 * Si la documentation FedaPay indique un autre format, seule cette fonction doit être adaptée.
 */
function signatureValide(entete: string, corps: string, secret: string): boolean {
  const morceaux = Object.fromEntries(
    entete.split(',').map((p) => {
      const i = p.indexOf('=');
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    })
  );
  const t = morceaux.t;
  const v1 = morceaux.v1;
  if (!t || !v1) return false;

  const horodatage = Number(t);
  if (!Number.isFinite(horodatage) || Math.abs(Date.now() / 1000 - horodatage) > TOLERANCE_SECONDES) {
    return false;
  }

  const attendue = crypto.createHmac('sha256', secret).update(`${t}.${corps}`).digest('hex');
  const a = Buffer.from(attendue);
  const b = Buffer.from(v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Méthode non autorisée' });
  }

  const secret = process.env.FEDAPAY_WEBHOOK_SECRET;
  if (!secret) {
    console.error('FEDAPAY_WEBHOOK_SECRET non configurée : webhook refusé.');
    return res.status(500).json({ error: 'Configuration incomplète.' });
  }

  try {
    const corps = await lireCorpsBrut(req);

    const entete = req.headers['x-fedapay-signature'];
    if (typeof entete !== 'string' || !signatureValide(entete, corps, secret)) {
      return res.status(401).json({ error: 'Signature invalide.' });
    }

    let evenement: Record<string, any>;
    try {
      evenement = JSON.parse(corps);
    } catch {
      return res.status(400).json({ error: 'Corps JSON invalide.' });
    }

    const entite = evenement.entity ?? evenement.data?.entity;
    const transactionId = entite?.id !== undefined ? String(entite.id) : null;
    if (!transactionId) {
      return res.status(400).json({ error: 'Événement sans transaction.' });
    }

    // La relecture auprès de FedaPay reste en place : la signature ne remplace pas la vérification du statut.
    const etat = await confirmerPaiement(transactionId);

    const eventId = evenement.id !== undefined ? String(evenement.id) : `${evenement.name ?? 'event'}:${transactionId}`;
    await getPool().query(
      `INSERT INTO webhook_events (provider, event_id, payload) VALUES ('fedapay', $1, $2)
       ON CONFLICT (event_id) DO NOTHING`,
      [eventId, JSON.stringify(evenement)]
    );

    return res.status(200).json({ received: true, etat });
  } catch (err: unknown) {
    console.error('Webhook FedaPay en échec :', err);
    return res.status(500).json({ error: 'Traitement impossible, nouvelle tentative attendue.' });
  }
}
