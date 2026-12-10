// Document éditorial de 24 pages : couverture, grandes tendances (3p), repères astro/numérologie (1p),
// thèmes (3p), année personnelle & cycle (2p), révélation + profil sacré + synthèse sur 1 page (1p),
// anges en tableau (1p), 12 mois = 24.
import puppeteer from 'puppeteer-core';
import { PDFDocument } from 'pdf-lib';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';

export const NB_PAGES = 24;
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

type Item = { k: 's' | 'p' | 'c'; t: string };

const SHELL = readFileSync(fileURLToPath(new URL('./template.html', import.meta.url)), 'utf8');

const esc = (s: string) => s
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const pied = (n: number, nomBeneficiaire: string) => `
  <div class="pied">
    <div class="pied-haut">
      <span>Mes prévisions annuelles 2027</span>
      <span>Document appartenant à ${esc(nomBeneficiaire)}</span>
    </div>
    <div class="pied-bas">Document confidentiel — Page ${n} / ${NB_PAGES}</div>
  </div>`;
const page = (corps: string, classeExtra = '') =>
  `<section class="page${classeExtra ? ` ${classeExtra}` : ''}">${corps}</section>`;
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const joindrePhrases = (phrases: string[]) =>
  phrases.map((x) => x.trim()).filter(Boolean).join(' ');

