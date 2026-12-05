// src/lib/spiritualProfile.ts
// Profil spirituel et numérologique : toutes les données viennent de contenu/2027. Aucune table en dur.
import periodesJson from '../../contenu/2027/geomancie_periodes.json';
import medjiJson from '../../contenu/2027/geomancie_medji.json';
import joursJson from '../../contenu/2027/jours_naissance.json';
import angesJson from '../../contenu/2027/anges_2027.json';

// ---------- Types exportés ----------

export interface SigneMedji {
  numero: string;
  nom: string;
  titre: string;
  prophetie: string;
  conseil_2027: string;
  signes_zodiacaux: Array<{ signe: string; moitie: string }>;
  faits: Record<string, string[]>;
}

export interface ProfilSpirituel {
  date_naissance: string;
  jour_semaine: string;
  archange: string;
  archange_attribut: string;
  archange_periode: { nom: string; debut: string; fin: string } | null;
  planete_regente: string;
  divinite_protectrice: string | null;
  couleurs_chance: string[];
  animal_porte_bonheur: string | null;
  mots_cles: string[];
  psaume: string | null;
  oracle: string | null;
  interdictions: string[];
  metiers_recommandes: string[];
  vigilances_sante: string | null;
  signe_medji: SigneMedji;
  chemin_de_vie: number;
}

export interface ProfilNumerologique2027 {
  mode: 'date' | 'nom';
  expression: number | null;
  ame: number | null;
  intime: number | null;
  anneePersonnelle: number;
  anneePersonnelleMaitre: number;
  anneeUniverselle: { maitre: number; reduit: number };
}

// ---------- Lecture tolérante des JSON ----------

type Brut = Record<string, unknown>;

const PERIODES = periodesJson as unknown as { signes_medji: Brut[] };
const MEDJI = medjiJson as unknown as { signes_medji: Brut[] };
const JOURS = (joursJson as unknown as { jours: Record<string, Brut> }).jours;
const ANGES = (angesJson as unknown as { anges: Array<{ nom: string; debut: string; fin: string }> }).anges;

const ORDRE_FAITS = [
  'caractere_et_qualites',
  'amour_et_union',
  'famille_et_descendance',
  'reussite_et_vie_sociale',
  'sante_et_longevite',
  'epreuves_et_evenements',
];

/** Texte d'un champ : chaîne directe, ou objet { valeur | texte | reference }. Renvoie null sinon. */
function chaine(v: unknown): string | null {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object') {
    const o = v as Brut;
    for (const cle of ['valeur', 'texte', 'reference']) {
      if (typeof o[cle] === 'string') return o[cle] as string;
    }
  }
  return null;
}

/** Liste de chaînes : tableau direct, ou objet { valeur: [...] }. */
function listeChaines(v: unknown): string[] {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string');
  if (v && typeof v === 'object') {
    const val = (v as Brut).valeur;
    if (Array.isArray(val)) return val.filter((x): x is string => typeof x === 'string');
    if (typeof val === 'string') return [val];
  }
  return [];
}

/** Gère les interdictions directes ({ valeur: [...] }) ou catégorisées (alimentaires, vestimentaires, etc.). */
function extraireInterdictions(v: unknown): string[] {
  const direct = listeChaines(v);
  if (direct.length > 0) return direct;
  if (!v || typeof v !== 'object') return [];
  const out: string[] = [];
  for (const [cle, sous] of Object.entries(v as Brut)) {
    if (cle !== 'source' && Array.isArray(sous)) {
      out.push(...sous.filter((x): x is string => typeof x === 'string'));
    }
  }
  return out;
}

// ---------- Mêdji & Anges ----------

/** Vrai si « MM-JJ » tombe dans [debut, fin], bornes incluses. Si debut > fin, l'intervalle traverse le 31 décembre. */
function dansIntervalle(cle: string, debut: string, fin: string): boolean {
  return debut <= fin ? cle >= debut && cle <= fin : cle >= debut || cle <= fin;
}

/** Numéro Mêdji (« 01 » à « 16 ») pour une date, d'après geomancie_periodes.json. */
export function getNumeroMedji(month: number, day: number): string {
  const cle = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  for (const entree of PERIODES.signes_medji) {
    const periodes = (entree.periodes as Array<{ debut: string; fin: string }>) ?? [];
    if (periodes.some((p) => dansIntervalle(cle, p.debut, p.fin))) {
      return String(entree.numero);
    }
  }
  throw new Error(`Aucun signe Mêdji pour le ${cle} (voir geomancie_periodes.json).`);
}

