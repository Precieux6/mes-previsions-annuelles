#!/usr/bin/env python3
"""Corrections déterministes des banques mensuelles 2027 (données, pas éditorial).

1. planetes : « mars » n'est retenu que si le texte nomme la planète Mars avec une majuscule
   (« 8 mars » est le mois). Les autres planètes nommées dans le texte sont ajoutées.
2. Coquilles validées : liste COQUILLES.
3. registres : recalculés avec tonalites_2027.registres_du_texte.
4. Quasi-doublons : signalés dans le rapport, jamais supprimés.
5. validations/relecture_2027.json : les textes corrigés remplacent les anciens. Comme ces textes
   étaient validés, approuve passe à false : une nouvelle approbation est nécessaire avant production.

Usage : python3 scripts/corriger_banques_2027.py [--dry-run]
"""
import difflib
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from tonalites_2027 import registres_du_texte  # noqa: E402

BANQUES = os.path.join(HERE, "..", "banks", "2027", "mensuel")
RELECTURE = os.path.join(HERE, "..", "validations", "relecture_2027.json")

# Noms de planètes tels qu'ils apparaissent dans les textes (majuscule obligatoire pour Mars).
PLANETES = {"Mars": "mars", "Mercure": "mercure", "Vénus": "venus", "Jupiter": "jupiter",
            "Saturne": "saturne", "Soleil": "soleil"}

# Coquilles relevées dans la revue. Ajouter ici toute correction validée.
COQUILLES = [
    ("se réparties", "se répartissent"),
    ("se différent après les fêtes", "se diffèrent après les fêtes"),
]

SEUIL_DOUBLON = 0.92


def planetes_nommees(texte: str) -> list:
    return sorted({v for nom, v in PLANETES.items() if re.search(rf"\b{nom}\b", texte)})


def corriger_fragment(f: dict) -> None:
    texte = f["texte"]
    for mauvais, bon in COQUILLES:
        texte = texte.replace(mauvais, bon)
    f["texte"] = texte
    f["planetes"] = planetes_nommees(texte)
    f["registres"] = registres_du_texte(texte)


def detecter_doublons(dom: str, frs: list) -> list:
    rapport = []
    for i in range(len(frs)):
        for j in range(i + 1, len(frs)):
            r = difflib.SequenceMatcher(None, frs[i]["texte"], frs[j]["texte"]).ratio()
            if r >= SEUIL_DOUBLON:
                rapport.append((dom, round(r, 3), frs[i]["texte"], frs[j]["texte"]))
    return rapport


def main() -> int:
    dry = "--dry-run" in sys.argv
    remplacements = {}
    modifies = 0
    doublons_total = []

    for path in sorted(glob.glob(os.path.join(BANQUES, "*.json"))):
        with open(path, encoding="utf-8") as f:
            doc = json.load(f)
        for dom, frs in doc["domaines"].items():
            for fr in frs:
                avant = (fr["texte"], fr.get("planetes"), fr.get("registres"))
                texte_initial = fr["texte"]
                corriger_fragment(fr)
                if fr["texte"] != texte_initial:
                    remplacements[texte_initial] = fr["texte"]
                if avant != (fr["texte"], fr["planetes"], fr["registres"]):
                    modifies += 1
            doublons_total += [(doc["mois"],) + d for d in detecter_doublons(dom, frs)]
        if not dry:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(doc, f, ensure_ascii=False, indent=2)
                f.write("\n")

    if remplacements:
        with open(RELECTURE, encoding="utf-8") as f:
            rel = json.load(f)
        rel["textes"] = [remplacements.get(t, t) for t in rel["textes"]]
        rel["approuve"] = False
        rel["a_revalider"] = sorted(set(remplacements.values()))
        if not dry:
            with open(RELECTURE, "w", encoding="utf-8") as f:
                json.dump(rel, f, ensure_ascii=False, indent=2)
                f.write("\n")

    print(f"Fragments modifiés (planètes, coquilles ou registres) : {modifies}")
    print(f"Textes corrigés (coquilles) : {len(remplacements)}")
    print(f"Quasi-doublons signalés (seuil {SEUIL_DOUBLON}) : {len(doublons_total)}")
    for mois, dom, ratio, a, b in doublons_total[:30]:
        print(f"  {mois} {dom} ({ratio}) :\n    - {a}\n    - {b}")
    if remplacements:
        print("relecture_2027.json : approuve=false. Revalidation nécessaire avant production.")
    if dry:
        print("Mode simulation : aucun fichier écrit.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
