// Document éditorial de 29 pages. Le TypeScript produit des blocs de contenu ; le navigateur
// mesure ensuite la hauteur réelle (template.html, window.ajusterMiseEnPage) pour :
// - répartir les blocs sur les pages d'une section de façon équilibrée,
// - ajuster la taille du texte pour remplir les pages sans réduire la police en dessous du minimum,
// - empêcher qu'un titre reste seul en bas de page,
// - harmoniser la taille de texte entre les pages d'un même type (les 12 mois, etc.).
import puppeteer from 'puppeteer-core';
import { PDFDocument } from 'pdf-lib';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { blocsArchanges, type ContenuArchanges, type BlocArchanges } from './sections_archanges.js';

export const NB_PAGES = 29;
/** Sous ce taux de remplissage, une page est signalée dans les logs comme « trop vide ». */
const SEUIL_PAGE_VIDE = 0.6;
/** Longueur maximale d'un bloc de texte (en caractères) avant découpe en paragraphes. */
const TAILLE_BLOC = 520;

const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre'];

const PERIODES_TRANSITS_2027: Record<string, string> = {
  mars: 'Rétrograde janv.–avr. ; Lion (fév.), Vierge (mai), Balance (juil.), Scorpion (sept.), Sagittaire (oct.), Capricorne (nov.–déc.)',
  jupiter: 'En Lion jusqu’au 26 juil. 2027, puis en Vierge dès le 26 juil. 2027',
  saturne: 'En Bélier toute l’année ; rétrograde du 11 août au 25 déc. 2027',
  uranus: 'En Gémeaux toute l’année ; rétrograde à partir du 16 sept. 2027',
  neptune: 'En Bélier toute l’année ; rétrograde du 11 juil. au 16 déc. 2027',
  pluton: 'En Verseau sur l’ensemble de l’année 2027',
};

export interface Conseil { domaine: string; texte: string; valide: boolean }
export interface MoisDonnees {
  mois: string; libelle_cycle: 'personnel' | 'universel'; annee_personnelle: number; mois_personnel: number;
  ciel: string; tonalite: string; tendances: Record<string, string[]>; conseils: Conseil[];
}
export interface AnneeUniverselle { maitre: number; reduit: number }
export interface ProfilSpirituelPDF {
  jour_semaine: string;
  archange: string;
  archange_periode?: { nom: string; debut: string; fin: string } | null;
  planete_regente?: string | null;
  divinite_protectrice?: string | null;
  couleurs_chance?: string[];
  animal_porte_bonheur?: string | null;
  psaume?: string | null;
  interdictions?: string[];
  metiers_recommandes?: string[];
  vigilances_sante?: string | null;
  chemin_de_vie?: number;
  signe_medji?: {
    numero: string;
    nom: string;
    titre: string;
    prophetie: string;
    conseil_2027: string;
  };
}

export interface SyntheseSignePDF {
  signe: string;
  id: string;
  domaines: Record<string, string[]>;
}

export interface Profil {
  nom: string; mode: 'date' | 'nom'; signe: string | null; libelle_cycle: 'personnel' | 'universel';
  annee_personnelle: number; annee_personnelle_maitre: number; annee_universelle: AnneeUniverselle;
  nombre_expression: number; nombre_ame: number; nombre_intime: number;
  spirituel?: ProfilSpirituelPDF;
}
export interface Rapport {
  profil: Profil;
  revelation: string[];
  synthese_signe?: SyntheseSignePDF | null;
  mois: MoisDonnees[];
}
export interface Transit { planete: string; signe: string; degre: number; retrograde: boolean }

export interface ContenuCommun {
  grandes: {
    paragraphes: string[];
    annee_universelle: string[];
    axes: Array<{ domaine: string; points: string[] }>;
    calendrier: string[];
  };
  thematiques: Array<{ libelle: string; phrases: string[] }>;
  cycles: string[];
  anges: string[];
  archanges?: ContenuArchanges;
  conseils_generaux: string[];
  synthese: string[];
}

export interface DonneesPDF {
  rapport: Rapport;
  dateNaissance: string | null;
  commun: ContenuCommun;
  transits: Record<string, Transit>;
  transitsNatals?: Record<string, Transit>;
}

/** h = titre de partie, s = sous-titre, p = paragraphe, x = bloc HTML déjà échappé. */
type Item = { k: 'h' | 's' | 'p' | 'x'; t: string };

/** Résultat renvoyé par window.ajusterMiseEnPage() (template.html). */
interface BilanMiseEnPage {
  debordements: number[];
  vides: number[];
  remplissage: Array<{ page: number; taux: number }>;
  echelles: Record<string, number>;
}

