#!/usr/bin/env python3
"""Contrôle des données spirituelles 2027.

Vérifie :
- les noms Mêdji, conformes au manuscrit de référence et identiques dans les deux fichiers ;
- la couverture exacte des périodes Mêdji sur les 365 jours de 2027 ;
- la couverture exacte des périodes d'archanges (ni trou, ni chevauchement) ;
- la présence des sept jours, chacun avec un archange ;
- la correspondance des deux textes d'année universelle entre revelation.json et annee_universelle.json ;
- la structure de la révélation : blocs obligatoires présents, et nombre maximal de phrases dans le pire cas.

Ce contrôle porte sur la structure et la cohérence, pas sur le contenu rédactionnel.
Code de sortie 1 en cas d'erreur.
"""
import datetime
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
CONTENU = os.path.join(HERE, "..", "contenu", "2027")

NOMS_REFERENCE = {
    "01": "Gbè - Medji", "02": "Yèkou - Medji", "03": "Woli - Medji", "04": "Di - Medji",
    "05": "Losso - Medji", "06": "Winlin - Medji", "07": "Abla - Medji", "08": "Aklan - Medji",
    "09": "Guda - Medji", "10": "Sa - Medji", "11": "Ka - Medji", "12": "Troukpin - Medji",
    "13": "Tula - Medji", "14": "Lete - Medji", "15": "Tchè - Medji", "16": "Fu - Medji",
}
JOURS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"]
BLOCS_OBLIGATOIRES = ["intro", "cycle", "expression", "ame", "annee_universelle", "cloture"]
ANNEE = 2027


def charger(nom):
    with open(os.path.join(CONTENU, nom), encoding="utf-8") as f:
        return json.load(f)


def dans_periode(md, debut, fin):
    """Vrai si « MM-JJ » tombe dans [debut, fin] ; l'intervalle peut traverser le 31 décembre."""
    return (debut <= md <= fin) if debut <= fin else (md >= debut or md <= fin)


def jours_de_l_annee():
    jour = datetime.date(ANNEE, 1, 1)
    while jour.year == ANNEE:
        yield jour
        jour += datetime.timedelta(days=1)


def controler_noms(medji, periodes, erreurs):
    noms_medji = {m["numero"]: m["nom"] for m in medji}
    noms_periodes = {p["numero"]: p["nom"] for p in periodes}
    for num, nom_ref in NOMS_REFERENCE.items():
        if noms_medji.get(num) != nom_ref:
            erreurs.append(f"geomancie_medji.json : n°{num} = {noms_medji.get(num)!r}, attendu {nom_ref!r}")
        if noms_periodes.get(num) != nom_ref:
            erreurs.append(f"geomancie_periodes.json : n°{num} = {noms_periodes.get(num)!r}, attendu {nom_ref!r}")


def controler_periodes_medji(periodes, erreurs):
    for jour in jours_de_l_annee():
        md = jour.strftime("%m-%d")
        trouves = [
            s["numero"]
            for s in periodes
            for p in s["periodes"]
            if dans_periode(md, p["debut"], p["fin"])
        ]
        if len(trouves) != 1:
            erreurs.append(f"Période Mêdji : {md} couvert {len(trouves)} fois ({trouves})")


def controler_archanges(anges, erreurs):
    couverture = {}
    for a in anges:
        d = datetime.date.fromisoformat(a["debut"])
        fin = datetime.date.fromisoformat(a["fin"])
        while d <= fin:
            couverture[d] = couverture.get(d, 0) + 1
            d += datetime.timedelta(days=1)
    for jour in jours_de_l_annee():
        n = couverture.get(jour, 0)
        if n != 1:
            erreurs.append(f"Archanges : {jour.isoformat()} couvert {n} fois")


def controler_jours(jours, erreurs):
    for cle in JOURS:
        if cle not in jours or not jours[cle].get("archange", {}).get("nom"):
            erreurs.append(f"jours_naissance.json : jour ou archange manquant : {cle}")


def controler_revelation(revelation, annee, erreurs):
    blocs = {b["bloc"]: b for b in revelation["plan"]}

    for nom in BLOCS_OBLIGATOIRES:
        if nom not in blocs:
            erreurs.append(f"revelation.json : bloc « {nom} » absent")

    bloc_univ = blocs.get("annee_universelle")
    if bloc_univ is not None:
        for cle in ("maitre", "reduit"):
            if bloc_univ["phrases"].get(cle) != annee["lectures"][cle]["texte"]:
                erreurs.append(
                    f"Année universelle : texte « {cle} » différent entre revelation.json et annee_universelle.json"
                )

    # Pire cas : un bloc fournit au plus une phrase, sauf annee_universelle qui en fournit deux.
    # Le bloc element_solaire n'est présent qu'avec une date de naissance, il est donc inclus.
    pire_cas = 0
    for b in revelation["plan"]:
        if b["bloc"] == "annee_universelle":
            pire_cas += 2
        elif b["bloc"] in ("intro", "cloture"):
            pire_cas += 1
        else:
            pire_cas += 1
    maximum = revelation.get("phrases_max")
    if maximum is None:
        erreurs.append("revelation.json : phrases_max absent")
    elif pire_cas > maximum:
        erreurs.append(f"Révélation : {pire_cas} phrases possibles dans le pire cas, maximum {maximum}")


def main():
    erreurs = []
    medji = charger("geomancie_medji.json")["signes_medji"]
    periodes = charger("geomancie_periodes.json")["signes_medji"]
    jours = charger("jours_naissance.json")["jours"]
    anges = charger("anges_2027.json")["anges"]
    annee = charger("annee_universelle.json")
    revelation = charger("revelation.json")

    controler_noms(medji, periodes, erreurs)
    controler_periodes_medji(periodes, erreurs)
    controler_archanges(anges, erreurs)
    controler_jours(jours, erreurs)
    controler_revelation(revelation, annee, erreurs)

    for e in erreurs:
        print("ERREUR :", e)
    print(f"Contrôle spirituel 2027 : {len(erreurs)} erreur(s).")
    return 1 if erreurs else 0


if __name__ == "__main__":
    sys.exit(main())
