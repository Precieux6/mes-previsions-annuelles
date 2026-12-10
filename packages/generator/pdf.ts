// Document éditorial de 28 pages : couverture, grandes tendances, page centrale (thème natal + transits),
// thèmes, cycles personnels, révélation, profil sacré & synthèse du signe, anges, conseils & synthèse, 12 mois.
// Chaque page a une hauteur fixe : un débordement fait échouer la génération.
import puppeteer from 'puppeteer-core';
import { PDFDocument } from 'pdf-lib';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';

export const NB_PAGES = 28;
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre'];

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

const STYLE_EDITORIAL = `<style id="mpa-style">
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    font-family: "Georgia", "Times New Roman", serif;
    font-size: 10.5pt;
    line-height: 1.52;
    color: #1e242b;
    background: #ffffff;
  }
  .page {
    position: relative;
    width: 210mm;
    height: 297mm;
    padding: 17mm 18mm 19mm 18mm;
    overflow: hidden;
    page-break-after: always;
    background: #ffffff;
  }
  .page:last-child { page-break-after: auto; }
  .cover {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    height: 100%;
    padding: 18mm 14mm;
    border: 1.5px solid #c59b27;
    background: linear-gradient(180deg, #fcfaf5 0%, #f5efe2 100%);
    text-align: center;
  }
  .cover h1 {
    margin: 0 0 8px 0;
    font-size: 25pt;
    line-height: 1.2;
    color: #162238;
    letter-spacing: 0.4px;
  }
  .cover h2 {
    margin: 0 0 14px 0;
    font-size: 14pt;
    font-weight: 600;
    color: #9a7316;
    text-transform: uppercase;
    letter-spacing: 2px;
  }
  .cover .sous-titre {
    font-size: 11pt;
    color: #3d4856;
    margin: 0 auto 24px auto;
    max-width: 135mm;
  }
  .cover .meta {
    text-align: left;
    margin: 0 auto;
    width: 100%;
    max-width: 135mm;
    padding: 14px 18px;
    border-left: 3px solid #9a7316;
    background: #ffffff;
  }
  .cover .meta p {
    margin: 6px 0;
    font-size: 10.5pt;
    text-align: left;
  }
  .cover .pied-couverture {
    font-size: 9pt;
    color: #5b6573;
    text-align: center;
  }
  h2 {
    margin: 0 0 10px 0;
    padding-bottom: 5px;
    font-size: 14.5pt;
    line-height: 1.25;
    color: #162238;
    border-bottom: 1.5px solid #c59b27;
    text-align: left;
  }
  h3 {
    margin: 10px 0 4px 0;
    font-size: 11pt;
    line-height: 1.3;
    color: #1d3557;
    text-align: left;
  }
  p {
    margin: 0 0 8px 0;
    text-align: justify;
    hyphens: auto;
  }
  .encadre {
    margin: 8px 0 10px 0;
    padding: 8px 12px;
    background: #faf7f0;
    border-left: 3px solid #c59b27;
    font-size: 10pt;
    line-height: 1.45;
    text-align: justify;
  }
  .ligne {
    margin: 0 0 4px 0;
    font-size: 9.8pt;
    line-height: 1.4;
    text-align: left;
  }
  .grille-anges {
    column-count: 3;
    column-gap: 14px;
    margin-top: 6px;
  }
  .grille-anges .ligne {
    font-size: 8.4pt;
    line-height: 1.32;
    margin-bottom: 3px;
    break-inside: avoid;
  }
  .grille-mois {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px 14px;
    margin-top: 6px;
  }
  .bloc-domaine {
    padding: 6px 9px;
    border: 1px solid #e3ddd0;
    border-radius: 3px;
    background: #fcfbf8;
  }
  .bloc-domaine h3 {
    margin: 0 0 3px 0;
    font-size: 10pt;
    color: #162238;
  }
  .bloc-domaine p {
    margin: 0;
    font-size: 9.2pt;
    line-height: 1.4;
    text-align: justify;
  }
  .conseils-mois {
    margin-top: 8px;
    padding: 7px 10px;
    background: #f5f7fa;
    border-left: 3px solid #1d3557;
  }
  .conseils-mois h3 {
    margin: 0 0 4px 0;
    font-size: 10pt;
  }
  .conseil-item {
    font-size: 9pt;
    line-height: 1.38;
    margin: 0 0 3px 0;
    text-align: left;
  }
  .grille-tables {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    align-items: start;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 8.8pt;
    margin-top: 4px;
  }
  th, td {
    padding: 4px 6px;
    border-bottom: 1px solid #e2e6ec;
    text-align: left;
  }
  th {
    background: #162238;
    color: #ffffff;
    font-weight: 600;
  }
  .pied {
    position: absolute;
    left: 18mm;
    right: 18mm;
    bottom: 9mm;
    padding-top: 5px;
    border-top: 1px solid #d8dee6;
    font-size: 8.5pt;
    color: #5b6573;
    text-align: center;
  }
</style>`;