function scinderTexteLong(texte: string, maxLen = 430): string[] {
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

export function libelleDouble(maitre: number, reduit: number): string {
  return maitre > 9 ? `${maitre} (nombre maître), réduit à ${reduit}` : `${reduit}`;
}

function repartir(items: Item[], n: number): Item[][] {
  const poids = (i: Item) => i.t.length + (i.k === 's' ? 110 : 0);
  const total = items.reduce((s, i) => s + poids(i), 0);
  const cible = total / n;
  const pages: Item[][] = Array.from({ length: n }, () => []);
  let pageIdx = 0;
  let acc = 0;
  for (const it of items) {
    if (acc >= cible * (pageIdx + 1) && pageIdx < n - 1) pageIdx++;
    pages[pageIdx]!.push(it);
    acc += poids(it);
  }
  return pages;
}

function rendreFluide(items: Item[]): string {
  const html: string[] = [];
  let tamponParagraphes: string[] = [];

  const viderParagraphes = () => {
    if (tamponParagraphes.length > 0) {
      html.push(`<p>${esc(tamponParagraphes.join(' '))}</p>`);
      tamponParagraphes = [];
    }
  };

  for (const it of items) {
    if (it.k === 's') {
      viderParagraphes();
      html.push(`<h3>${esc(it.t)}</h3>`);
    } else if (it.k === 'p') {
      for (const morceau of scinderTexteLong(it.t, 430)) {
        tamponParagraphes.push(morceau);
        if (tamponParagraphes.join(' ').length >= 430) {
          viderParagraphes();
        }
      }
    } else {
      viderParagraphes();
      html.push(`<div class="ligne">${esc(it.t)}</div>`);
    }
  }
  viderParagraphes();
  return html.join('');
}

function sectionEnPages(titre: string, items: Item[], n: number, numeroDepart: number, nomBeneficiaire: string): string[] {
  return repartir(items, n).map((m, i) =>
    page(`<h2>${esc(i === 0 ? titre : `${titre} (suite)`)}</h2>${rendreFluide(m)}${pied(numeroDepart + i, nomBeneficiaire)}`));
}

function couverture(d: DonneesPDF): string {
  const p = d.rapport.profil;
  const parNom = p.mode === 'nom';
  const lignes = parNom
    ? '<p><strong>Mode d’analyse :</strong> Prénoms et nom complets (sans date de naissance)</p>'
    : `<p><strong>Signe solaire :</strong> ${esc(majuscule(p.signe ?? ''))}</p><p><strong>Date de naissance :</strong> ${esc(d.dateNaissance ?? '')}</p>`;
  const cycle = parNom ? 'Cycle universel 2027' : 'Année personnelle 2027';
  const universelle = parNom
    ? ''
    : `<p><strong>Année universelle 2027 :</strong> ${esc(libelleDouble(p.annee_universelle.maitre, p.annee_universelle.reduit))}</p>`;
  return page(`
    <div class="cover">
      <div>
        <h2>Édition 2027</h2>
        <h1>Mes prévisions annuelles</h1>
        <p class="sous-titre">${parNom
          ? 'Étude personnalisée par numérologie et dynamique vibratoire annuelle'
          : 'Étude personnalisée en astrologie tropicale, numérologie et symbolique sacrée'}</p>
      </div>
      <div class="meta">
        <p><strong>Établi pour :</strong> ${esc(p.nom)}</p>
        ${lignes}
        <p><strong>${cycle} :</strong> ${esc(libelleDouble(p.annee_personnelle_maitre, p.annee_personnelle))}</p>
        ${universelle}
      </div>
      <div class="pied-couverture">Document confidentiel d’accompagnement annuel</div>
    </div>`);
}

function itemsGrandes(g: ContenuCommun['grandes']): Item[] {
  const it: Item[] = [];
  if (g.paragraphes.length) {
    for (const bloc of scinderTexteLong(joindrePhrases(g.paragraphes), 430)) {
      it.push({ k: 'p', t: bloc });
    }
  }
  if (g.annee_universelle.length) {
    it.push({ k: 's', t: 'Année universelle 2027' });
    for (const bloc of scinderTexteLong(joindrePhrases(g.annee_universelle), 430)) {
      it.push({ k: 'p', t: bloc });
    }
  }
  if (g.axes.length) {
    it.push({ k: 's', t: "Axes structurants de l'année" });
    for (const a of g.axes) {
      it.push({ k: 's', t: a.domaine });
      if (a.points.length) it.push({ k: 'p', t: joindrePhrases(a.points) });
    }
  }
  if (g.calendrier.length) {
    it.push({ k: 's', t: 'Repères majeurs du calendrier' });
    it.push({ k: 'p', t: g.calendrier.join(' · ') });
  }
  return it;
}

function itemsThematiques(th: ContenuCommun['thematiques']): Item[] {
  const it: Item[] = [];
  for (const t of th) {
    it.push({ k: 's', t: t.libelle });
    if (t.phrases.length) {
      for (const bloc of scinderTexteLong(joindrePhrases(t.phrases), 430)) {
        it.push({ k: 'p', t: bloc });
      }
    }
  }
  return it;
}

function pageCentrale(d: DonneesPDF, n: number): string {
  const p = d.rapport.profil;
  if (p.mode === 'date') {
    const tableauNatal = (donnees: Record<string, Transit>) =>
      Object.values(donnees)
        .map(
          (t) =>
            `<tr><td>${esc(t.planete)}</td><td>${esc(majuscule(t.signe))}</td><td>${t.degre.toFixed(2)}°</td><td>${t.retrograde ? 'Rétrograde' : 'Direct'}</td></tr>`
        )
        .join('');
    const tableauTransits2027 = (donnees: Record<string, Transit>) =>
      Object.entries(donnees)
        .map(([cle, t]) => {
          const periode = PERIODES_TRANSITS_2027[cle.toLowerCase()] ?? PERIODES_TRANSITS_2027[t.planete.toLowerCase()] ?? 'Suivi progressif sur l’année 2027';
          return `<tr><td>${esc(t.planete)}</td><td>${esc(majuscule(t.signe))}</td><td>${t.degre.toFixed(2)}°</td><td>${t.retrograde ? 'Rétrograde' : 'Direct'}</td><td>${esc(periode)}</td></tr>`;
        })
        .join('');

    const blocNatal = d.transitsNatals && Object.keys(d.transitsNatals).length > 0
      ? `<div><h3>Thème natal (${esc(d.dateNaissance ?? '')})</h3>
         <table><thead><tr><th>Astre</th><th>Signe</th><th>Degré</th><th>Mouvement</th></tr></thead><tbody>${tableauNatal(d.transitsNatals)}</tbody></table></div>`
      : '';
    const blocTransits = `<div><h3>Transits majeurs 2027 &amp; périodes de réalisation</h3>
      <table><thead><tr><th>Planète</th><th>Signe (1er janv.)</th><th>Degré</th><th>Mouvement</th><th>Périodes / Mois en 2027</th></tr></thead><tbody>${tableauTransits2027(d.transits)}</tbody></table></div>`;

    return page(`<h2>Repères astronomiques personnels &amp; calendrier 2027</h2>
      <p>Vos positions natales sont placées ci-dessus, suivies des transits de 2027 et des mois clés où leurs mouvements se déploient.</p>
      ${blocNatal}${blocTransits}${pied(n, p.nom)}`);
  }

  const lignes: Array<[string, string | number]> = [
    ["Nombre d'expression (prénoms et nom)", p.nombre_expression],
    ['Élan spirituel (voyelles du nom)', p.nombre_ame],
    ['Nombre intime (consonnes du nom)', p.nombre_intime],
    ['Année universelle 2027', libelleDouble(p.annee_universelle.maitre, p.annee_universelle.reduit)],
  ];
  const t = lignes.map(([l, v]) => `<tr><td>${esc(l)}</td><td>${esc(String(v))}</td></tr>`).join('');
  return page(`<h2>Les nombres de votre nom</h2>
    <p>Ce profil s’appuie sur l’analyse numérologique de vos prénoms et nom complets.</p>
    <table><thead><tr><th>Repère</th><th>Valeur</th></tr></thead><tbody>${t}</tbody></table>${pied(n, p.nom)}`);
}

/** Page unique fusionnant Révélation annuelle, Identité sacrée / Fâ et Synthèse du signe. */
function pageRevelationEtSyntheseUnique(d: DonneesPDF, n: number): string {
  const p = d.rapport.profil;
  const sp = p.spirituel;
  const syn = d.rapport.synthese_signe;
  const revBlocs = scinderTexteLong(joindrePhrases(d.rapport.revelation), 460)
    .slice(0, 2)
    .map((b) => `<p>${esc(b)}</p>`)
    .join('');

  let blocSacre = '';
  if (p.mode === 'date' && sp) {
    const archanges = sp.archange_periode
      ? `${sp.archange} (${sp.jour_semaine}) & ${sp.archange_periode.nom} (période)`
      : `${sp.archange} (${sp.jour_semaine})`;
    const ligneRepères = [
      `Archanges : ${archanges}`,
      sp.planete_regente ? `Planète : ${sp.planete_regente}` : '',
      sp.divinite_protectrice ? `Protection : ${sp.divinite_protectrice}` : '',
      sp.chemin_de_vie ? `Chemin de vie : ${sp.chemin_de_vie}` : '',
      sp.couleurs_chance?.length ? `Couleurs : ${sp.couleurs_chance.join(', ')}` : '',
      sp.animal_porte_bonheur ? `Allié : ${sp.animal_porte_bonheur}` : '',
    ].filter(Boolean).join(' · ');

    const faTexte = sp.signe_medji
      ? `<strong>Fâ — ${esc(sp.signe_medji.nom)} (« ${esc(sp.signe_medji.titre)} ») :</strong> ${esc(scinderTexteLong(sp.signe_medji.prophetie, 240)[0] ?? '')} ${sp.signe_medji.conseil_2027 ? `<em>Cap 2027 :</em> ${esc(scinderTexteLong(sp.signe_medji.conseil_2027, 180)[0] ?? '')}` : ''}`
      : '';
    const vigTexte = [
      sp.vigilances_sante ? `<strong>Santé :</strong> ${esc(sp.vigilances_sante)}` : '',
      sp.interdictions?.length ? `<strong>Vigilance :</strong> ${esc(sp.interdictions.slice(0, 4).join(', '))}` : '',
    ].filter(Boolean).join(' · ');

    blocSacre = `
      <h3>Identité sacrée &amp; Géomancie Fâ</h3>
      <div class="bloc-repères-sacres">
        <div>${esc(ligneRepères)}</div>
        ${faTexte ? `<div style="margin-top:3px;">${faTexte}</div>` : ''}
        ${vigTexte ? `<div style="margin-top:3px;">${vigTexte}</div>` : ''}
      </div>`;
  } else {
    blocSacre = `
      <div class="bloc-repères-sacres">
        <strong>Nombres :</strong> Expression ${p.nombre_expression} · Âme ${p.nombre_ame} · Intime ${p.nombre_intime} · Cycle universel ${esc(libelleDouble(p.annee_universelle.maitre, p.annee_universelle.reduit))}.
      </div>`;
  }

  let blocDomaines = '';
  if (syn?.domaines) {
    const labels: Array<[string, string]> = [
      ['finances', 'Finances'],
      ['sante', 'Santé'],
      ['amour_famille', 'Amour & famille'],
      ['vie_sociale', 'Vie sociale'],
      ['travail', 'Travail'],
    ];
    const cartes = labels
      .map(([cle, lib]) => {
        const resume = scinderTexteLong(joindrePhrases(syn.domaines[cle] ?? []), 190)[0] ?? '';
        if (!resume) return '';
        return `<div class="carte-synthese-domaine"><strong>${esc(lib)} :</strong> ${esc(resume)}</div>`;
      })
      .filter(Boolean)
      .join('');
    if (cartes) {
      blocDomaines = `
        <h3>Synthèse annuelle — ${esc(majuscule(syn.signe))}</h3>
        <div class="grille-synthese-domaines">${cartes}</div>`;
    }
  }

  return page(`
    <h2>Révélation, Profil sacré &amp; Synthèse 2027</h2>
    <h3>Révélation annuelle</h3>
    ${revBlocs}
    ${blocSacre}
    ${blocDomaines}
    ${pied(n, p.nom)}
  `, 'page-synthese-unique');
}

/** Tableau des anges de l'année 2027 sur 1 page (deux blocs côte à côte). */
function pageAnges(anges: string[], n: number, nomBeneficiaire: string): string {
  const parserLigne = (ligne: string): [string, string] => {
    const idx = ligne.indexOf(':');
    if (idx === -1) return [ligne.trim(), '2027'];
    return [ligne.slice(0, idx).trim(), ligne.slice(idx + 1).trim()];
  };
  const milieu = Math.ceil(anges.length / 2);
  const gauche = anges.slice(0, milieu);
  const droite = anges.slice(milieu);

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

  return page(`
    <h2>Les anges de l'année 2027</h2>
    <p>Répartition des périodes angéliques de l’année 2027 présentée sous forme de tableau de repère.</p>
    <div class="grille-anges-table">
      ${rendreColonne(gauche)}
      ${rendreColonne(droite)}
    </div>
    ${pied(n, nomBeneficiaire)}
  `);
}

function pageMoisUnique(m: MoisDonnees, n: number, nomBeneficiaire: string): string {
  const nom = majuscule(MOIS_FR[Number(m.mois.slice(5, 7)) - 1]!);
  const cycle = m.libelle_cycle === 'universel' ? 'Cycle universel' : 'Année personnelle';
  const moisL = m.libelle_cycle === 'universel' ? 'mois universel' : 'mois personnel';
  const doms: Array<[string, string]> = [
    ['finances', 'Finances & argent'],
    ['sante', 'Santé & énergie'],
    ['amour_famille', 'Amour & famille'],
    ['vie_sociale', 'Vie sociale'],
    ['travail', 'Travail & carrière'],
  ];
  const cartes = doms
    .map(([cle, libelle]) => {
      const texte = joindrePhrases(m.tendances[cle] ?? []);
      return `<div class="bloc-domaine"><h3>${esc(libelle)}</h3><p>${esc(texte || 'Aucune tendance spécifique ce mois-ci.')}</p></div>`;
    })
    .join('');
  const conseilsHtml = m.conseils.length
    ? m.conseils.slice(0, 3).map((c) => `<div class="conseil-item"><strong>${esc(c.domaine)} :</strong> ${esc(c.texte)}</div>`).join('')
    : '<div class="conseil-item">Poursuivez vos priorités avec régularité et discernement.</div>';

  return page(`<h2>${esc(nom)} 2027</h2>
    <p>${esc(m.ciel)}</p>
    <div class="encadre">
      <strong>Tonalité :</strong> ${esc(m.tonalite)}<br/>
      <strong>${esc(cycle)} :</strong> ${m.annee_personnelle} · <strong>${esc(majuscule(moisL))} :</strong> ${m.mois_personnel}
    </div>
    <div class="grille-mois">${cartes}</div>
    <div class="conseils-mois"><h3>Conseils clés du mois</h3>${conseilsHtml}</div>
    ${pied(n, nomBeneficiaire)}`);
}

/** Assemble le document (24 pages) :
 *  1 couverture, 3 grandes tendances, 1 repères astro/numérologie, 3 thèmes, 2 cycles personnels,
 *  1 révélation + profil sacré + synthèse fusionnés, 1 anges en tableau, 12 mois = 24. */
export function construireHtml(d: DonneesPDF): string {
  const nomBeneficiaire = d.rapport.profil.nom;
  const pages: string[] = [couverture(d)];
  let n = 2;
  const ajouter = (lot: string[]) => { pages.push(...lot); n += lot.length; };

  ajouter(sectionEnPages('Grandes tendances 2027', itemsGrandes(d.commun.grandes), 3, n, nomBeneficiaire));
  ajouter([pageCentrale(d, n)]);
  ajouter(sectionEnPages("Tendances de l'année par thème", itemsThematiques(d.commun.thematiques), 3, n, nomBeneficiaire));
  ajouter(sectionEnPages(
    'Année personnelle et cycle universel',
    scinderTexteLong(joindrePhrases(d.commun.cycles), 430).map((t) => ({ k: 'p' as const, t })),
    2,
    n,
    nomBeneficiaire
  ));
  ajouter([pageRevelationEtSyntheseUnique(d, n)]);
  ajouter([pageAnges(d.commun.anges, n, nomBeneficiaire)]);

  for (const m of d.rapport.mois) {
    ajouter([pageMoisUnique(m, n, nomBeneficiaire)]);
  }

  if (pages.length !== NB_PAGES) throw new Error(`Génération : ${pages.length} pages au lieu de ${NB_PAGES}.`);
  return SHELL.replace('{{CORPS}}', () => pages.join('\n'));
}

export async function genererPdf(d: DonneesPDF): Promise<Buffer> {
  const html = construireHtml(d);
  const navigateur = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await navigateur.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const debordements = await page.evaluate(() =>
      [...document.querySelectorAll('.page')].map((el, i) => (el.scrollHeight > el.clientHeight + 2 ? i + 1 : 0)).filter((n) => n > 0));
    if (debordements.length > 0) throw new Error(`Texte trop long, débordement sur les pages : ${debordements.join(', ')}`);
    const pdf = Buffer.from(await page.pdf({ format: 'A4', printBackground: true, preferCSSPageSize: true }));
    const verif = await PDFDocument.load(pdf);
    if (verif.getPageCount() !== NB_PAGES) throw new Error(`PDF : ${verif.getPageCount()} pages au lieu de ${NB_PAGES}.`);
    return pdf;
  } finally {
    await navigateur.close();
  }
}
