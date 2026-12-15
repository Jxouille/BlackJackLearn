/**
 * Une « situation » = une case du carnet : une ligne (main) × une carte du dealer.
 * Les lignes regroupent les mains comme sur un tableau de stratégie :
 *   H8   = total dur 8 ou moins     H9..H16 = totaux durs
 *   H17  = total dur 17 ou plus     S13..S20 = A-2 .. A-9
 *   P1..P10 = paires (P1 = A-A)     INS = décision d'assurance (dealer montre un As)
 */
import { cardFromValue, UPCARDS, type Card, type CardValue, type Suit, type UpCard, SUITS } from '../engine/cards.ts';
import type { Rules } from '../engine/rules.ts';
import type { Action } from '../engine/round.ts';
import { randInt, type Rng } from '../engine/rng.ts';
import { basicStrategy, firstDecisionContext, tableFor } from '../strategy/basicStrategy.ts';

export type RowId = string;

export const HARD_ROWS: RowId[] = ['H8', 'H9', 'H10', 'H11', 'H12', 'H13', 'H14', 'H15', 'H16', 'H17'];
export const SOFT_ROWS: RowId[] = ['S13', 'S14', 'S15', 'S16', 'S17', 'S18', 'S19', 'S20'];
export const PAIR_ROWS: RowId[] = ['P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10', 'P1'];
export const ALL_ROWS = [...HARD_ROWS, ...SOFT_ROWS, ...PAIR_ROWS];

export function rowLabel(row: RowId): string {
  if (row === 'INS') return 'Assurance';
  const n = Number(row.slice(1));
  switch (row[0]) {
    case 'H':
      return n === 8 ? '8 ou –' : n === 17 ? '17 ou +' : String(n);
    case 'S':
      return `A-${n - 11}`;
    default:
      return n === 1 ? 'A-A' : n === 10 ? '10-10' : `${n}-${n}`;
  }
}

/** Libellé long (« 16 dur », « A-7 (18 souple) », « paire de 8 »). */
export function rowLongLabel(row: RowId): string {
  if (row === 'INS') return 'Assurance';
  const n = Number(row.slice(1));
  switch (row[0]) {
    case 'H':
      return n === 8 ? '8 ou moins' : n === 17 ? '17 ou plus' : `${n} dur`;
    case 'S':
      return `A-${n - 11} (${n} souple)`;
    default:
      return n === 1 ? 'paire d’As' : `paire de ${n}`;
  }
}

/** Identifiant de la stratégie active (les décisions dépendent des règles). */
export function strategyId(rules: Rules): string {
  const t = tableFor(rules);
  if (t) return `${t.id}${rules.doubleOn === 'any' ? '' : `-d${rules.doubleOn}`}${rules.surrender === 'late' ? '-ls' : ''}`;
  // Règles calculées : petite empreinte des règles.
  const s = JSON.stringify(rules);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `calc-${(h >>> 0).toString(36)}`;
}

export interface Situation {
  key: string;
  row: RowId;
  up: UpCard;
}

export function situationKey(rules: Rules, row: RowId, up: UpCard): string {
  return `${strategyId(rules)}|${row}|${up}`;
}

/** Toutes les cases du carnet pour ces règles (+ la case assurance si proposée). */
export function allSituations(rules: Rules): Situation[] {
  const out: Situation[] = [];
  for (const row of ALL_ROWS) for (const up of UPCARDS) out.push({ key: situationKey(rules, row, up), row, up });
  if (rules.insurance) out.push({ key: situationKey(rules, 'INS', 11), row: 'INS', up: 11 });
  return out;
}

/** Valeurs de cartes concrètes pour une ligne (tirées au hasard parmi les possibles). */
export function sampleValues(row: RowId, rng: Rng): CardValue[] {
  if (row === 'INS') {
    // Une main quelconque (pas de blackjack) face à un As.
    return sampleValues(HARD_ROWS[randInt(rng, HARD_ROWS.length)]!, rng);
  }
  const n = Number(row.slice(1));
  if (row[0] === 'P') return [n as CardValue, n as CardValue];
  if (row[0] === 'S') return [1, (n - 11) as CardValue];
  // Totaux durs : combinaison de 2 cartes différentes, sans As.
  const totals = n === 8 ? [5, 6, 7, 8] : n === 17 ? [17, 18, 19] : [n];
  const total = totals[randInt(rng, totals.length)]!;
  const combos: [number, number][] = [];
  for (let a = 2; a <= 10; a++) {
    const b = total - a;
    if (b > a && b <= 10) combos.push([a, b]);
  }
  const [a, b] = combos[randInt(rng, combos.length)]!;
  return rng() < 0.5 ? [a as CardValue, b as CardValue] : [b as CardValue, a as CardValue];
}

const TEN_RANKS = ['10', 'J', 'Q', 'K'] as const;
/** Transforme des valeurs en vraies cartes (couleurs et figures au hasard, pour l'affichage). */
export function toCards(values: CardValue[], rng: Rng): Card[] {
  return values.map((v) => {
    const suit: Suit = SUITS[randInt(rng, 4)]!;
    if (v === 10) return { rank: TEN_RANKS[randInt(rng, 4)]!, suit };
    return cardFromValue(v, suit);
  });
}

export function upCardToCard(up: UpCard, rng: Rng): Card {
  return toCards([(up === 11 ? 1 : up) as CardValue], rng)[0]!;
}

/** Ligne du carnet correspondant à une main de 2 cartes. */
export function rowOf(values: CardValue[]): RowId {
  const [a, b] = values as [CardValue, CardValue];
  if (values.length === 2 && a === b) return `P${a}`;
  const hasAce = values.includes(1);
  const hard = values.reduce<number>((s, v) => s + v, 0);
  if (hasAce && hard + 10 <= 21) return `S${hard + 10}`;
  if (hard <= 8) return 'H8';
  if (hard >= 17) return 'H17';
  return `H${hard}`;
}

/** La bonne action pour une situation (première décision, 2 cartes). */
export function correctAction(values: CardValue[], up: UpCard, rules: Rules): Action {
  return basicStrategy(values, up, rules, firstDecisionContext(values, rules));
}

/** Code « idéal » d'une case, pour le carnet (une main représentative). */
export function cellAction(row: RowId, up: UpCard, rules: Rules): Action | 'no-insurance' {
  if (row === 'INS') return 'no-insurance';
  const n = Number(row.slice(1));
  let values: CardValue[];
  if (row[0] === 'P') values = [n as CardValue, n as CardValue];
  else if (row[0] === 'S') values = [1, (n - 11) as CardValue];
  else if (n === 8) values = [3, 5];
  else if (n === 17) values = [10, 7];
  else values = n <= 11 ? [2, (n - 2) as CardValue] : [10, (n - 10) as CardValue];
  if (row[0] === 'H' && n === 10) values = [4, 6];
  if (row[0] === 'H' && n === 11) values = [5, 6];
  if (row[0] === 'H' && n === 9) values = [4, 5];
  return correctAction(values, up, rules);
}
