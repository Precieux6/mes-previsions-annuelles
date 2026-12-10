// Section commune « Les archanges et l'action sur le plan matériel ».
// Source : contenu/2027/archanges.json. Quatre pages, insérées après les anges.
export interface ArchangeFiche {
  nom: string;
  etymologie: string;
  attribut: string;
  domaine: string;
  situation: string;
  jour: string;
  couleurs: string;
}
export interface PilierDisposition { titre: string; texte: string }
export interface EtapeMethode { titre: string; texte: string }
export interface CasInvocation {
  titre: string;
  archanges: string;
  moment: string;
  priere: string;
  mise_en_garde: string;
}
export interface ContenuArchanges {
  titre: string;
  cadre: string[];
  archanges: ArchangeFiche[];
  dispositions: { titre: string; piliers: PilierDisposition[] };
  methode: { titre: string; etapes: EtapeMethode[] };
  moments: { titre: string; paragraphes: string[] };
  cinq_dates: { titre: string; paragraphes: string[]; exemple: string[] };
  cas: CasInvocation[];
  avertissement: string;
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const page = (corps: string) => `<section class="page">${corps}</section>`;
const pied = (n: number, total: number) =>
  `<div class="pied">Mes prévisions annuelles 2027 — document confidentiel — page ${n} / ${total}</div>`;
const paras = (xs: string[]) => xs.map((t) => `<p>${esc(t)}</p>`).join('');

/** Renvoie quatre pages HTML. n : numéro de la première page, total : nombre total de pages du document. */
export function pagesArchanges(c: ContenuArchanges, n: number, total: number): string[] {
  // Page 1 : cadre, tableau des archanges et fiches
  const lignes = c.archanges
    .map((a) => `<tr><td>${esc(a.nom)}</td><td>${esc(a.jour)}</td><td>${esc(a.couleurs)}</td></tr>`)
    .join('');
  const fiches = c.archanges
    .map(
      (a) =>
        `<h3>${esc(a.nom)} · ${esc(a.etymologie)}</h3>` +
        `<p>${esc(`Attribut : ${a.attribut}. Domaine : ${a.domaine}. Situations : ${a.situation}.`)}</p>`
    )
    .join('');
  const p1 = page(
    `<h2>${esc(c.titre)}</h2>${paras(c.cadre)}` +
      `<h3>Repères : archanges de l'action matérielle, par jour</h3>` +
      `<table><tr><th>Archange</th><th>Jour</th><th>Couleurs</th></tr>${lignes}</table>` +
      fiches +
      pied(n, total)
  );

  // Page 2 : dispositions, méthode et moments
  const piliers = c.dispositions.piliers.map((x) => `<h3>${esc(x.titre)}</h3><p>${esc(x.texte)}</p>`).join('');
  const etapes = c.methode.etapes
    .map((x, i) => `<p><strong>${i + 1}. ${esc(x.titre)}</strong> : ${esc(x.texte)}</p>`)
    .join('');
  const p2 = page(
    `<h2>${esc(c.dispositions.titre)}</h2>${piliers}` +
      `<h3>${esc(c.methode.titre)}</h3>${etapes}` +
      `<h3>${esc(c.moments.titre)}</h3>${paras(c.moments.paragraphes)}` +
      pied(n + 1, total)
  );

  // Page 3 : les cinq dates et les trois premiers cas
  const casBloc = (x: CasInvocation) =>
    `<h3>${esc(x.titre)}</h3>` +
    `<p>${esc(`Archanges : ${x.archanges}. Moment conseillé : ${x.moment}.`)}</p>` +
    `<div class="conseil"><small>Trame</small>${esc(x.priere)}</div>` +
    `<p>${esc(x.mise_en_garde)}</p>`;
  const exemples = c.cinq_dates.exemple
    .map((t) => `<div class="conseil"><small>Exemple</small>${esc(t)}</div>`)
    .join('');
  // Les cas sont répartis 3 + le reste en page 4.
  const p3 = page(
    `<h2>${esc(c.cinq_dates.titre)}</h2>${paras(c.cinq_dates.paragraphes)}${exemples}` +
      `<h2>Cas d'invocation (1/2)</h2>${c.cas.slice(0, 3).map(casBloc).join('')}` +
      pied(n + 2, total)
  );

  // Page 4 : cas restants et avertissement
  const p4 = page(
    `<h2>Cas d'invocation (2/2)</h2>${c.cas.slice(3).map(casBloc).join('')}` +
      `<h2>Avertissement</h2><p>${esc(c.avertissement)}</p>` +
      pied(n + 3, total)
  );

  return [p1, p2, p3, p4];
}