const SHELL = readFileSync(fileURLToPath(new URL('./template.html', import.meta.url)), 'utf8');

export interface ContenuRecettes {
  titre?: string;
  statut: string;
  recettes: Array<{ titre: string; paragraphes: string[] }>;
  avertissement?: string;
}

/** Recettes traditionnelles : refuse la production si la section n'est pas validée. */
function lireRecettes(): ContenuRecettes {
  const brut = JSON.parse(
    readFileSync(fileURLToPath(new URL('../../contenu/2027/recettes.json', import.meta.url)), 'utf8'),
  ) as ContenuRecettes;
  if (!['valide', 'valide_par_delegation'].includes(brut.statut)) {
    throw new Error('Section recettes non validée.');
  }
  return brut;
}

/* ------------------------------------------------------------------ */
/* Thèmes de couleurs */
/* ------------------------------------------------------------------ */

const THEMES: Record<string, Record<string, string>> = {
  cosmos: { '--c1': '#2a1a5e', '--c2': '#5a3cb0', '--accent': '#c9a13a', '--clair': '#f6f3fc', '--clair2': '#ebe4f8', '--couv-a': '#170e3b', '--couv-b': '#3b2889' },
  air: { '--c1': '#17285c', '--c2': '#2c5aa8', '--accent': '#c9a13a', '--clair': '#f2f6fc', '--clair2': '#e1eaf8', '--couv-a': '#0e1a45', '--couv-b': '#2457a6' },
  feu: { '--c1': '#5c1d12', '--c2': '#a8381f', '--accent': '#d9922a', '--clair': '#fdf5ef', '--clair2': '#f9e6d6', '--couv-a': '#3a0e08', '--couv-b': '#a2361c' },
  terre: { '--c1': '#163f2b', '--c2': '#2f7050', '--accent': '#bb8c2e', '--clair': '#f2f8f3', '--clair2': '#dfeee3', '--couv-a': '#0d2b1d', '--couv-b': '#2d6e4d' },
  eau: { '--c1': '#0e3a4b', '--c2': '#1d7088', '--accent': '#c3a24d', '--clair': '#eff8fa', '--clair2': '#d9eef3', '--couv-a': '#08283a', '--couv-b': '#1b6e86' },
};

const ELEMENT_PAR_SIGNE: Record<string, string> = {
  belier: 'feu', lion: 'feu', sagittaire: 'feu',
  taureau: 'terre', vierge: 'terre', capricorne: 'terre',
  gemeaux: 'air', balance: 'air', verseau: 'air',
  cancer: 'eau', scorpion: 'eau', poissons: 'eau',
};

/** Teinte discrète par trimestre, utilisée sur les pages mensuelles. */
const TEINTE_MOIS = ['#4f78b5', '#4f78b5', '#4f9a63', '#4f9a63', '#4f9a63', '#d99a2b',
  '#d99a2b', '#d99a2b', '#b8623a', '#b8623a', '#b8623a', '#4f78b5'];

const sansAccent = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Thème selon l'élément du signe solaire ; « cosmos » si on analyse par le nom. */
export function choisirTheme(p: Profil): string {
  if (p.mode !== 'date' || !p.signe) return 'cosmos';
  return ELEMENT_PAR_SIGNE[sansAccent(p.signe)] ?? 'cosmos';
}

function cssTheme(nom: string): string {
  const vars = THEMES[nom] ?? THEMES.cosmos!;
  return Object.entries(vars).map(([k, v]) => `${k}:${v};`).join('');
}

/* ------------------------------------------------------------------ */
/* Utilitaires */
/* ------------------------------------------------------------------ */

const esc = (s: string) => s
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Assemble des phrases en supprimant les vides et les doublons exacts. */
const joindrePhrases = (phrases: string[]) => {
  const vus = new Set<string>();
  return phrases
    .map((x) => x.trim())
    .filter((x) => {
      if (!x || vus.has(x)) return false;
      vus.add(x);
      return true;
    })
    .join(' ');
};

function scinderTexteLong(texte: string, maxLen = TAILLE_BLOC): string[] {
  const propre = texte.trim();
  if (!propre) return [];
  if (propre.length <= maxLen) return [propre];
  const phrases = propre.split(/(?<=[.!?…»])\s+/);
  const blocs: string[] = [];
  let courant = '';
  for (const ph of phrases) {
    if (!ph.trim()) continue;
    if (courant && (courant + ' ' + ph).length > maxLen) {
      blocs.push(courant.trim());
      courant = ph.trim();
    } else {
      courant = courant ? `${courant} ${ph.trim()}` : ph.trim();
    }
  }
  if (courant.trim()) blocs.push(courant.trim());
  return blocs;
}

