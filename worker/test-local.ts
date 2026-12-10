// Test de génération locale : rapport, PDF et audios, sans base de données ni paiement.
// Usage : npx tsx worker/test-local.ts "Nom Prénoms" [AAAA-MM-JJ] [signe]
// Le signe est déduit de la date s'il n'est pas fourni. Sans date, le mode « nom » est utilisé.
// Sortie : test-output/<nom>/ (document.pdf, rapport.json, audios si Piper est configuré).
import { spawn } from 'child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { homedir } from 'os';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { getNatalSnapshot, getTropicalSnapshot } from '../packages/engine/tropical.js';
import { genererPdf, type ContenuCommun, type DonneesPDF, type Rapport } from '../packages/generator/pdf.js';
import { genererAudios, type Piste } from '../packages/generator/audio.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre'];

/** Fin de chaque signe solaire (mois, jour) ; au-delà de la dernière, c'est Capricorne. */
const FIN_SIGNES: Array<[string, number, number]> = [
  ['capricorne', 1, 19], ['verseau', 2, 18], ['poissons', 3, 20], ['belier', 4, 19],
  ['taureau', 5, 20], ['gemeaux', 6, 20], ['cancer', 7, 22], ['lion', 8, 22],
  ['vierge', 9, 22], ['balance', 10, 22], ['scorpion', 11, 21], ['sagittaire', 12, 21],
];

/** Résout un chemin pouvant commencer par $HOME ou ~. Si HOME est vide, on prend le home réel du système. */
function resoudreChemin(chemin: string): string {
  const home = process.env.HOME || homedir();
  return chemin.replace(/^\$HOME(?=\/|$)|^~(?=\/|$)/, home);
}

/** Vérifie Piper au début, pour échouer avant la génération du PDF. Renvoie false si l'audio est désactivé. */
function preparerPiper(): boolean {
  if (process.env.SANS_AUDIO === '1') {
    console.log('Audios désactivés (SANS_AUDIO=1).');
    return false;
  }
  const home = process.env.HOME || homedir();
  const bin = resoudreChemin(process.env.PIPER_BIN ?? `${home}/.cache/mpa-piper/bin/piper`);
  const modele = resoudreChemin(process.env.PIPER_MODEL_PATH ?? `${home}/.cache/mpa-piper/models/fr_FR-siwis-medium.onnx`);
  if (!existsSync(bin)) {
    throw new Error(`Piper introuvable : ${bin}. Vérifiez l'étape d'installation du workflow, ou définissez SANS_AUDIO=1.`);
  }
  if (!existsSync(modele)) {
    throw new Error(`Modèle de voix introuvable : ${modele}.`);
  }
  process.env.PIPER_BIN = bin;
  process.env.PIPER_MODEL_PATH = modele;
  return true;
}

function signeDepuisDate(iso: string): string {
  const mois = Number(iso.slice(5, 7));
  const jour = Number(iso.slice(8, 10));
  for (const [id, fm, fd] of FIN_SIGNES) {
    if (mois < fm || (mois === fm && jour <= fd)) return id;
  }
  return 'capricorne';
}

function verifierValidations(): void {
  for (const f of ['relecture_2027.json', 'relecture_annuel_2027.json']) {
    const v = JSON.parse(readFileSync(join(ROOT, 'validations', f), 'utf8')) as { approuve?: boolean };
    if (v.approuve !== true) throw new Error(`Validation non approuvée : ${f}`);
  }
}

function genererRapportLocal(entree: { nom: string; date_naissance: string | null; signe: string | null }): Promise<Rapport> {
  return new Promise((resolve, reject) => {
    const p = spawn(process.env.PYTHON_BIN ?? 'python3', [join(ROOT, 'scripts', 'rapport_2027.py')], { stdio: ['pipe', 'pipe', 'pipe'] });
    let sortie = '';
    let erreur = '';
    p.stdout.on('data', (d) => { sortie += String(d); });
    p.stderr.on('data', (d) => { erreur += String(d); });
    p.on('error', reject);
    p.on('close', (code) => {
      if (code !== 0) return reject(new Error(erreur.trim() || `rapport_2027 a échoué (${code})`));
      try { resolve(JSON.parse(sortie) as Rapport); } catch (e) { reject(e); }
    });
    p.stdin.end(JSON.stringify(entree), 'utf8');
  });
}

function lireCommunLocal(): ContenuCommun {
  const brut = JSON.parse(readFileSync(join(ROOT, 'contenu', '2027', 'commun.json'), 'utf8'));
  const sec = (id: string) => {
    const s = brut.sections.find((x: { id: string }) => x.id === id);
    if (!s) throw new Error(`Section commune absente : ${id}`);
    if (!['valide', 'valide_par_delegation'].includes(s.statut)) throw new Error(`Section commune non validée : ${id}`);
    return s;
  };
  const g = sec('grandes_tendances');
  const th = sec('tendances_thematiques');
  const cy = sec('cycles_personnels');
  const cg = sec('conseils_generaux');
  const sy = sec('synthese');
  const anges = JSON.parse(readFileSync(join(ROOT, 'contenu', '2027', 'anges_2027.json'), 'utf8')).anges as
    Array<{ nom: string; debut: string; fin: string }>;
  const fmt = (iso: string) => `${Number(iso.slice(8, 10))} ${MOIS_FR[Number(iso.slice(5, 7)) - 1]}`;
  return {
    grandes: {
      paragraphes: g.paragraphes,
      annee_universelle: g.annee_universelle ?? [],
      axes: g.axes ?? [],
      calendrier: g.calendrier_transits ?? [],
    },
    thematiques: th.themes.map((t: { libelle: string; phrases: string[] }) => ({ libelle: t.libelle, phrases: t.phrases })),
    cycles: cy.paragraphes,
    anges: anges.map((a) => `${a.nom} : du ${fmt(a.debut)} au ${fmt(a.fin)}`),
    conseils_generaux: cg.phrases,
    synthese: sy.paragraphes ?? [],
  };
}

