#!/usr/bin/env python3
"""Arbitrages validés pour 2027 (données uniquement).

1. Rétrogradations de Mercure en juin : « entre le 11 et le 12 juin ».
2. Périodes Mêdji à double correspondance : ARBITRAGES ne contient que les signes arbitrés.
   Les autres signes à deux périodes (Taureau, Gémeaux, Lion, Scorpion, Sagittaire) gardent la source
   tant qu'ils ne sont pas ajoutés ici après décision éditoriale.
3. commun.json : éclipse pénombrale du 18 juillet 2027 (Capricorne).
4. Contrôle de couverture : aucun jour manquant, aucun jour attribué deux fois, pour chaque signe arbitré.

Les textes modifiés rendent les fichiers de validation non approuvés.
Usage : python3 scripts/appliquer_arbitrages_2027.py [--dry-run]
"""
import datetime
import glob
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CONTENU = os.path.join(HERE, "..", "contenu", "2027")
BANQUES = os.path.join(HERE, "..", "banks", "2027")
VALIDATIONS = os.path.join(HERE, "..", "validations")

# Formulations Mercure. L'ordre compte : la forme longue doit être remplacée avant les formes courtes.
REMPLACEMENTS_TEXTE = [
    ("du 11 ou 12 juin au 5 ou 6 juillet", "entre le 11 et le 12 juin, jusqu'au 5 ou 6 juillet"),
    ("à partir du 11 juin", "entre le 11 et le 12 juin"),
    ("du 11 ou 12 juin", "entre le 11 et le 12 juin"),
]

# Signes arbitrés. Clé : signe. Valeur : numéro Mêdji -> nouvelles bornes et libellé de moitié.
# Cancer : Gbè couvre les 15 premiers jours depuis le 21 juin ; Yèkou couvre le reste du signe (17 jours).
ARBITRAGES = {
    "cancer": {
        "01": {"debut": "06-21", "fin": "07-05", "moitie": "15 premiers jours"},
        "02": {"debut": "07-06", "fin": "07-22", "moitie": "17 derniers jours"},
    },
}

# Fenêtres astrologiques des signes (MM-JJ, 2027). Sert au contrôle de couverture.
FENETRES = {
    "cancer": ("06-21", "07-22"),
}

PARAGRAPHE_ECLIPSE = (
    "Au milieu de l'été, le 18 juillet, une éclipse pénombrale en Capricorne attire l'attention "
    "sur les engagements à long terme : avant de confirmer un projet durable, il est sage de vérifier "
    "ses appuis et ses échéances."
)
ENTREE_CALENDRIER = "18 juillet : éclipse pénombrale (Capricorne)"
ANCRE_CALENDRIER = "2 août : éclipse totale (Lion)"
ANCRE_PARAGRAPHE = "L'été est une phase charnière"


def charger(chemin):
    with open(chemin, encoding="utf-8") as f:
        return json.load(f)


def ecrire(chemin, donnees):
    with open(chemin, "w", encoding="utf-8") as f:
        json.dump(donnees, f, ensure_ascii=False, indent=2)
        f.write("\n")


def remplacer_textes(obj, compteur):
    """Parcourt récursivement le JSON et applique les remplacements Mercure aux chaînes."""
    if isinstance(obj, str):
        nouveau = obj
        for ancien, neuf in REMPLACEMENTS_TEXTE:
            if ancien in nouveau:
                compteur[0] += nouveau.count(ancien)
                nouveau = nouveau.replace(ancien, neuf)
        return nouveau
    if isinstance(obj, list):
        return [remplacer_textes(x, compteur) for x in obj]
    if isinstance(obj, dict):
        return {k: remplacer_textes(v, compteur) for k, v in obj.items()}
    return obj


def appliquer_formulation_mercure(dry):
    """Remplace la formulation Mercure dans les contenus, banques et validations."""
    modifies = []
    fichiers = (
        sorted(glob.glob(os.path.join(CONTENU, "**", "*.json"), recursive=True))
        + sorted(glob.glob(os.path.join(BANQUES, "**", "*.json"), recursive=True))
        + sorted(glob.glob(os.path.join(VALIDATIONS, "*.json")))
    )
    for chemin in fichiers:
        donnees = charger(chemin)
        compteur = [0]
        nouvelles = remplacer_textes(donnees, compteur)
        if compteur[0] == 0:
            continue
        if os.path.abspath(chemin).startswith(os.path.abspath(VALIDATIONS)) and "approuve" in nouvelles:
            nouvelles["approuve"] = False
        modifies.append((os.path.relpath(chemin, HERE), compteur[0]))
        if not dry:
            ecrire(chemin, nouvelles)
    return modifies


def jours(debut, fin):
    """Liste des jours 2027 (MM-JJ) entre deux bornes incluses, sans traversée du 31 décembre."""
    d = datetime.date(2027, int(debut[:2]), int(debut[3:]))
    f = datetime.date(2027, int(fin[:2]), int(fin[3:]))
    if d > f:
        raise ValueError(f"Intervalle traversant le 31 décembre non géré : {debut} – {fin}")
    out = []
    while d <= f:
        out.append(d.strftime("%m-%d"))
        d += datetime.timedelta(days=1)
    return out