const premierBloc = (phrases: string[], max: number) =>
  scinderTexteLong(joindrePhrases(phrases), max)[0] ?? '';

export function libelleDouble(maitre: number, reduit: number): string {
  return maitre > 9 ? `${maitre} (nombre maître), réduit à ${reduit}` : `${reduit}`;
}

const degre = (n: number) => `${n.toFixed(2).replace('.', ',')}°`;

function classeDomaine(dom: string): string {
  const s = sansAccent(dom);
  if (s.includes('financ')) return 'finances';
  if (s.includes('sant')) return 'sante';
  if (s.includes('amour') || s.includes('famille')) return 'amour';
  if (s.includes('social')) return 'social';
  if (s.includes('travail') || s.includes('carriere')) return 'travail';
  return 'neutre';
}

/* ------------------------------------------------------------------ */
/* Briques de page */
/* ------------------------------------------------------------------ */

/** Pied de page : présent sur chaque page, sans exception. Le total est le même partout. */
const pied = (n: number, nomBeneficiaire: string) => `
<footer class="pied">
  <div>
    <span>Mes prévisions annuelles 2027</span>
    <span>Document appartenant à ${esc(nomBeneficiaire)}</span>
  </div>
  <div>
    <span>Document confidentiel</span>
    <span class="num">Page ${n} / ${NB_PAGES}</span>
  </div>
</footer>`;

interface OptPage {
  titre: string;
  corps: string;
  numero: number;
  nom: string;
  /** Identifiant d'une section « fluide » répartie automatiquement sur plusieurs pages. */
  flux?: string;
  /** Pages d'un même type dont la taille de texte doit rester identique (ex. les 12 mois). */
  groupe?: string;
  classe?: string;
  style?: string;
}

const pageStd = (o: OptPage) =>
  `<section class="page${o.classe ? ` ${o.classe}` : ''}"${o.flux ? ` data-flux="${o.flux}"` : ''}${o.groupe ? ` data-groupe="${o.groupe}"` : ''}${o.style ? ` style="${esc(o.style)}"` : ''}>
  <h2>${esc(o.titre)}</h2>
  <div class="contenu">${o.corps}</div>
  ${pied(o.numero, o.nom)}
</section>`;

function rendreUnites(items: Item[]): string {
  return items.map((it) => {
    switch (it.k) {
      case 'h': return `<h3>${esc(it.t)}</h3>`;
      case 's': return `<h4>${esc(it.t)}</h4>`;
      case 'x': return it.t;
      default: return `<p>${esc(it.t)}</p>`;
    }
  }).join('');
}

/** Section fluide : le contenu est placé sur la 1re page, le navigateur le répartit sur les n pages. */
function sectionFlux(id: string, titre: string, items: Item[], n: number, numeroDepart: number, nom: string): string[] {
  const unites = rendreUnites(items);
  return Array.from({ length: n }, (_, i) => pageStd({
    titre: i === 0 ? titre : `${titre} (suite)`,
    corps: i === 0 ? unites : '',
    numero: numeroDepart + i,
    nom,
    flux: id,
  }));
}

/* ------------------------------------------------------------------ */
/* Couverture */
/* ------------------------------------------------------------------ */

/** Roue zodiacale décorative (12 secteurs), sans texte, donc indépendante des polices. */
function roueSvg(): string {
  const f = (v: number) => v.toFixed(2);
  const rayons: string[] = [];
  const points: string[] = [];
  for (let k = 0; k < 12; k++) {
    const a = ((k * 30) - 90) * Math.PI / 180;
    const b = ((k * 30) - 75) * Math.PI / 180;
    rayons.push(`<line x1="${f(52 * Math.cos(a))}" y1="${f(52 * Math.sin(a))}" x2="${f(96 * Math.cos(a))}" y2="${f(96 * Math.sin(a))}"/>`);
    points.push(`<circle cx="${f(90 * Math.cos(b))}" cy="${f(90 * Math.sin(b))}" r="1.7" fill="currentColor" stroke="none"/>`);
  }
  return `<svg class="couv-roue" viewBox="-100 -100 200 200" aria-hidden="true">
  <g fill="none" stroke="currentColor" stroke-width="0.5">
    <circle r="98"/><circle r="84"/><circle r="52"/><circle r="30"/><circle r="8"/>
    ${rayons.join('')}${points.join('')}
  </g></svg>`;
}

