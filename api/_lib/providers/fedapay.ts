import axios from 'axios';
import { PAYMENT_CONFIG, fedapaySecret, fedapayBaseUrl } from '../config/payments.js';

const http = () =>
  axios.create({
    baseURL: fedapayBaseUrl(),
    headers: {
      Authorization: `Bearer ${fedapaySecret()}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    timeout: 15000,
  });

/** Enveloppe de réponse FedaPay : selon la version de l'API, la transaction est imbriquée. */
function unwrap(data: any): any {
  if (!data || typeof data !== 'object') return {};
  return (
    data['v1/transaction'] ??
    data.v1_transaction ??
    data.v1?.transaction ??
    data.v1 ??
    data.transaction ??
    data.data ??
    data
  );
}

function extractPaymentUrl(jetonData: any): string | undefined {
  if (!jetonData || typeof jetonData !== 'object') return undefined;
  const nested =
    jetonData['v1/token'] ??
    jetonData.v1_token ??
    jetonData.token_data ??
    jetonData.data ??
    jetonData;
  return nested?.url ?? nested?.payment_url ?? jetonData?.url ?? jetonData?.payment_url;
}

/**
 * Numéro béninois au format attendu par FedaPay : sans indicatif 229 ni zéro initial.
 * Exemple : +229 01 42 52 42 83 → 14252483 (8 chiffres, format local à 8 chiffres).
 * Renvoie undefined si le numéro n'est pas exploitable.
 */
export function normaliserTelephoneBenin(brut: string): string | undefined {
  let chiffres = brut.replace(/\D/g, '');
  if (chiffres.startsWith('00229')) chiffres = chiffres.slice(5);
  else if (chiffres.startsWith('229') && chiffres.length > 8) chiffres = chiffres.slice(3);
  // Ancien plan à 8 chiffres précédé d'un 0 : on garde les 8 derniers chiffres.
  if (chiffres.length === 9 && chiffres.startsWith('0')) chiffres = chiffres.slice(1);
  if (chiffres.length > 8) chiffres = chiffres.slice(-8);
  return chiffres.length >= 8 ? chiffres : undefined;
}

export interface TransactionParams {
  reference: string;
  nomClient: string;
  contact: string;
  phone?: string;
  email?: string;
  paymentPhone?: string;
}

export async function creerTransaction(p: TransactionParams, callbackUrl: string) {
  const parts = p.nomClient.trim().split(/\s+/);
  const prenom = parts[0] || 'Client';
  const nom = parts.slice(1).join(' ') || prenom;

  const telephone = normaliserTelephoneBenin(p.paymentPhone || p.phone || '');
  if (!telephone) {
    throw new Error('Numéro de paiement non exploitable pour FedaPay.');
  }

  const email = p.email?.trim();
  if (!email || !email.includes('@')) {
    throw new Error('Adresse e-mail client absente : la transaction ne peut pas être créée.');
  }

  const payload = {
    description: `${PAYMENT_CONFIG.produit} (${p.reference})`,
    amount: Math.round(Number(PAYMENT_CONFIG.prix)),
    currency: { iso: PAYMENT_CONFIG.devise },
    callback_url: callbackUrl,
    custom_metadata: { reference: p.reference },
    customer: {
      firstname: prenom,
      lastname: nom,
      email,
      phone_number: { number: telephone, country: PAYMENT_CONFIG.pays },
    },
  };

  const { data } = await http().post('/transactions', payload);
  const transaction = unwrap(data);
  const rawId = transaction?.id;

  if (rawId === undefined || rawId === null || String(rawId).trim() === '') {
    throw new Error(`ID de transaction FedaPay manquant : ${JSON.stringify(data)}`);
  }

  const id = String(rawId);
  const { data: jeton } = await http().post(`/transactions/${id}/token`, {});
  const paymentUrl = extractPaymentUrl(jeton);

  if (!paymentUrl) {
    throw new Error(`FedaPay n'a pas renvoyé d'URL de paiement : ${JSON.stringify(jeton)}`);
  }

  return { transactionId: id, paymentUrl: String(paymentUrl) };
}

export async function verifierTransaction(id: string) {
  if (!id || id === 'undefined' || id === 'null') {
    throw new Error(`Identifiant de transaction invalide : ${id}`);
  }

  const { data } = await http().get(`/transactions/${id}`);
  const t = unwrap(data);

  if (!t?.id) {
    throw new Error(`Transaction FedaPay introuvable : ${JSON.stringify(data)}`);
  }

  const montant = Number(t.amount);
  if (!Number.isFinite(montant)) {
    throw new Error(`Montant FedaPay illisible pour la transaction ${id}.`);
  }

  return {
    id: String(t.id),
    status: String(t.status ?? ''),
    amount: montant,
    currency: String(t.currency?.iso ?? ''),
    reference: t.custom_metadata?.reference as string | undefined,
    raw: data,
  };
}