def periodes_du_signe(donnees, signe):
    return [(s["numero"], p) for s in donnees["signes_medji"] for p in s["periodes"] if p["signe"] == signe]


def controler_couverture(donnees):
    """Renvoie la liste des anomalies pour les signes arbitrés."""
    erreurs = []
    for signe in ARBITRAGES:
        debut, fin = FENETRES[signe]
        attendus = set(jours(debut, fin))
        couverts = []
        for _, p in periodes_du_signe(donnees, signe):
            couverts += jours(p["debut"], p["fin"])
        doublons = len(couverts) - len(set(couverts))
        manquants = sorted(attendus - set(couverts))
        if doublons:
            erreurs.append(f"{signe} : {doublons} jour(s) attribués à deux Mêdji.")
        if manquants:
            erreurs.append(f"{signe} : jours sans Mêdji : {', '.join(manquants)}.")
    return erreurs


def appliquer_periodes(dry):
    chemin = os.path.join(CONTENU, "geomancie_periodes.json")
    donnees = charger(chemin)
    par_numero = {s["numero"]: s for s in donnees["signes_medji"]}

    for signe, par_mediji in ARBITRAGES.items():
        for numero, nouvelle in par_mediji.items():
            if numero not in par_numero:
                raise SystemExit(f"Mêdji {numero} absent de geomancie_periodes.json.")
            periodes = [p for p in par_numero[numero]["periodes"] if p["signe"] == signe]
            if len(periodes) != 1:
                raise SystemExit(f"Mêdji {numero} : période du signe {signe} introuvable ou ambiguë.")
            periodes[0].update(nouvelle)
        donnees["decoupage_des_signes"][signe] = " ; ".join(
            f"{v['moitie']} : {par_numero[n]['nom']} (du {v['debut']} au {v['fin']})"
            for n, v in par_mediji.items()
        )

    anomalies = controler_couverture(donnees)
    if anomalies:
        raise SystemExit("Couverture incorrecte, rien n'est écrit :\n  " + "\n  ".join(anomalies))

    if not dry:
        ecrire(chemin, donnees)

    chemin_medji = os.path.join(CONTENU, "geomancie_medji.json")
    medji = charger(chemin_medji)
    for signe, par_mediji in ARBITRAGES.items():
        for numero, nouvelle in par_mediji.items():
            for entree in medji["signes_medji"]:
                if entree["numero"] == numero:
                    for z in entree["signes_zodiacaux"]:
                        if z["signe"] == signe:
                            z["moitie"] = nouvelle["moitie"]
    if not dry:
        ecrire(chemin_medji, medji)


def signaler_doubles_non_arbitres():
    """Liste les signes à deux périodes qui ne figurent pas dans ARBITRAGES (lecture seule)."""
    donnees = charger(os.path.join(CONTENU, "geomancie_periodes.json"))
    signes = {}
    for s in donnees["signes_medji"]:
        for p in s["periodes"]:
            signes.setdefault(p["signe"], []).append((s["numero"], p))
    return [
        (signe, [f"{num} du {p['debut']} au {p['fin']}" for num, p in periodes])
        for signe, periodes in sorted(signes.items())
        if len(periodes) > 1 and signe not in ARBITRAGES
    ]


def ajouter_eclipse(dry):
    chemin = os.path.join(CONTENU, "commun.json")
    donnees = charger(chemin)
    section = next(s for s in donnees["sections"] if s["id"] == "grandes_tendances")

    if PARAGRAPHE_ECLIPSE not in section["paragraphes"]:
        idx = next(i for i, p in enumerate(section["paragraphes"]) if p.startswith(ANCRE_PARAGRAPHE))
        section["paragraphes"].insert(idx, PARAGRAPHE_ECLIPSE)

    calendrier = section["calendrier_transits"]
    if ENTREE_CALENDRIER not in calendrier:
        calendrier.insert(calendrier.index(ANCRE_CALENDRIER), ENTREE_CALENDRIER)

    if not dry:
        ecrire(chemin, donnees)


def main():
    dry = "--dry-run" in sys.argv

    modifies = appliquer_formulation_mercure(dry)
    appliquer_periodes(dry)
    ajouter_eclipse(dry)

    print(f"Fichiers avec formulation Mercure corrigée : {len(modifies)}")
    for chemin, nb in modifies:
        print(f"  {chemin} ({nb} occurrence(s))")
    for signe in ARBITRAGES:
        print(f"Arbitré : {signe} → " + " ; ".join(
            f"{k} {v['moitie']} (du {v['debut']} au {v['fin']})" for k, v in ARBITRAGES[signe].items()))
    print("commun.json : éclipse pénombrale du 18 juillet ajoutée.")

    non_arbitres = signaler_doubles_non_arbitres()
    if non_arbitres:
        print("Signes à double période non arbitrés (source conservée) :")
        for signe, detail in non_arbitres:
            print(f"  {signe} : " + " | ".join(detail))

    if modifies:
        print("Des textes validés ont changé : relecture_2027.json et relecture_annuel_2027.json sont à approuve=false.")
        print("Revalidation nécessaire avant production.")
    if dry:
        print("Mode simulation : aucun fichier écrit.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