function couverture(d: DonneesPDF): string {
  const p = d.rapport.profil;
  const parNom = p.mode === 'nom';
  const ligne = (l: string, v: string) =>
    `<div class="meta-ligne"><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`;
  const lignes = [
    ligne('Établi pour', p.nom),
    parNom
      ? ligne('Mode d’analyse', 'Prénoms et nom complets (sans date de naissance)')
      : ligne('Signe solaire', majuscule(p.signe ?? '')) + ligne('Date de naissance', d.dateNaissance ?? ''),
    ligne(parNom ? 'Cycle universel 2027' : 'Année personnelle 2027', libelleDouble(p.annee_personnelle_maitre, p.annee_personnelle)),
    parNom ? '' : ligne('Année universelle 2027', libelleDouble(p.annee_universelle.maitre, p.annee_universelle.reduit)),
  ].join('');

  return `<section class="page couv">
  <div class="couv-cadre"></div>
  ${roueSvg()}
  <div class="couv-corps">
    <div class="couv-haut">
      <p class="couv-edition">Édition 2027</p>
      <h1>Mes prévisions annuelles</h1>
      <p class="couv-sous">${parNom
        ? 'Étude personnalisée par numérologie et dynamique vibratoire annuelle'
        : 'Étude personnalisée en astrologie tropicale, numérologie et symbolique sacrée'}</p>
    </div>
    <dl class="meta">${lignes}</dl>
    <p class="couv-pied">Document confidentiel d’accompagnement annuel</p>
  </div>
</section>`;
}

/* ------------------------------------------------------------------ */
/* Contenu commun : grandes tendances, thèmes, cycles, recettes */
/* ------------------------------------------------------------------ */

/** Clé de tri chronologique d'un repère du type « 10 février–4 mars : Mercure rétrograde ». */
function cleDate(ev: string): number {
  const m = ev.trim().match(/^(\d{1,2}|1er)(?:\s*[–-]\s*\d{1,2})?\s+(\p{L}+)/u);
  if (!m) return 9999;
  const mois = MOIS_FR.indexOf(m[2]!.toLowerCase());
  if (mois < 0) return 9999;
  return mois * 40 + parseInt(m[1]!, 10);
}

function htmlCalendrier(evts: string[]): string {
  const tries = evts
    .map((e, i) => ({ e: e.trim(), i, k: cleDate(e) }))
    .filter((x) => x.e)
    .sort((a, b) => a.k - b.k || a.i - b.i);
  const lignes = tries.map(({ e }) => {
    const i = e.indexOf(':');
    return i === -1
      ? `<div class="evt">${esc(e)}</div>`
      : `<div class="evt"><strong>${esc(e.slice(0, i).trim())}</strong> ${esc(e.slice(i + 1).trim())}</div>`;
  });
  return `<div class="calendrier">${lignes.join('')}</div>`;
}

function itemsGrandes(g: ContenuCommun['grandes']): Item[] {
  const it: Item[] = [];
  const texte = (phrases: string[]) => {
    for (const bloc of scinderTexteLong(joindrePhrases(phrases), TAILLE_BLOC)) it.push({ k: 'p', t: bloc });
  };
  texte(g.paragraphes);
  if (g.annee_universelle.length) {
    it.push({ k: 'h', t: 'Année universelle 2027' });
    texte(g.annee_universelle);
  }
  // Un axe sans contenu n'affiche pas de titre (évite les titres « orphelins »).
  const axes = g.axes.filter((a) => a.points.length);
  if (axes.length) {
    it.push({ k: 'h', t: "Axes structurants de l'année" });
    for (const a of axes) {
      it.push({ k: 's', t: a.domaine });
      texte(a.points);
    }
  }
  if (g.calendrier.length) {
    it.push({ k: 'h', t: 'Repères majeurs du calendrier' });
    it.push({ k: 'x', t: htmlCalendrier(g.calendrier) });
  }
  return it;
}

function itemsThematiques(th: ContenuCommun['thematiques']): Item[] {
  const it: Item[] = [];
  for (const t of th) {
    const blocs = scinderTexteLong(joindrePhrases(t.phrases), TAILLE_BLOC);
    if (!blocs.length) continue;
    it.push({ k: 'h', t: t.libelle });
    for (const b of blocs) it.push({ k: 'p', t: b });
  }
  return it;
}

/** Un bloc par « Année personnelle N », avec mise en valeur du cycle de la personne. */
function itemsCycles(cycles: string[], cyclePerso: number): Item[] {
  const texte = joindrePhrases(cycles);
  const parties = texte.split(/\s+(?=Année personnelle \d+\s*:)/).map((s) => s.trim()).filter(Boolean);
  const items: Item[] = [];
  for (const partie of parties) {
    const m = partie.match(/^Année personnelle (\d+)\s*:\s*([\s\S]*)$/);
    if (!m) {
      for (const b of scinderTexteLong(partie, TAILLE_BLOC)) items.push({ k: 'p', t: b });
      continue;
    }
    const num = Number(m[1]);
    const actif = num === cyclePerso;
    items.push({
      k: 'x',
      t: `<div class="cycle${actif ? ' actif' : ''}">
  <div class="cycle-num">${num}</div>
  <div class="cycle-txt"><h4>Année personnelle ${num}${actif ? ' — votre cycle' : ''}</h4><p>${esc(m[2]!.trim())}</p></div>
</div>`,
    });
  }
  return items;
}

