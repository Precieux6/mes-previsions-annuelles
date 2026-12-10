#!/usr/bin/env python3
"""Tonalités : classement des fragments par registre, et correspondance avec les nombres personnels 1 à 9.

Les mots-clés portent sur des mots entiers, après suppression des accents, pour éviter les faux positifs
(« tri » dans « astrologique », « jeu » dans « enjeu »). Un fragment peut porter plusieurs registres.
"""
import re
import unicodedata

REGISTRES = ["initiative", "coop", "expression", "structure", "changement",
             "foyer", "introspection", "realisation", "achevement"]

NOMBRE_VERS_REGISTRE = {1: "initiative", 2: "coop", 3: "expression", 4: "structure", 5: "changement",
                        6: "foyer", 7: "introspection", 8: "realisation", 9: "achevement"}

MOTS = {
    "initiative": r"\b(lancer|lance|lancement|initiative|premier pas|nouveau depart|oser|proposer|"
                  r"autonomie|prendre les devants|se lancer|intention)\b",
    "coop": r"\b(patience|ecoute|cooperation|partenariat|accord|equilibre|complicite|confiance|"
            r"compromis|alliance)\b",
    "expression": r"\b(exprimer|expression|creativite|creatif|parole|idee|joie|ecrire|partager|"
                  r"fete|talent)\b",
    "structure": r"\b(methode|organisation|organiser|rigueur|structure|planning|routine|budget|"
                 r"document|calendrier|priorite|priorites|liste)\b",
    "changement": r"\b(changement|mouvement|voyage|imprevu|decouverte|adapter|adaptation|nouveaute|transition)\b",
    "foyer": r"\b(foyer|famille|maison|proche|proches|soin|soins|aines|enfant|enfants|repas|logement)\b",
    "introspection": r"\b(reflexion|interiorite|etude|silence|repos|apprentissage|formation|calme|recul|intuition)\b",
    "realisation": r"\b(realisation|realisations|resultat|resultats|reconnaissance|objectif|objectifs|"
                   r"ambition|autorite|chiffre|chiffres|reussite|negociation)\b",
    "achevement": r"\b(bilan|bilans|achever|achevement|clore|cloture|trier|faire le point|archiver|solder|conclure)\b",
}

_MOTS_COMPILES = {reg: re.compile(motif) for reg, motif in MOTS.items()}


def norm(s: str) -> str:
    """Minuscules, sans accents, sans caractères hors ASCII (œ et æ sont d'abord transcrits)."""
    s = s.replace("œ", "oe").replace("Œ", "OE").replace("æ", "ae").replace("Æ", "AE")
    return unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()


def registres_du_texte(texte: str) -> list:
    n = norm(texte)
    return [r for r in REGISTRES if _MOTS_COMPILES[r].search(n)]


def reduire_nombre(n: int) -> int:
    """Réduit un nombre à un chiffre (11 -> 2, 22 -> 4, 33 -> 6), y compris les nombres maîtres."""
    while n > 9:
        n = sum(int(c) for c in str(n))
    return n


def registre_du_nombre(n: int) -> str:
    """Registre associé à un nombre personnel. Les nombres maîtres sont réduits avant la recherche."""
    return NOMBRE_VERS_REGISTRE[reduire_nombre(n)]
