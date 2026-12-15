/**
 * Cartes et calcul des totaux.
 *
 * Convention utilisée partout dans le projet pour la « valeur » d'une carte :
 *   1 = As, 2..9 = cartes chiffrées, 10 = 10/V/D/R.
 * Pour la carte visible du dealer on utilise 2..10 et 11 = As (plus lisible
 * dans les tableaux : colonnes 2, 3, …, 10, A).
 */

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;
export type Rank = (typeof RANKS)[number];

export const SUITS = ['S', 'H', 'D', 'C'] as const; // pique, cœur, carreau, trèfle
export type Suit = (typeof SUITS)[number];

export interface Card {
  rank: Rank;
  suit: Suit;
}

/** Valeur 1..10 (As = 1). */
export type CardValue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** Carte visible du dealer : 2..10, et 11 pour l'As. */
export type UpCard = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export const UPCARDS: readonly UpCard[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export function cardValue(card: Card): CardValue {
  switch (card.rank) {
    case 'A':
      return 1;
    case '10':
    case 'J':
    case 'Q':
    case 'K':
      return 10;
    default:
      return Number(card.rank) as CardValue;
  }
}

export function upCardOf(card: Card): UpCard {
  const v = cardValue(card);
  return (v === 1 ? 11 : v) as UpCard;
}

export function upCardLabel(up: UpCard): string {
  return up === 11 ? 'As' : String(up);
}

export interface HandTotal {
  /** Meilleur total (≤ 21 si possible). */
  total: number;
  /** Vrai si un As compte pour 11 dans ce total (main « souple »). */
  soft: boolean;
}

/**
 * Total d'une main. On compte d'abord tous les As pour 1 ; si la main contient
 * au moins un As et que +10 ne fait pas dépasser 21, un As compte pour 11 :
 * la main est alors « souple » (elle ne peut pas sauter en tirant une carte).
 */
export function handTotalFromValues(values: readonly number[]): HandTotal {
  let hard = 0;
  let hasAce = false;
  for (const v of values) {
    hard += v;
    if (v === 1) hasAce = true;
  }
  if (hasAce && hard + 10 <= 21) return { total: hard + 10, soft: true };
  return { total: hard, soft: false };
}

export function handTotal(cards: readonly Card[]): HandTotal {
  return handTotalFromValues(cards.map(cardValue));
}

export function isBlackjack(cards: readonly Card[]): boolean {
  return cards.length === 2 && handTotal(cards).total === 21;
}

export function isBust(cards: readonly Card[]): boolean {
  return handTotal(cards).total > 21;
}

/** Un jeu complet de 52 cartes. */
export function freshDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) for (const rank of RANKS) deck.push({ rank, suit });
  return deck;
}

/** Fabrique une carte à partir d'une valeur (pour tests et exercices). */
export function cardFromValue(v: CardValue, suit: Suit = 'S'): Card {
  const rank: Rank = v === 1 ? 'A' : v === 10 ? 'K' : (String(v) as Rank);
  return { rank, suit };
}