function itemsRecettes(r: ContenuRecettes): Item[] {
  const it: Item[] = [];
  for (const rec of r.recettes) {
    const paragraphes = rec.paragraphes.map((p) => p.trim()).filter(Boolean);
    if (!paragraphes.length) continue;
    it.push({ k: 'h', t: rec.titre });
    for (const p of paragraphes) it.push({ k: 'p', t: p });
  }
  if (r.avertissement?.trim()) {
    it.push({ k: 'x', t: `<div class="note"><h3>Avertissement</h3><p>${esc(r.avertissement.trim())}</p></div>` });
  }
  return it;
}

/* ------------------------------------------------------------------ */
/* Repères astro / numérologie */
/* ------------------------------------------------------------------ */

function pageCentrale(d: DonneesPDF, n: number): string {
  const p = d.rapport.profil;
  if (p.mode === 'date') {
    const mvt = (r: boolean) => `<span class="mvt${r ? ' retro' : ''}">${r ? 'Rétrograde' : 'Direct'}</span>`;
    const tableauNatal = (donnees: Record<string, Transit>) =>
      Object.values(donnees)
        .map((t) => `<tr><td>${esc(t.planete)}</td><td>${esc(majuscule(t.signe))}</td><td>${degre(t.degre)}</td><td>${mvt(t.retrograde)}</td></tr>`)
        .join('');
    const tableauTransits2027 = (donnees: Record<string, Transit>) =>
      Object.entries(donnees)
        .map(([cle, t]) => {
          const periode = PERIODES_TRANSITS_2027[cle.toLowerCase()] ?? PERIODES_TRANSITS_2027[t.planete.toLowerCase()] ?? 'Suivi progressif sur l’année 2027';
          return `<tr><td>${esc(t.planete)}</td><td>${esc(majuscule(t.signe))}</td><td>${degre(t.degre)}</td><td>${mvt(t.retrograde)}</td><td>${esc(periode)}</td></tr>`;
        })
        .join('');

    const blocNatal = d.transitsNatals && Object.keys(d.transitsNatals).length > 0
      ? `<div class="bloc"><h3>Thème natal (${esc(d.dateNaissance ?? '')})</h3>
<table><thead><tr><th>Astre</th><th>Signe</th><th>Degré</th><th>Mouvement</th></tr></thead><tbody>${tableauNatal(d.transitsNatals)}</tbody></table></div>`
      : '';
    const blocTransits = `<div class="bloc"><h3>Transits majeurs 2027 & périodes de réalisation</h3>
<table class="t-transits"><thead><tr><th>Planète</th><th>Signe (1er janv.)</th><th>Degré</th><th>Mouvement</th><th>Périodes / Mois en 2027</th></tr></thead><tbody>${tableauTransits2027(d.transits)}</tbody></table></div>`;
    const note = `<div class="note"><h3>Lire ces repères</h3>
<p><strong>Direct</strong> : l’astre avance normalement dans le zodiaque. <strong>Rétrograde</strong> : il paraît reculer ; la période invite à relire, vérifier et consolider plutôt qu’à lancer. Le <strong>degré</strong> situe l’astre dans son signe, de 0° à 30°.</p></div>`;

    return pageStd({
      titre: 'Repères astronomiques personnels & calendrier 2027',
      corps: `<p class="intro">Vos positions natales sont présentées ci-dessous, suivies des transits de 2027 et des périodes où leurs mouvements se déploient.</p>${blocNatal}${blocTransits}${note}`,
      numero: n, nom: p.nom, groupe: 'centrale', classe: 'blocs',
    });
  }

  const lignes: Array<[string, string | number]> = [
    ["Nombre d'expression (prénoms et nom)", p.nombre_expression],
    ['Élan spirituel (voyelles du nom)', p.nombre_ame],
    ['Nombre intime (consonnes du nom)', p.nombre_intime],
    ['Année universelle 2027', libelleDouble(p.annee_universelle.maitre, p.annee_universelle.reduit)],
  ];
  const t = lignes.map(([l, v]) => `<tr><td>${esc(l)}</td><td class="val">${esc(String(v))}</td></tr>`).join('');
  return pageStd({
    titre: 'Les nombres de votre nom',
    corps: `<p class="intro">Ce profil s’appuie sur l’analyse numérologique de vos prénoms et nom complets.</p>
<div class="bloc"><table class="t-nombres"><thead><tr><th>Repère</th><th>Valeur</th></tr></thead><tbody>${t}</tbody></table></div>
<div class="note"><h3>Lire ces repères</h3>
<p>Chaque nombre s’obtient en additionnant la valeur des lettres de vos prénoms et nom, puis en réduisant le total à un chiffre ; les nombres maîtres 11, 22 et 33 sont conservés.</p></div>`,
    numero: n, nom: p.nom, groupe: 'centrale', classe: 'blocs',
  });
}

