// Points clés personnalisés 2027 affichés juste après l'animation cosmique et l'annonce vocale.
import communJson from '../../contenu/2027/commun.json';
import revelationJson from '../../contenu/2027/revelation.json';
import belierJson from '../../banks/2027/signes/belier.json';
import taureauJson from '../../banks/2027/signes/taureau.json';
import gemeauxJson from '../../banks/2027/signes/gemeaux.json';
import cancerJson from '../../banks/2027/signes/cancer.json';
import lionJson from '../../banks/2027/signes/lion.json';
import viergeJson from '../../banks/2027/signes/vierge.json';
import balanceJson from '../../banks/2027/signes/balance.json';
import scorpionJson from '../../banks/2027/signes/scorpion.json';
import sagittaireJson from '../../banks/2027/signes/sagittaire.json';
import capricorneJson from '../../banks/2027/signes/capricorne.json';
import verseauJson from '../../banks/2027/signes/verseau.json';
import poissonsJson from '../../banks/2027/signes/poissons.json';
import type { ProfilNumerologique2027, ProfilSpirituel } from './spiritualProfile';

interface SigneBanque {
  signe: string;
  id: string;
  domaines: Record<string, string[]>;
}

const SIGNES_BANQUE: Record<string, SigneBanque> = {
  belier: belierJson,
  taureau: taureauJson,
  gemeaux: gemeauxJson,
  cancer: cancerJson,
  lion: lionJson,
  vierge: viergeJson,
  balance: balanceJson,
  scorpion: scorpionJson,
  sagittaire: sagittaireJson,
  capricorne: capricorneJson,
  verseau: verseauJson,
  poissons: poissonsJson,
};

export interface CartePointCle {
  planeteOuTheme: string;
  badge: string;
  points: string[];
}

export interface PointsCles2027 {
  mode: 'date' | 'nom';
  titre: string;
  sousTitre: string;
  cartes: CartePointCle[];
  reperesCalendrier: string[];
  motOuCitation: string;
  auteurCitation: string;
}

const MOTS_PAR_CYCLE: Record<number, string> = {
  1: '« Chaque grand chemin commence par un pas conscient et posé dans la clarté. En 2027, votre élan ouvre une nouvelle ère de neuf ans. »',
  2: '« La patience et la justesse des alliances valent plus que la précipitation. Ce qui grandit dans l’harmonie dure dans le temps. »',
  3: '« Votre parole et votre créativité sont des semences : choisissez les terres fertiles et exprimez pleinement votre lumière. »',
  4: '« Bâtir pierre après pierre avec méthode transforme les intentions en forteresses durables. »',
  5: '« Le mouvement libère ceux qui gardent un cap intérieur : accueillez le renouveau avec discernement. »',
  6: '« Prendre soin des liens essentiels tout en honorant sa propre paix installe la véritable prospérité du foyer. »',
  7: '« Dans le silence et le recul naissent les décisions les plus justes et les révélations les plus profondes. »',
  8: '« L’effort aligné avec l’intégrité attire naturellement la reconnaissance et la moisson matérielle. »',
  9: '« Clore avec gratitude ce qui a accompli son temps prépare l’espace sacré des renaissances à venir. »',
};

/** Ramène un nombre maître (11, 22, 33) à un chiffre de 1 à 9 : clé des phrases de la révélation. */
function cleRevelation(n: number): string {
  let x = n;
  while (x > 9) {
    x = String(x).split('').reduce((acc, c) => acc + Number(c), 0);
  }
  return String(x);
}

export function construirePointsCles2027(params: {
  fullName: string;
  signId?: string | null;
  numerologie: ProfilNumerologique2027;
  spirituel: ProfilSpirituel | null;
}): PointsCles2027 {
  const { signId, numerologie, spirituel } = params;
  const grandes = (communJson as any).sections.find((s: any) => s.id === 'grandes_tendances');
  const calendrier: string[] = (grandes?.calendrier_transits ?? []).slice(0, 6);

  if (numerologie.mode === 'date' && signId && SIGNES_BANQUE[signId]) {
    const sb = SIGNES_BANQUE[signId];
    const cartes: CartePointCle[] = [
      {
        planeteOuTheme: 'Finances & Ressources',
        badge: `Transits · ${sb.signe}`,
        points: sb.domaines.finances ?? [],
      },
      {
        planeteOuTheme: 'Travail & Carrière',
        badge: 'Planètes lentes 2027',
        points: sb.domaines.travail ?? [],
      },
      {
        planeteOuTheme: 'Amour & Foyer',
        badge: 'Vénus · Jupiter',
        points: sb.domaines.amour_famille ?? [],
      },
      {
        planeteOuTheme: 'Santé & Équilibre',
        badge: 'Pluton · Saturne',
        points: sb.domaines.sante ?? [],
      },
    ];

    const citationBase =
      spirituel?.signe_medji?.conseil_2027 ||
      MOTS_PAR_CYCLE[numerologie.anneePersonnelle] ||
      MOTS_PAR_CYCLE[2];

    return {
      mode: 'date',
      titre: `Vos transits phares 2027 · ${sb.signe}`,
      sousTitre: `Impact des planètes majeures (Saturne, Jupiter, Uranus, Pluton) sur votre année personnelle ${
        numerologie.anneePersonnelleMaitre > 9
          ? `${numerologie.anneePersonnelleMaitre}/${numerologie.anneePersonnelle}`
          : numerologie.anneePersonnelle
      }${spirituel ? ` · Signe Fâ ${spirituel.signe_medji.nom}` : ''}`,
      cartes,
      reperesCalendrier: calendrier,
      motOuCitation: citationBase,
      auteurCitation: spirituel
        ? `Guidance ${spirituel.signe_medji.nom} · Cabinet Folly Valère TOSSOU`
        : 'Cabinet Folly Valère TOSSOU',
    };
  }

  // Mode nom seul : aperçu global de ce qui attend l'individu en 2027
  const axes: Array<{ domaine: string; points: string[] }> = grandes?.axes ?? [];
  const planRev = (revelationJson as any).plan ?? [];
  const blocExp = planRev.find((b: any) => b.bloc === 'expression')?.phrases?.[cleRevelation(numerologie.expression ?? 1)];
  const blocAme = planRev.find((b: any) => b.bloc === 'ame')?.phrases?.[cleRevelation(numerologie.ame ?? 1)];

  const cartes: CartePointCle[] = [
    {
      planeteOuTheme: 'Votre Vibration Personnelle 2027',
      badge: `Expression ${numerologie.expression ?? '–'} · Âme ${numerologie.ame ?? '–'}`,
      points: [blocExp, blocAme].filter(Boolean) as string[],
    },
    ...axes.slice(0, 3).map((a) => ({
      planeteOuTheme: a.domaine,
      badge: 'Cycle Universel 11 / 2',
      points: a.points,
    })),
  ];

  return {
    mode: 'nom',
    titre: 'Aperçu global de votre année 2027',
    sousTitre: `Cycle Universel 11 (réduit à 2) · Nombre d’Expression ${numerologie.expression ?? '–'} · Élan de l’Âme ${numerologie.ame ?? '–'}`,
    cartes,
    reperesCalendrier: calendrier,
    motOuCitation:
      (grandes?.annee_universelle?.[1] as string) ||
      MOTS_PAR_CYCLE[numerologie.anneePersonnelle] ||
      MOTS_PAR_CYCLE[2],
    auteurCitation: 'Lecture 2027 · Monsieur Folly Valère TOSSOU',
  };
}