const esc = (s: string) => s
  .replace(/&/g, '&')
  .replace(/</g, '<')
  .replace(/>/g, '>')
  .replace(/"/g, '"');

const pied = (n: number) =>
  `<div class="pied">Mes prévisions annuelles 2027 — Document confidentiel — Page ${n} / ${NB_PAGES}</div>`;
const page = (corps: string) => `<section class="page">${corps}</section>`;
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const joindrePhrases = (phrases: string[]) =>
  phrases.map((x) => x.trim()).filter(Boolean).join(' ');

/** Année en double lecture : « 11 (nombre maître), réduit à 2 », ou simplement « 6 ». */
export function libelleDouble(maitre: number, reduit: number): string {
  return maitre > 9 ? `${maitre} (nombre maître), réduit à ${reduit}` : `${reduit}`;
}

/** Répartit des éléments sur n pages, en équilibrant la longueur de texte. */
function repartir(items: Item[], n: number): Item[][] {
  const poids = (i: Item) => i.t.length + (i.k === 's' ? 60 : 0);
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

/** Regroupe les phrases consécutives en paragraphes fluides pour éviter l'effet liste décousue. */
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
      tamponParagraphes.push(it.t.trim());
      if (tamponParagraphes.join(' ').length >= 420) {
        viderParagraphes();
      }
    } else {
      viderParagraphes();
      html.push(`<div class="ligne">${esc(it.t)}</div>`);
    }
  }
  viderParagraphes();
  return html.join('');
}

function sectionEnPages(titre: string, items: Item[], n: number, numeroDepart: number): string[] {
  return repartir(items, n).map((m, i) =>
    page(`<h2>${esc(i === 0 ? titre : `${titre} (suite)`)}</h2>${rendreFluide(m)}${pied(numeroDepart + i)}`));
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
  if (g.paragraphes.length) it.push({ k: 'p', t: joindrePhrases(g.paragraphes) });
  if (g.annee_universelle.length) {
    it.push({ k: 's', t: 'Année universelle 2027' });
    it.push({ k: 'p', t: joindrePhrases(g.annee_universelle) });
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
    g.calendrier.forEach((t) => it.push({ k: 'c', t }));
  }
  return it;
}

function itemsThematiques(th: ContenuCommun['thematiques']): Item[] {
  const it: Item[] = [];
  for (const t of th) {
    it.push({ k: 's', t: t.libelle });
    if (t.phrases.length) it.push({ k: 'p', t: joindrePhrases(t.phrases) });
  }
  return it;
}