/* ------------------------------------------------------------------ */
/* Révélation + profil sacré + synthèse (1 page) */
/* ------------------------------------------------------------------ */

function cartesDomaines(items: Array<[string, string, string]>): string {
  return items.map(([cls, lib, texte], i, tab) =>
    `<div class="carte d-${cls}${i === tab.length - 1 && tab.length % 2 === 1 ? ' large' : ''}"><h3>${esc(lib)}</h3><p>${esc(texte)}</p></div>`).join('');
}

function pageRevelationEtSyntheseUnique(d: DonneesPDF, n: number): string {
  const p = d.rapport.profil;
  const sp = p.spirituel;
  const syn = d.rapport.synthese_signe;

  const revBlocs = scinderTexteLong(joindrePhrases(d.rapport.revelation), TAILLE_BLOC)
    .slice(0, 3)
    .map((b) => `<p>${esc(b)}</p>`)
    .join('');

  let blocSacre = '';
  if (p.mode === 'date' && sp) {
    const archanges = sp.archange_periode
      ? `${sp.archange} (${sp.jour_semaine}) & ${sp.archange_periode.nom} (période)`
      : `${sp.archange} (${sp.jour_semaine})`;
    const reperes: Array<[string, string, boolean]> = [
      ['Archanges', archanges, true],
      ['Planète', sp.planete_regente ?? '', false],
      ['Protection', sp.divinite_protectrice ?? '', false],
      ['Chemin de vie', sp.chemin_de_vie ? String(sp.chemin_de_vie) : '', false],
      ['Couleurs', sp.couleurs_chance?.length ? sp.couleurs_chance.join(', ') : '', false],
      ['Allié', sp.animal_porte_bonheur ?? '', false],
    ];
    const reperesHtml = reperes
      .filter(([, v]) => v)
      .map(([l, v, large]) => `<div class="repere${large ? ' large' : ''}"><span class="r-lib">${esc(l)}</span><span class="r-val">${esc(v)}</span></div>`)
      .join('');

    const fa = sp.signe_medji;
    let faTexte = '';
    if (fa) {
      const titreFa = fa.titre && fa.titre.startsWith(fa.nom) ? fa.titre : (fa.titre ? `${fa.nom} (« ${fa.titre} »)` : fa.nom);
      faTexte = `<p class="fa"><strong>Fâ — ${esc(titreFa)} :</strong> ${esc(premierBloc([fa.prophetie], 600))}${fa.conseil_2027 ? ` <em>Cap 2027 :</em> ${esc(premierBloc([fa.conseil_2027], 400))}` : ''}</p>`;
    }
    const vigTexte = [
      sp.vigilances_sante ? `<strong>Santé :</strong> ${esc(sp.vigilances_sante)}` : '',
      sp.interdictions?.length ? `<strong>Vigilance :</strong> ${esc(sp.interdictions.slice(0, 4).join(', '))}` : '',
    ].filter(Boolean).join(' · ');

    blocSacre = `<div class="bloc sacre">
  <h3>Identité sacrée & Géomancie Fâ</h3>
  <div class="reperes">${reperesHtml}</div>
  ${faTexte}
  ${vigTexte ? `<p class="vigilance">${vigTexte}</p>` : ''}
</div>`;
  } else {
    blocSacre = `<div class="bloc sacre">
  <h3>Vos nombres</h3>
  <div class="reperes">
    <div class="repere"><span class="r-lib">Expression</span><span class="r-val">${p.nombre_expression}</span></div>
    <div class="repere"><span class="r-lib">Âme</span><span class="r-val">${p.nombre_ame}</span></div>
    <div class="repere"><span class="r-lib">Intime</span><span class="r-val">${p.nombre_intime}</span></div>
    <div class="repere large"><span class="r-lib">Cycle universel</span><span class="r-val">${esc(libelleDouble(p.annee_universelle.maitre, p.annee_universelle.reduit))}</span></div>
  </div></div>`;
  }

  let blocDomaines = '';
  if (syn?.domaines) {
    const labels: Array<[string, string, string]> = [
      ['finances', 'Finances', 'finances'],
      ['sante', 'Santé', 'sante'],
      ['amour_famille', 'Amour & famille', 'amour'],
      ['vie_sociale', 'Vie sociale', 'social'],
      ['travail', 'Travail', 'travail'],
    ];
    const cartes = labels
      .map(([cle, lib, cls]): [string, string, string] => [cls, lib, premierBloc(syn.domaines[cle] ?? [], 320)])
      .filter(([, , texte]) => texte);
    if (cartes.length) {
      blocDomaines = `<div class="bloc">
  <h3>Synthèse annuelle — ${esc(majuscule(syn.signe))}</h3>
  <div class="grille-domaines">${cartesDomaines(cartes)}</div>
</div>`;
    }
  }

  return pageStd({
    titre: 'Révélation, Profil sacré & Synthèse 2027',
    corps: `<div class="bloc"><h3>Révélation annuelle</h3>${revBlocs}</div>${blocSacre}${blocDomaines}`,
    numero: n, nom: p.nom, groupe: 'synthese', classe: 'blocs',
  });
}

