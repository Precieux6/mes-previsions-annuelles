#!/usr/bin/env python3
"""Rapport personnalisé 2027 — mode « date » (astrologie tropicale + numérologie) ou « nom » (numérologie seule).
Entrée (stdin, JSON) : {"nom": str, "date_naissance": "AAAA-MM-JJ" | null, "signe": str | null}
Sortie (stdout, JSON) : profil, révélation annuelle (8 phrases max), douze mois (tendances, conseils, ciel).

Les nombres maîtres sont conservés dans le profil (affichage), mais réduits à un chiffre
pour toute recherche de registre ou de phrase.
"""
import json, os, random, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from assemble_2027 import assembler, DOMS
from conseils_2027 import conseils_mensuels, publiable, est_conseil, VALIDES
from tonalites_2027 import registre_du_nombre, norm
from revelation_2027 import revelation
from profil_spirituel import analyser_profil_spirituel

BANQUES = os.path.join(HERE, "..", "banks", "2027", "mensuel")
SIGNES_DIR = os.path.join(HERE, "..", "banks", "2027", "signes")
ANNEE = 2027
NB_PHRASES_PAR_DOMAINE = 4
SIGNES = {"belier", "taureau", "gemeaux", "cancer", "lion", "vierge",
          "balance", "scorpion", "sagittaire", "capricorne", "verseau", "poissons"}
ELEMENT = {"belier": "feu", "lion": "feu", "sagittaire": "feu", "taureau": "terre", "vierge": "terre",
           "capricorne": "terre", "gemeaux": "air", "balance": "air", "verseau": "air",
           "cancer": "eau", "scorpion": "eau", "poissons": "eau"}
LIBELLES = {"finances": "Finances", "sante": "Santé", "amour_famille": "Amour & famille",
            "vie_sociale": "Vie sociale", "travail": "Travail"}
MAITRES = {11, 22, 33}
VALEURS = {"a": 1, "b": 2, "c": 3, "d": 4, "e": 5, "f": 6, "g": 7, "h": 8, "i": 9,
           "j": 1, "k": 2, "l": 3, "m": 4, "n": 5, "o": 6, "p": 7, "q": 8, "r": 9,
           "s": 1, "t": 2, "u": 3, "v": 4, "w": 5, "x": 6, "y": 7, "z": 8}
VOYELLES = set("aeiouy")
LARGE = re.compile(r"\b(peut|peuvent|invite|invitent|encourage|favorise|demande|demandent|conseille|gagne|gagnent|"
                   r"merite|meritent|vaut|prenez|faites|choisissez|evitez|gardez|prevoyez|notez|comparez|relisez|"
                   r"verifiez|ecrivez|dites|reservez|installez|pensez|soignez|renforcez|limitez|planifiez|demandez|"
                   r"osez|prudence|mieux)\b", re.I)


def nettoyer_texte(texte: str) -> str:
    """Harmonise la ponctuation et supprime les doubles espaces ou chevrons bruts."""
    t = (texte or "").strip()
    t = re.sub(r"<{2,}\s*", "« ", t)
    t = re.sub(r"\s*>{2,}", " »", t)
    t = re.sub(r"\s+([,;!?])", r"\1", t)
    t = re.sub(r"(?<!\s)\s*:\s*", " : ", t)
    t = re.sub(r"\s{2,}", " ", t)
    t = re.sub(r"«\s+", "«\u00a0", t)
    t = re.sub(r"\s+»", "\u00a0»", t)
    return t.strip()


def reduire(n: int, garder_maitres: bool = False) -> int:
    """Somme des chiffres jusqu'à un chiffre. Avec garder_maitres, 11, 22 et 33 sont conservés."""
    while n > 9 and not (garder_maitres and n in MAITRES):
        n = sum(int(c) for c in str(n))
    return n


def annee_universelle() -> dict:
    """Double portée de l'année : nombre maître (11) et réduction (2), lus ensemble."""
    somme = sum(int(c) for c in str(ANNEE))
    maitre = reduire(somme, garder_maitres=True)
    return {"maitre": maitre, "reduit": reduire(maitre)}


UNIVERSELLE = annee_universelle()


def lettres(nom: str) -> str:
    nom = nom.replace("œ", "oe").replace("Œ", "OE").replace("æ", "ae").replace("Æ", "AE")
    return re.sub(r"[^a-z]", "", norm(nom))


def nombres_nom(nom: str) -> dict:
    l = lettres(nom)
    if len(l) < 2:
        raise ValueError("Nom trop court pour le calcul.")
    return {
        "expression": reduire(sum(VALEURS[c] for c in l), True),
        "ame": reduire(sum(VALEURS[c] for c in l if c in VOYELLES), True),
        "intime": reduire(sum(VALEURS[c] for c in l if c not in VOYELLES), True),
    }


def annee_personnelle(date: str) -> dict:
    """Année personnelle en double lecture : somme des chiffres du jour, du mois et de 2027.
    Le nombre maître (11, 22, 33) est conservé s'il apparaît, puis réduit à 1-9."""
    _, mois, jour = date.split("-")
    total = sum(int(c) for c in jour + mois + str(ANNEE))
    maitre = reduire(total, garder_maitres=True)
    return {"maitre": maitre, "reduit": reduire(maitre)}


def score(f: dict, regs: list) -> int:
    return sum(2 for r in regs if r in f.get("registres", []))


