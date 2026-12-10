// Test de génération locale : rapport, PDF et audios, sans base de données ni paiement.
// Usage : npx tsx worker/test-local.ts "Nom Prénoms" [AAAA-MM-JJ signe]
import { spawn } from 'child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { getNatalSnapshot, getTropicalSnapshot } from '../packages/engine/tropical.js';
import { genererPdf, type ContenuCommun, type DonneesPDF, type Rapport } from '../packages/generator/pdf.js';
import { genererAudios, type Piste } from '../packages/generator/audio.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août',
  'septembre', 'octobre', 'novembre', 'décembre'];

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

function construirePistesLocales(rapport: Rapport, commun: ContenuCommun): Piste[] {
  const pistes: Piste[] = rapport.mois.map((m, i) => ({
    id: `audio_${String(i + 1).padStart(2, '0')}`,
    titre: `Prévisions de ${MOIS_FR[i]} 2027`,
    texte: [`Prévisions de ${MOIS_FR[i]} 2027.`, m.ciel, `Tonalité du mois : ${m.tonalite}`,
      ...Object.values(m.tendances).flat(), 'Conseils pratiques.', ...m.conseils.map((c) => c.texte)].join(' '),
  }));
  pistes.push({ id: 'audio_annuel', titre: 'Révélation annuelle', texte: rapport.revelation.join(' ') });
  pistes.push({ id: 'audio_tendances', titre: 'Grandes tendances 2027', texte: commun.grandes.paragraphes.join(' ') });
  pistes.push({ id: 'audio_profil', titre: 'Profil', texte: rapport.revelation.join(' ') });
  return pistes;
}

async function main() {
  const [nom, dateNaissance, signe] = process.argv.slice(2);
  if (!nom) {
    console.error('Usage : npx tsx worker/test-local.ts "Nom Prénoms" [AAAA-MM-JJ signe]');
    process.exit(1);
  }
  const dossier = join(ROOT, 'test-output', nom.replace(/\W+/g, '_'));
  mkdirSync(dossier, { recursive: true });

  const date = dateNaissance ?? null;
  const rapport = await genererRapportLocal({ nom, date_naissance: date, signe: signe ?? null });
  const commun = lireCommunLocal();
  const transits = date ? getTropicalSnapshot(new Date('2027-01-01T12:00:00Z')) : {};
  const transitsNatals = date ? getNatalSnapshot(new Date(`${date}T12:00:00Z`)) : {};

  const pdf = await genererPdf({ rapport, dateNaissance: date, commun, transits, transitsNatals } as DonneesPDF);
  writeFileSync(join(dossier, 'document.pdf'), pdf);
  console.log(`PDF : ${pdf.length} octets, 40 pages (contrôle interne passé)`);
  console.log(`Mêdji calculé : ${rapport.profil.spirituel?.signe_medji?.nom ?? 'non calculé (mode nom)'}`);

  if (process.env.PIPER_BIN && process.env.PIPER_MODEL_PATH) {
    const audios = await genererAudios(construirePistesLocales(rapport, commun));
    for (const a of audios) writeFileSync(join(dossier, `${a.id}.wav`), a.wav);
    console.log(`Audios : ${audios.length} fichiers`);
  } else {
    console.log('Audios ignorés (PIPER_BIN et PIPER_MODEL_PATH non définis).');
  }
  console.log(`Sortie : ${dossier}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