/* ------------------------------------------------------------------ */
/* Anges */
/* ------------------------------------------------------------------ */

function pageAnges(anges: string[], n: number, nomBeneficiaire: string): string {
  const parserLigne = (ligne: string): [string, string] => {
    const idx = ligne.indexOf(':');
    if (idx === -1) return [ligne.trim(), '2027'];
    return [ligne.slice(0, idx).trim(), ligne.slice(idx + 1).trim()];
  };
  const milieu = Math.ceil(anges.length / 2);
  const rendreColonne = (liste: string[]) => `
<table>
  <thead><tr><th>Ange</th><th>Période 2027</th></tr></thead>
  <tbody>
    ${liste.map((item) => {
      const [ange, periode] = parserLigne(item);
      return `<tr><td><strong>${esc(ange)}</strong></td><td>${esc(periode)}</td></tr>`;
    }).join('')}
  </tbody>
</table>`;

  return pageStd({
    titre: "Les anges de l'année 2027",
    corps: `<p class="intro">Répartition des périodes angéliques de l’année 2027 présentée sous forme de tableau de repère.</p>
<div class="grille-anges">${rendreColonne(anges.slice(0, milieu))}${rendreColonne(anges.slice(milieu))}</div>`,
    numero: n, nom: nomBeneficiaire, groupe: 'anges',
  });
}

/* ------------------------------------------------------------------ */
/* Pages mensuelles */
/* ------------------------------------------------------------------ */

/** Regroupe les conseils par domaine (plus de « Santé » répété deux fois). */
function conseilsHtml(conseils: Conseil[]): string {
  const retenus = conseils.slice(0, 3).filter((c) => c.texte.trim());
  if (!retenus.length) {
    return '<div class="conseil d-neutre"><span class="etiq">Cap</span><span>Poursuivez vos priorités avec régularité et discernement.</span></div>';
  }
  const groupes = new Map<string, string[]>();
  for (const c of retenus) {
    const cle = c.domaine.trim();
    groupes.set(cle, [...(groupes.get(cle) ?? []), c.texte.trim()]);
  }
  return Array.from(groupes.entries())
    .map(([dom, textes]) => `<div class="conseil d-${classeDomaine(dom)}"><span class="etiq">${esc(dom)}</span><span>${esc(textes.join(' '))}</span></div>`)
    .join('');
}

function pageMoisUnique(m: MoisDonnees, n: number, nomBeneficiaire: string): string {
  const idx = Number(m.mois.slice(5, 7)) - 1;
  const nom = majuscule(MOIS_FR[idx]!);
  const cycle = m.libelle_cycle === 'universel' ? 'Cycle universel' : 'Année personnelle';
  const moisL = m.libelle_cycle === 'universel' ? 'Mois universel' : 'Mois personnel';
  const doms: Array<[string, string, string]> = [
    ['finances', 'Finances & argent', 'finances'],
    ['sante', 'Santé & énergie', 'sante'],
    ['amour_famille', 'Amour & famille', 'amour'],
    ['vie_sociale', 'Vie sociale', 'social'],
    ['travail', 'Travail & carrière', 'travail'],
  ];
  const cartes = cartesDomaines(
    doms.map(([cle, libelle, cls]): [string, string, string] =>
      [cls, libelle, joindrePhrases(m.tendances[cle] ?? []) || 'Aucune tendance spécifique ce mois-ci.']),
  );

  const corps = `
<p class="ciel">${esc(m.ciel)}</p>
<div class="encadre">
  <div><strong>Tonalité :</strong> ${esc(m.tonalite)}</div>
  <div class="puces"><span>${esc(cycle)} <b>${m.annee_personnelle}</b></span><span>${esc(moisL)} <b>${m.mois_personnel}</b></span></div>
</div>
<div class="grille-domaines extensible">${cartes}</div>
<div class="conseils"><h3>Conseils clés du mois</h3>${conseilsHtml(m.conseils)}</div>`;

  return pageStd({
    titre: `${nom} 2027`,
    corps,
    numero: n, nom: nomBeneficiaire, groupe: 'mois', classe: 'mois',
    style: `--saison:${TEINTE_MOIS[idx] ?? '#4f78b5'}`,
  });
}

