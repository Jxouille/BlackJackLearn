/**
 * Comptage Hi-Lo.
 *
 * Idée : les petites cartes (2 à 6) aident le dealer, les grosses (10 et As)
 * aident le joueur (blackjacks payés 3:2, doubles qui rentrent, dealer qui
 * saute plus souvent). On suit donc ce qui est SORTI du sabot :
 *   2, 3, 4, 5, 6  → +1  (une petite carte de moins : bon pour nous)
 *   7, 8, 9        →  0
 *   10, V, D, R, As → −1 (une grosse carte de moins : mauvais pour nous)
 *
 * - Running count (compte courant) : la somme depuis le dernier mélange.
 * - True count (compte réel) : running count ÷ nombre de jeux RESTANT à
 *   distribuer. +6 avec 5 jeux restants ne vaut pas +6 avec 1 jeu restant.
 */
import { cardValue, type Card, type CardValue } from '../engine/cards.ts';

/** Étiquette Hi-Lo d'une valeur (1 = As). */
export function hiLoOfValue(v: CardValue): -1 | 0 | 1 {
  if (v >= 2 && v <= 6) return 1;
  if (v >= 7 && v <= 9) return 0;
  return -1;
}

export function hiLo(card: Card): -1 | 0 | 1 {
  return hiLoOfValue(cardValue(card));
}

export function runningCount(cards: readonly Card[]): number {
  let rc = 0;
  for (const c of cards) rc += hiLo(c);
  return rc;
}

/**
 * Jeux restants estimés « à l'œil » comme au casino : on regarde la hauteur du
 * bac de défausse et on arrondit au demi-jeu le plus proche (minimum ½).
 */
export function estimateDecksRemaining(totalDecks: number, cardsDealt: number): number {
  const exact = totalDecks - cardsDealt / 52;
  return Math.max(0.5, Math.round(exact * 2) / 2);
}

/** True count brut (non arrondi). */
export function trueCountRaw(rc: number, decksRemaining: number): number {
  return rc / Math.max(0.5, decksRemaining);
}

/**
 * True count « de table » : on tronque vers zéro (convention la plus courante
 * pour décider des mises et des écarts : +2,9 → +2 ; −1,5 → −1).
 */
export function trueCount(rc: number, decksRemaining: number): number {
  const t = Math.trunc(trueCountRaw(rc, decksRemaining));
  return t === 0 ? 0 : t; // évite « −0 »
}

/** Affichage signé : +3, 0, −2. */
export function fmtCount(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${-n}`;
  return '0';
}