def tendances_nom(doc: dict, regs: list, graine: str) -> dict:
    rnd = random.Random(graine)
    out = {}
    for dom in DOMS:
        pool = [f for f in doc["domaines"][dom] if not f["planetes"]]
        if len(pool) < NB_PHRASES_PAR_DOMAINE:
            raise RuntimeError(
                f"{doc['mois']} {dom} : {len(pool)} fragments génériques ({NB_PHRASES_PAR_DOMAINE} requis)."
            )
        rnd.shuffle(pool)
        pool.sort(key=lambda f: -score(f, regs))
        out[dom] = [nettoyer_texte(f["texte"]) for f in pool[:NB_PHRASES_PAR_DOMAINE]]
    return out


def deduplicater_conseils(conseils: list, tendances: dict) -> list:
    """Évite les doublons exacts ou quasi identiques aux phrases déjà affichées dans les tendances."""
    deja_vus = {
        norm(phrase)
        for phrases in tendances.values()
        for phrase in phrases
    }
    resultat = []
    for c in conseils:
        texte_propre = nettoyer_texte(c.get("texte", ""))
        cle = norm(texte_propre)
        if not texte_propre or cle in deja_vus:
            continue
        deja_vus.add(cle)
        resultat.append({
            "domaine": c.get("domaine", ""),
            "texte": texte_propre,
            "valide": bool(c.get("valide", False)),
        })
    return resultat


def conseils_nom(doc: dict, regs: list, graine: str) -> list:
    rnd = random.Random(graine)
    out = []
    for dom in DOMS:
        pool = [f for f in doc["domaines"][dom] if not f["planetes"]
                and (est_conseil(f["texte"]) or LARGE.search(norm(f["texte"])))]
        rnd.shuffle(pool)
        pool.sort(key=lambda f: -score(f, regs))
        for f in pool[:1]:
            out.append({"domaine": LIBELLES[dom], "texte": f["texte"], "valide": f["texte"] in VALIDES})
    return publiable(out)


def rapport(entree: dict) -> dict:
    nom = (entree.get("nom") or "").strip()
    if len(lettres(nom)) < 2:
        raise ValueError("Nom invalide.")
    date = entree.get("date_naissance") or None
    signe = entree.get("signe") or None
    nb = nombres_nom(nom)
    graine = nom.lower()

    if date:
        if signe not in SIGNES:
            raise ValueError(f"Signe inconnu : {signe}")
        apd = annee_personnelle(date)
        mode, cycle = "date", "personnel"
        ap = apd["reduit"]                      # déjà à un chiffre
        element = ELEMENT[signe]
    else:
        # Sans date : cycle universel, lu en double (11 maître, réduit à 2).
        apd = dict(UNIVERSELLE)
        mode, cycle = "nom", "universel"
        ap = UNIVERSELLE["reduit"]
        signe, element = None, None

    mois_sortie = []
    for m in range(1, 13):
        id_mois = f"2027-{m:02d}"
        with open(os.path.join(BANQUES, f"{id_mois}.json"), encoding="utf-8") as f:
            doc = json.load(f)
        mp = reduire(ap + m)                    # mois personnel à un chiffre
        if mode == "date":
            profil = {"annee_personnelle": ap, "mois_personnel": mp, "date_naissance": date,
                      "nombre_nom": nb["expression"]}
            tendances_brutes = assembler(doc, signe, NB_PHRASES_PAR_DOMAINE, m, profil)
            tendances = {
                dom: [nettoyer_texte(t) for t in phrases[:NB_PHRASES_PAR_DOMAINE]]
                for dom, phrases in tendances_brutes.items()
            }
            conseils_bruts = publiable(conseils_mensuels(doc, signe, profil))
        else:
            regs = [registre_du_nombre(mp), registre_du_nombre(reduire(nb["expression"]))]
            tendances = tendances_nom(doc, regs, f"nom|{graine}|{m}")
            conseils_bruts = conseils_nom(doc, regs, f"conseil|{graine}|{m}")

        conseils = deduplicater_conseils(conseils_bruts, tendances)
        mois_sortie.append({
            "mois": id_mois, "libelle_cycle": cycle, "annee_personnelle": ap, "mois_personnel": mp,
            "ciel": nettoyer_texte(doc.get("ciel", "")),
            "tonalite": nettoyer_texte(doc.get("tonalite", "")),
            "tendances": tendances, "conseils": conseils,
        })

    profil_dict = {
        "nom": nom, "mode": mode, "signe": signe, "libelle_cycle": cycle,
        "annee_personnelle": ap,
        "annee_personnelle_maitre": apd["maitre"],
        "annee_universelle": dict(UNIVERSELLE),
        "nombre_expression": nb["expression"], "nombre_ame": nb["ame"], "nombre_intime": nb["intime"],
    }
    synthese_signe = None
    if date:
        try:
            profil_dict["spirituel"] = analyser_profil_spirituel(date)
        except Exception as e:
            print(f"rapport_2027 : profil spirituel ignoré ({e})", file=sys.stderr)
        try:
            with open(os.path.join(SIGNES_DIR, f"{signe}.json"), encoding="utf-8") as f:
                synthese_signe = json.load(f)
        except Exception as e:
            print(f"rapport_2027 : synthèse signe ignorée ({e})", file=sys.stderr)

    revelation_texte = [nettoyer_texte(p) for p in revelation(ap, nb["expression"], nb["ame"], element, UNIVERSELLE)]

    return {
        "profil": profil_dict,
        "revelation": revelation_texte,
        "synthese_signe": synthese_signe,
        "mois": mois_sortie,
    }


if __name__ == "__main__":
    try:
        json.dump(rapport(json.load(sys.stdin)), sys.stdout, ensure_ascii=False)
    except Exception as e:
        print(f"rapport_2027 : {e}", file=sys.stderr)
        sys.exit(1)