/* ------------------------------------------------------------------ */
/* Archanges : même gabarit que le reste (section fluide, pied de page sur chaque page) */
/* ------------------------------------------------------------------ */

function blocsEnHtml(blocs: BlocArchanges[]): Item[] {
  return blocs.map((b) => ({ k: b.k, t: b.t }));
}

/* ------------------------------------------------------------------ */
/* Assemblage */
/* ------------------------------------------------------------------ */

/**
 * Assemble le document de 29 pages :
 * 1 couverture, 3 grandes tendances, 1 repères astro/numérologie, 3 thèmes, 2 cycles personnels,
 * 1 révélation + profil sacré + synthèse, 1 anges, 4 archanges, 12 mois, 1 recettes = 29.
 */
export function construireHtml(d: DonneesPDF): string {
  const profil = d.rapport.profil;
  const nomBeneficiaire = profil.nom;
  const pages: string[] = [couverture(d)];
  let n = 2;
  const ajouter = (lot: string[]) => { pages.push(...lot); n += lot.length; };

  ajouter(sectionFlux('grandes', 'Grandes tendances 2027', itemsGrandes(d.commun.grandes), 3, n, nomBeneficiaire));
  ajouter([pageCentrale(d, n)]);
  ajouter(sectionFlux('themes', "Tendances de l'année par thème", itemsThematiques(d.commun.thematiques), 3, n, nomBeneficiaire));
  ajouter(sectionFlux('cycles', 'Année personnelle et cycle universel', itemsCycles(d.commun.cycles, profil.annee_personnelle), 2, n, nomBeneficiaire));
  ajouter([pageRevelationEtSyntheseUnique(d, n)]);
  ajouter([pageAnges(d.commun.anges, n, nomBeneficiaire)]);
  if (d.commun.archanges) {
    ajouter(sectionFlux('archanges', d.commun.archanges.titre,
      blocsEnHtml(blocsArchanges(d.commun.archanges)), 4, n, nomBeneficiaire));
  }

  for (const m of d.rapport.mois) {
    ajouter([pageMoisUnique(m, n, nomBeneficiaire)]);
  }

  // Recettes traditionnelles : toujours après décembre 2027.
  const recettes = lireRecettes();
  ajouter(sectionFlux('recettes', recettes.titre ?? 'Recettes et pratiques traditionnelles',
    itemsRecettes(recettes), 1, n, nomBeneficiaire));

  if (pages.length !== NB_PAGES) throw new Error(`Génération : ${pages.length} pages au lieu de ${NB_PAGES}.`);
  return SHELL
    .replace('{{THEME}}', () => cssTheme(choisirTheme(profil)))
    .replace('{{CORPS}}', () => pages.join('\n'));
}

export async function genererPdf(d: DonneesPDF): Promise<Buffer> {
  const html = construireHtml(d);
  const navigateur = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await navigateur.newPage();
    // Mesurer exactement comme à l'impression : même média, même largeur de page (A4 ≈ 794 px).
    await page.setViewport({ width: 794, height: 1123 });
    await page.emulateMediaType('print');
    await page.setContent(html, { waitUntil: 'load' });

    // Attend les polices, puis répartit / ajuste le contenu (string : évite toute transformation du compilateur).
    const bilan = await page.evaluate(
      'document.fonts.ready.then(function () { return window.ajusterMiseEnPage(); })',
    ) as BilanMiseEnPage;

    if (bilan.debordements.length > 0) {
      throw new Error(`Texte trop long, débordement sur les pages : ${bilan.debordements.join(', ')}`);
    }
    if (bilan.vides.length > 0) {
      throw new Error(`Pages sans contenu : ${bilan.vides.join(', ')}`);
    }
    for (const r of bilan.remplissage) {
      if (r.taux < SEUIL_PAGE_VIDE) {
        console.warn(`[pdf] page ${r.page} remplie à ${Math.round(r.taux * 100)} % seulement (contenu court).`);
      }
    }

    const pdf = Buffer.from(await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }));
    const verif = await PDFDocument.load(pdf);
    if (verif.getPageCount() !== NB_PAGES) throw new Error(`PDF : ${verif.getPageCount()} pages au lieu de ${NB_PAGES}.`);
    return pdf;
  } finally {
    await navigateur.close();
  }
}