/** Texte du profil sacré ou de la synthèse vibratoire, identique à celui du worker. */
function texteProfil(rapport: Rapport): string {
  const p = rapport.profil;
  const sp = p.spirituel;
  const syn = rapport.synthese_signe;
  if (p.mode === 'date' && sp) {
    return [
      `Profil sacré de ${p.nom} pour l'année 2027.`,
      `Année personnelle ${p.annee_personnelle}.`,
      sp.signe_medji ? `Signe géomantique Fâ : ${sp.signe_medji.nom}, ${sp.signe_medji.titre}. ${sp.signe_medji.conseil_2027}` : '',
      `Jour de naissance : ${sp.jour_semaine}, sous l'archange ${sp.archange}${sp.archange_periode ? ` et l'archange de période ${sp.archange_periode.nom}` : ''}.`,
      sp.couleurs_chance?.length ? `Vos couleurs de chance sont : ${sp.couleurs_chance.join(', ')}.` : '',
      syn?.domaines ? `Synthèse de votre signe ${syn.signe} : ${Object.values(syn.domaines).flat().join(' ')}` : '',
    ].filter(Boolean).join(' ');
  }
  return [
    `Synthèse vibratoire de ${p.nom} pour 2027.`,
    `Cycle universel 11, réduit à 2.`,
    `Nombre d'expression ${p.nombre_expression}, élan de l'âme ${p.nombre_ame}, nombre intime ${p.nombre_intime}.`,
    ...rapport.revelation,
  ].join(' ');
}

function construirePistesLocales(rapport: Rapport, commun: ContenuCommun): Piste[] {
  const pistes: Piste[] = rapport.mois.map((m, i) => ({
    id: `audio_${String(i + 1).padStart(2, '0')}`,
    titre: `Prévisions de ${MOIS_FR[i]} 2027`,
    texte: [`Prévisions de ${MOIS_FR[i]} 2027.`, m.ciel, `Tonalité du mois : ${m.tonalite}`,
      ...Object.values(m.tendances).flat(), 'Conseils pratiques.', ...m.conseils.map((c) => c.texte)].join(' '),
  }));
  pistes.push({ id: 'audio_annuel', titre: 'Révélation annuelle', texte: rapport.revelation.join(' ') });
  pistes.push({ id: 'audio_tendances', titre: 'Grandes tendances 2027', texte: commun.grandes.paragraphes.join(' ') });
  pistes.push({ id: 'audio_profil', titre: 'Votre profil sacré 2027', texte: texteProfil(rapport) });
  return pistes;
}

async function main() {
  const [nom, dateArg, signeArg] = process.argv.slice(2);
  if (!nom) {
    console.error('Usage : npx tsx worker/test-local.ts "Nom Prénoms" [AAAA-MM-JJ] [signe]');
    process.exit(1);
  }
  if (dateArg && !/^\d{4}-\d{2}-\d{2}$/.test(dateArg)) {
    console.error('Date invalide : attendu AAAA-MM-JJ.');
    process.exit(1);
  }

  const activerAudio = preparerPiper();
  verifierValidations();

  const date = dateArg ?? null;
  const signe = date ? (signeArg ?? signeDepuisDate(date)) : null;
  const dossier = join(ROOT, 'test-output', nom.replace(/\W+/g, '_'));
  mkdirSync(dossier, { recursive: true });

  const rapport = await genererRapportLocal({ nom, date_naissance: date, signe });
  if (rapport.revelation.length === 0 || rapport.revelation.length > 8) {
    throw new Error(`Révélation : ${rapport.revelation.length} phrases (1 à 8 attendues).`);
  }
  if (rapport.mois.length !== 12) {
    throw new Error(`Mois : ${rapport.mois.length} au lieu de 12.`);
  }
  writeFileSync(join(dossier, 'rapport.json'), JSON.stringify(rapport, null, 2), 'utf8');
  console.log(`Rapport : ${rapport.revelation.length} phrases de révélation, 12 mois, mode ${rapport.profil.mode}.`);
  console.log(`Nombres : expression ${rapport.profil.nombre_expression}, âme ${rapport.profil.nombre_ame}, intime ${rapport.profil.nombre_intime}.`);
  console.log(`Mêdji calculé : ${rapport.profil.spirituel?.signe_medji?.nom ?? 'non calculé (mode nom)'}`);

  const commun = lireCommunLocal();
  const transits = date ? getTropicalSnapshot(new Date('2027-01-01T12:00:00Z')) : {};
  const transitsNatals = date ? getNatalSnapshot(new Date(`${date}T12:00:00Z`)) : {};

  const pdf = await genererPdf({ rapport, dateNaissance: date, commun, transits, transitsNatals } as DonneesPDF);
  writeFileSync(join(dossier, 'document.pdf'), pdf);
  console.log(`PDF : ${pdf.length} octets, 40 pages (contrôle interne passé)`);

  if (activerAudio) {
    const audios = await genererAudios(construirePistesLocales(rapport, commun));
    for (const a of audios) writeFileSync(join(dossier, `${a.id}.wav`), a.wav);
    console.log(`Audios : ${audios.length} fichiers`);
  } else {
    console.log('Audios ignorés.');
  }
  console.log(`Sortie : ${dossier}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