function pageCentrale(d: DonneesPDF, n: number): string {
  const p = d.rapport.profil;
  if (p.mode === 'date') {
    const tableau = (donnees: Record<string, Transit>) =>
      Object.values(donnees)
        .map(
          (t) =>
            `<tr><td>${esc(t.planete)}</td><td>${esc(majuscule(t.signe))}</td><td>${t.degre.toFixed(2)}°</td><td>${t.retrograde ? 'Rétrograde' : 'Direct'}</td></tr>`
        )
        .join('');
    const blocNatal = d.transitsNatals && Object.keys(d.transitsNatals).length > 0
      ? `<div><h3>Thème natal (${esc(d.dateNaissance ?? '')})</h3>
         <table><thead><tr><th>Astre</th><th>Signe</th><th>Degré</th><th>Mouvement</th></tr></thead><tbody>${tableau(d.transitsNatals)}</tbody></table></div>`
      : '';
    const blocTransits = `<div><h3>Transits au 1er janvier 2027</h3>
      <table><thead><tr><th>Planète</th><th>Signe</th><th>Degré</th><th>Mouvement</th></tr></thead><tbody>${tableau(d.transits)}</tbody></table></div>`;
    return page(`<h2>Repères astronomiques personnels & 2027</h2>
      <p>Comparaison entre vos positions planétaires de naissance et les configurations majeures de référence au début de l’année 2027.</p>
      <div class="grille-tables">${blocNatal}${blocTransits}</div>${pied(n)}`);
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
    <table><thead><tr><th>Repère</th><th>Valeur</th></tr></thead><tbody>${t}</tbody></table>${pied(n)}`);
}

function itemsProfilEtSigne(d: DonneesPDF): Item[] {
  const p = d.rapport.profil;
  const sp = p.spirituel;
  const syn = d.rapport.synthese_signe;
  const it: Item[] = [];

  if (p.mode === 'date' && sp) {
    const archanges = sp.archange_periode
      ? `${sp.archange} (jour de naissance : ${sp.jour_semaine}) & ${sp.archange_periode.nom} (période)`
      : `${sp.archange} (jour de naissance : ${sp.jour_semaine})`;
    it.push({ k: 's', t: 'Identité sacrée & Double influence' });
    const repères: string[] = [
      `Archanges régents : ${archanges}`,
      sp.planete_regente ? `Planète régente : ${sp.planete_regente}` : '',
      sp.divinite_protectrice ? `Force protectrice : ${sp.divinite_protectrice}` : '',
      sp.psaume ? `Psaume d'autorité : ${sp.psaume}` : '',
      sp.couleurs_chance?.length ? `Couleurs de chance : ${sp.couleurs_chance.join(', ')}` : '',
      sp.animal_porte_bonheur ? `Animal allié : ${sp.animal_porte_bonheur}` : '',
      sp.chemin_de_vie ? `Chemin de vie numérologique : ${sp.chemin_de_vie}` : '',
    ].filter(Boolean);
    if (repères.length) it.push({ k: 'p', t: repères.join(' · ') });
    if (sp.vigilances_sante) it.push({ k: 'p', t: `Vigilances : ${sp.vigilances_sante}` });

    if (sp.signe_medji) {
      it.push({ k: 's', t: `Géomancie Fâ : ${sp.signe_medji.nom} (« ${sp.signe_medji.titre} »)` });
      if (sp.signe_medji.prophetie) it.push({ k: 'p', t: sp.signe_medji.prophetie.slice(0, 600) });
      if (sp.signe_medji.conseil_2027) it.push({ k: 'p', t: `Guidance 2027 : ${sp.signe_medji.conseil_2027}` });
    }
    if (sp.interdictions?.length) {
      it.push({ k: 'p', t: `Repères de vigilance : ${sp.interdictions.slice(0, 6).join(' ; ')}.` });
    }
    if (syn?.domaines) {
      it.push({ k: 's', t: `Synthèse annuelle du signe ${majuscule(syn.signe)}` });
      const labels: Array<[string, string]> = [
        ['finances', 'Finances'], ['sante', 'Santé'], ['amour_famille', 'Amour & famille'],
        ['vie_sociale', 'Vie sociale'], ['travail', 'Travail'],
      ];
      for (const [k, l] of labels) {
        const phrases = syn.domaines[k] ?? [];
        if (phrases.length) it.push({ k: 'p', t: `${l} : ${joindrePhrases(phrases)}` });
      }
    }
    return it;
  }

  it.push({ k: 's', t: 'Votre empreinte numérologique en 2027' });
  it.push({
    k: 'p',
    t: `Nombre d'expression : ${p.nombre_expression} · Élan de l'âme : ${p.nombre_ame} · Nombre intime : ${p.nombre_intime} · Cycle universel 2027 : ${libelleDouble(p.annee_universelle.maitre, p.annee_universelle.reduit)}.`,
  });
  for (const axe of d.commun.grandes.axes) {
    it.push({ k: 's', t: axe.domaine });
    if (axe.points.length) it.push({ k: 'p', t: joindrePhrases(axe.points) });
  }
  return it;
}