function getArchangePeriode(month: number, day: number): { nom: string; debut: string; fin: string } | null {
  const md = `${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  for (const a of ANGES) {
    const d = a.debut.slice(5);
    const f = a.fin.slice(5);
    if (dansIntervalle(md, d, f)) {
      return { nom: a.nom, debut: d, fin: f };
    }
  }
  return null;
}

export function getMedjiSign(month: number, day: number): SigneMedji {
  const numero = getNumeroMedji(month, day);
  const e = MEDJI.signes_medji.find((s) => String(s.numero) === numero);
  if (!e) throw new Error(`Texte absent dans geomancie_medji.json pour le Mêdji ${numero}.`);
  const faits = (e.faits ?? {}) as Record<string, string[]>;
  const prophetie = ORDRE_FAITS.flatMap((c) => listeChaines(faits[c])).join(' ');
  return {
    numero,
    nom: String(e.nom),
    titre: String(e.titre),
    prophetie: prophetie || listeChaines(faits.caractere_et_qualites).join(' '),
    conseil_2027: String(e.conseil_2027 ?? ''),
    signes_zodiacaux: (e.signes_zodiacaux as Array<{ signe: string; moitie: string }>) ?? [],
    faits,
  };
}

// ---------- Nombres & Numérologie 2027 ----------

export function reduireChiffres(n: number, garderMaitres: boolean = true): number {
  const maitres = [11, 22, 33];
  while (n > 9 && !(garderMaitres && maitres.includes(n))) {
    n = String(n).split('').reduce((acc, c) => acc + parseInt(c, 10), 0);
  }
  return n;
}

/** Chemin de vie : somme de tous les chiffres de la date, nombres maîtres conservés. */
export function getCheminDeVie(dateIso: string): number {
  const sum = dateIso.replace(/\D/g, '').split('').map(Number).reduce((a, b) => a + b, 0);
  return reduireChiffres(sum, true);
}

const VALEURS_PYTH: Record<string, number> = {
  a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8, i: 9,
  j: 1, k: 2, l: 3, m: 4, n: 5, o: 6, p: 7, q: 8, r: 9,
  s: 1, t: 2, u: 3, v: 4, w: 5, x: 6, y: 7, z: 8,
};
const VOYELLES = new Set(['a', 'e', 'i', 'o', 'u', 'y']);

function lettresNormalisees(nom: string): string {
  return nom
    .replace(/œ/g, 'oe')
    .replace(/Œ/g, 'OE')
    .replace(/æ/g, 'ae')
    .replace(/Æ/g, 'AE')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

/** Calcule les nombres pythagoriciens du nom et l'année personnelle / universelle 2027 (miroir de rapport_2027.py). */
export function calculerNumerologie2027(fullName: string, birthdate?: string | null): ProfilNumerologique2027 {
  const l = lettresNormalisees(fullName || '');
  let expression: number | null = null;
  let ame: number | null = null;
  let intime: number | null = null;

  if (l.length >= 2) {
    let sumExp = 0;
    let sumAme = 0;
    let sumInt = 0;
    for (const c of l) {
      const v = VALEURS_PYTH[c] ?? 0;
      sumExp += v;
      if (VOYELLES.has(c)) sumAme += v;
      else sumInt += v;
    }
    expression = reduireChiffres(sumExp, true);
    ame = sumAme > 0 ? reduireChiffres(sumAme, true) : null;
    intime = sumInt > 0 ? reduireChiffres(sumInt, true) : null;
  }

  const anneeUniverselle = { maitre: 11, reduit: 2 };
  if (birthdate && /^\d{4}-\d{2}-\d{2}$/.test(birthdate)) {
    const [, mois, jour] = birthdate.split('-');
    const total = `${jour}${mois}2027`.split('').reduce((acc, c) => acc + parseInt(c, 10), 0);
    const maitre = reduireChiffres(total, true);
    return {
      mode: 'date',
      expression,
      ame,
      intime,
      anneePersonnelle: reduireChiffres(maitre, false),
      anneePersonnelleMaitre: maitre,
      anneeUniverselle,
    };
  }

  return {
    mode: 'nom',
    expression,
    ame,
    intime,
    anneePersonnelle: anneeUniverselle.reduit,
    anneePersonnelleMaitre: anneeUniverselle.maitre,
    anneeUniverselle,
  };
}

// ---------- Profil spirituel complet ----------

const CLES_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

export function analyserProfilClient(dateIso: string): ProfilSpirituel | null {
  if (!dateIso || !/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) return null;

  const d = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;

  const cle = CLES_JOURS[d.getUTCDay()];
  const jour = JOURS[cle];
  if (!jour) throw new Error(`Données du jour absentes dans jours_naissance.json : ${cle}`);

  const archange = (jour.archange ?? {}) as Brut;
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();

  return {
    date_naissance: dateIso,
    jour_semaine: String(jour.jour),
    archange: String(archange.nom ?? ''),
    archange_attribut: String(archange.attribut ?? ''),
    archange_periode: getArchangePeriode(month, day),
    planete_regente: chaine(jour.planete) ?? '',
    divinite_protectrice: chaine(jour.divinite_protectrice),
    couleurs_chance: listeChaines(jour.couleurs),
    animal_porte_bonheur: chaine(jour.animal_porte_bonheur),
    mots_cles: listeChaines(jour.mots_cles),
    psaume: chaine(jour.psaume),
    oracle: chaine(jour.oracle),
    interdictions: extraireInterdictions(jour.interdictions),
    metiers_recommandes: [...listeChaines(jour.metiers_recommandes), ...listeChaines(jour.metiers_complement)],
    vigilances_sante: chaine(jour.precautions_sante) ?? chaine(jour.vigilances_sante),
    signe_medji: getMedjiSign(month, day),
    chemin_de_vie: getCheminDeVie(dateIso),
  };
}
