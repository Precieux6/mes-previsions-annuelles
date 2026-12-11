// Section commune « Les archanges et l'action sur le plan matériel ».
// Source : contenu/2027/archanges.json. Produit des blocs de contenu : la répartition
// sur les pages et la taille du texte sont calculées par le navigateur (template.html).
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

/** Un bloc HTML prêt à être inséré dans une section « fluide » (titres h3/h4, paragraphes p, cartes). */
export interface BlocArchanges { k: 'h' | 's' | 'p' | 'x'; t: string }

/**
 * Renvoie la liste des blocs de la section archanges, dans l'ordre de lecture.
 * Le titre de section (h2) est géré par l'appelant ; ici on ne produit que le contenu.
 * Les titres de sous-partie sont des blocs « h » (repérés et collés au bloc suivant par template.html).
 */
export function blocsArchanges(c: ContenuArchanges): BlocArchanges[] {
  const blocs: BlocArchanges[] = [];
  const p = (t: string) => blocs.push({ k: 'p', t });
  const h = (t: string) => blocs.push({ k: 'h', t });
  const s = (t: string) => blocs.push({ k: 's', t });
  const x = (t: string) => blocs.push({ k: 'x', t });

  // Cadre
  c.cadre.forEach(p);

  // Tableau de repère par jour
  h("Repères : archanges de l'action matérielle, par jour");
  x(`<table class="t-archanges"><thead><tr><th>Archange</th><th>Jour</th><th>Couleurs</th></tr></thead><tbody>${
    c.archanges.map((a) => `<tr><td><strong>${esc(a.nom)}</strong></td><td>${esc(a.jour)}</td><td>${esc(a.couleurs)}</td></tr>`).join('')
  }</tbody></table>`);

  // Fiches
  for (const a of c.archanges) {
    s(`${a.nom} · ${a.etymologie}`);
    p(`Attribut : ${a.attribut}. Domaine : ${a.domaine}. Situations : ${a.situation}.`);
  }

  // Dispositions
  h(c.dispositions.titre);
  for (const pil of c.dispositions.piliers) {
    s(pil.titre);
    p(pil.texte);
  }

  // Méthode en quatre temps
  h(c.methode.titre);
  c.methode.etapes.forEach((e, i) => {
    x(`<p><strong>${i + 1}. ${esc(e.titre)}</strong> : ${esc(e.texte)}</p>`);
  });

  // Moments
  h(c.moments.titre);
  c.moments.paragraphes.forEach(p);

  // Cinq dates de l'ange gardien
  h(c.cinq_dates.titre);
  c.cinq_dates.paragraphes.forEach(p);
  c.cinq_dates.exemple.forEach((t) =>
    x(`<div class="conseil"><span class="etiq">Exemple</span><span>${esc(t)}</span></div>`));

  // Cas d'invocation
  for (const cas of c.cas) {
    s(cas.titre);
    p(`Archanges : ${cas.archanges}. Moment conseillé : ${cas.moment}.`);
    x(`<div class="conseil trame"><span class="etiq">Trame</span><span>${esc(cas.priere)}</span></div>`);
    p(cas.mise_en_garde);
  }

  // Avertissement
  h('Avertissement');
  p(c.avertissement);

  return blocs;
}