function pageAnges(anges: string[], n: number): string {
  const lignes = anges.map((a) => `<div class="ligne">${esc(a)}</div>`).join('');
  return page(`<h2>Les anges de l'année 2027</h2>
    <p>Répartition des périodes angéliques de l’année 2027.</p>
    <div class="grille-anges">${lignes}</div>${pied(n)}`);
}

function pageMoisUnique(m: MoisDonnees, n: number): string {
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
    ${pied(n)}`);
}

/** Assemble le document (28 pages) :
 *  1 couverture, 2 grandes tendances, 1 page centrale, 2 thèmes, 2 cycles personnels,
 *  1 révélation, 2 profil sacré & synthèse signe, 1 anges, 2 conseils & synthèse, 12 mois = 28. */
export function construireHtml(d: DonneesPDF): string {
  const pages: string[] = [couverture(d)];
  let n = 2;
  const ajouter = (lot: string[]) => { pages.push(...lot); n += lot.length; };

  ajouter(sectionEnPages('Grandes tendances 2027', itemsGrandes(d.commun.grandes), 2, n));
  ajouter([pageCentrale(d, n)]);
  ajouter(sectionEnPages("Tendances de l'année par thème", itemsThematiques(d.commun.thematiques), 2, n));
  ajouter(sectionEnPages('Année personnelle et cycle universel',
    [{ k: 'p' as const, t: joindrePhrases(d.commun.cycles) }], 2, n));
  ajouter(sectionEnPages('Votre révélation annuelle 2027',
    [{ k: 'p' as const, t: joindrePhrases(d.rapport.revelation) }], 1, n));
  ajouter(sectionEnPages(
    d.rapport.profil.mode === 'date' ? 'Profil sacré & Synthèse du signe' : 'Signature vibratoire & Axes 2027',
    itemsProfilEtSigne(d),
    2,
    n
  ));
  ajouter([pageAnges(d.commun.anges, n)]);

  const fin: Item[] = [
    { k: 's', t: 'Conseils généraux' },
    ...d.commun.conseils_generaux.map((t, i) => ({ k: 'c' as const, t: `${i + 1}. ${t}` })),
    { k: 's', t: 'Synthèse et orientations' },
    ...(d.commun.synthese.length ? [{ k: 'p' as const, t: joindrePhrases(d.commun.synthese) }] : []),
  ];
  ajouter(sectionEnPages('Conseils et synthèse', fin, 2, n));

  for (const m of d.rapport.mois) {
    ajouter([pageMoisUnique(m, n)]);
  }

  if (pages.length !== NB_PAGES) throw new Error(`Génération : ${pages.length} pages au lieu de ${NB_PAGES}.`);
  const htmlAvecStyle = STYLE_EDITORIAL + '\n' + SHELL.replace('{{CORPS}}', () => pages.join('\n'));
  return htmlAvecStyle;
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
