// Validation des entrées de commande. Le signe astrologique est dérivé de la date côté serveur :
// le client ne fait pas autorité sur ce point.
export const SIGNES = ['belier', 'taureau', 'gemeaux', 'cancer', 'lion', 'vierge',
  'balance', 'scorpion', 'sagittaire', 'capricorne', 'verseau', 'poissons'] as const;
export const SANS_SIGNE = 'nom_seul';

export interface OrderInput {
  fullName: string;
  birthdate?: string;
  signId: string;
  phone: string;
  email: string;
  paymentPhone: string;
  contact: string;
}

type Resultat = { valid: true; data: OrderInput } | { valid: false; error: string };

const MAX_NOM = 120;
const MAX_CONTACT = 120;

function dateValide(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

/** Signe solaire tropical correspondant à une date (même découpage que l'interface). */
export function signePourDate(iso: string): string {
  const mois = Number(iso.slice(5, 7));
  const jour = Number(iso.slice(8, 10));
  if ((mois === 3 && jour >= 21) || (mois === 4 && jour <= 19)) return 'belier';
  if ((mois === 4 && jour >= 20) || (mois === 5 && jour <= 20)) return 'taureau';
  if ((mois === 5 && jour >= 21) || (mois === 6 && jour <= 20)) return 'gemeaux';
  if ((mois === 6 && jour >= 21) || (mois === 7 && jour <= 22)) return 'cancer';
  if ((mois === 7 && jour >= 23) || (mois === 8 && jour <= 22)) return 'lion';
  if ((mois === 8 && jour >= 23) || (mois === 9 && jour <= 22)) return 'vierge';
  if ((mois === 9 && jour >= 23) || (mois === 10 && jour <= 22)) return 'balance';
  if ((mois === 10 && jour >= 23) || (mois === 11 && jour <= 21)) return 'scorpion';
  if ((mois === 11 && jour >= 22) || (mois === 12 && jour <= 21)) return 'sagittaire';
  if ((mois === 12 && jour >= 22) || (mois === 1 && jour <= 19)) return 'capricorne';
  if ((mois === 1 && jour >= 20) || (mois === 2 && jour <= 18)) return 'verseau';
  return 'poissons';
}

export function validateOrderInput(body: unknown): Resultat {
  if (!body || typeof body !== 'object') return { valid: false, error: 'Requête invalide.' };
  const b = body as Record<string, unknown>;

  const fullName = typeof b.fullName === 'string' ? b.fullName.trim().replace(/\s+/g, ' ') : '';
  if (fullName.length < 2 || fullName.length > MAX_NOM) {
    return { valid: false, error: `Nom complet requis (2 à ${MAX_NOM} caractères).` };
  }
  if (!/^[\p{L}' .-]+$/u.test(fullName)) {
    return { valid: false, error: 'Le nom ne peut contenir que des lettres, espaces, apostrophes et tirets.' };
  }

  const phone = typeof b.phone === 'string' ? b.phone.trim() : '';
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  const paymentPhone = typeof b.paymentPhone === 'string' ? b.paymentPhone.trim() : '';

  if (!phone || phone.replace(/\D/g, '').length < 8) {
    return { valid: false, error: 'Un numéro de téléphone valide est requis.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { valid: false, error: 'Une adresse e-mail valide est requise.' };
  }

  const contact = `${phone} · ${email}`.slice(0, MAX_CONTACT);

  // Date de naissance facultative. Le signe n'est jamais accepté depuis le client.
  let birthdate: string | undefined;
  let signId = SANS_SIGNE;
  if (b.birthdate !== undefined && b.birthdate !== null && b.birthdate !== '') {
    if (typeof b.birthdate !== 'string' || !dateValide(b.birthdate)) {
      return { valid: false, error: 'Date de naissance invalide.' };
    }
    const annee = Number(b.birthdate.slice(0, 4));
    const aujourdhui = new Date().toISOString().slice(0, 10);
    if (annee < 1900 || b.birthdate > aujourdhui) {
      return { valid: false, error: 'Date de naissance hors plage (après 1900, pas dans le futur).' };
    }
    birthdate = b.birthdate;
    signId = signePourDate(birthdate);
  }

  return {
    valid: true,
    data: {
      fullName,
      birthdate,
      signId,
      phone,
      email,
      paymentPhone: paymentPhone || phone,
      contact,
    },
  };
}
