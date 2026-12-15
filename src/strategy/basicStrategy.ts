/**
 * Stratégie de base : quelle action jouer selon la main, la carte du dealer et
 * les règles de la table.
 *
 * 1. Si un tableau de référence publié correspond aux règles, on l'utilise.
 * 2. Sinon (règles « personnalisées » exotiques : 1-2 jeux, pas de double
 *    après split, ENHC + H17…), on calcule la meilleure action avec le
 *    calculateur exact (moyenne sur toutes les façons de faire ce total).
 */
import { handTotalFromValues, type CardValue, type UpCard } from '../engine/cards.ts';
import { doubleAllowedForTotal, type Rules } from '../engine/rules.ts';
import type { Action } from '../engine/round.ts';
import { analyze, fullShoe } from '../sim/exactEV.ts';
import { TABLES, type Code, type StrategyTable } from './tables.ts';

/** Description d'une main du point de vue de la stratégie. */
export type HandKind = 'hard' | 'soft' | 'pair';
export interface HandDesc {
  kind: HandKind;
  /** Total (pour une paire : total de la paire, ex. 16 pour 8-8, 12 pour A-A). */
  total: number;
  /** Valeur de la carte pour une paire (1 = As). */
  pairValue?: CardValue;
}

/** Ce que le joueur a le droit de faire dans cette situation précise. */
export interface DecisionContext {
  canDouble: boolean;
  canSplit: boolean;
  canSurrender: boolean;
}

export function describeHand(values: readonly CardValue[], canSplit: boolean): HandDesc {
  if (canSplit && values.length === 2 && values[0] === values[1]) {
    const { total } = handTotalFromValues(values);
    return { kind: 'pair', total, pairValue: values[0]! };
  }
  const { total, soft } = handTotalFromValues(values);
  return { kind: soft ? 'soft' : 'hard', total };
}

/** Contexte « première décision » (2 cartes, rien encore joué) selon les règles. */
export function firstDecisionContext(values: readonly CardValue[], rules: Rules): DecisionContext {
  const { total, soft } = handTotalFromValues(values);
  return {
    canDouble: values.length === 2 && doubleAllowedForTotal(rules, total, soft),
    canSplit: values.length === 2 && values[0] === values[1],
    canSurrender: values.length === 2 && rules.surrender === 'late',
  };
}

/** Le tableau publié applicable à ces règles, ou null s'il faut calculer. */
export function tableFor(rules: Rules): StrategyTable | null {
  if (rules.decks < 4 || !rules.doubleAfterSplit) return null;
  const enhcAll = !rules.holeCard && rules.enhcLoseAll;
  if (enhcAll) {
    if (rules.dealerHitsSoft17 || rules.surrender !== 'none') return null;
    return TABLES.ENHC_S17;
  }
  // Règle américaine, ou ENHC « OBO » (mêmes décisions, sauf l'abandon).
  if (!rules.holeCard && rules.surrender !== 'none') return null;
  return rules.dealerHitsSoft17 ? TABLES.HC_H17 : TABLES.HC_S17;
}

/** Colonne d'une carte du dealer dans les tableaux (2 → 0, …, As → 9). */
export const col = (up: UpCard) => up - 2;

/** Code brut du tableau pour une main (sans tenir compte de ce qui est permis). */
export function tableCode(t: StrategyTable, desc: HandDesc, up: UpCard): Code {
  const c = col(up);
  if (desc.kind === 'pair') return t.pair[desc.pairValue!]![c]!;
  if (desc.kind === 'soft') {
    if (desc.total <= 12) return 'H'; // A-A non séparable
    return t.soft[Math.min(desc.total, 21)]![c]!;
  }
  if (desc.total <= 5) return 'H';
  return t.hard[Math.min(desc.total, 21)]![c]!;
}

/** Transforme un code de tableau en action, selon ce qui est permis. */
export function resolveCode(code: Code, ctx: DecisionContext): Action {
  switch (code) {
    case 'H':
      return 'hit';
    case 'S':
      return 'stand';
    case 'D':
      return ctx.canDouble ? 'double' : 'hit';
    case 'Ds':
      return ctx.canDouble ? 'double' : 'stand';
    case 'P':
      return 'split';
    case 'Rh':
      return ctx.canSurrender ? 'surrender' : 'hit';
    case 'Rs':
      return ctx.canSurrender ? 'surrender' : 'stand';
    case 'Rp':
      return ctx.canSurrender ? 'surrender' : 'split';
  }
}

/**
 * Combinaisons de 2 cartes représentatives d'une main, avec leur poids
 * (probabilité relative). Sert à calculer une stratégie « par total » comme
 * les tableaux publiés, au lieu d'une seule combinaison particulière.
 */
export function combosFor(desc: HandDesc, decks: number): { cards: CardValue[]; weight: number }[] {
  const shoe = fullShoe(decks);
  const w = (a: number, b: number) => (a === b ? shoe[a]! * (shoe[a]! - 1) : 2 * shoe[a]! * shoe[b]!);
  if (desc.kind === 'pair') return [{ cards: [desc.pairValue!, desc.pairValue!], weight: 1 }];
  if (desc.kind === 'soft') {
    const other = desc.total - 11;
    return [{ cards: [1, other as CardValue], weight: 1 }];
  }
  const out: { cards: CardValue[]; weight: number }[] = [];
  for (let a = 2; a <= 10; a++) {
    const b = desc.total - a;
    if (b <= a || b > 10) continue; // a < b : pas de paire, pas de doublon
    out.push({ cards: [a as CardValue, b as CardValue], weight: w(a, b) });
  }
  if (out.length === 0 && desc.total === 20) out.push({ cards: [10, 10], weight: 1 });
  if (out.length === 0 && desc.total === 4) out.push({ cards: [2, 2], weight: 1 });
  return out;
}

/** EV moyennes par action pour un total (moyenne pondérée sur les combinaisons). */
export function averagedEV(desc: HandDesc, up: UpCard, rules: Rules): Partial<Record<Action, number>> {
  const combos = combosFor(desc, rules.decks);
  const acc: Partial<Record<Action, number>> = {};
  let wsum = 0;
  for (const { cards, weight } of combos) {
    const a = analyze(cards, up, rules, { canSplit: desc.kind === 'pair' });
    for (const [k, v] of Object.entries(a.ev) as [Action, number][]) acc[k] = (acc[k] ?? 0) + weight * v;
    wsum += weight;
  }
  for (const k of Object.keys(acc) as Action[]) acc[k] = acc[k]! / wsum;
  return acc;
}

const computedCache = new Map<string, Action>();

function computedAction(desc: HandDesc, up: UpCard, rules: Rules, ctx: DecisionContext): Action {
  const key = `${JSON.stringify(rules)}|${desc.kind}${desc.total}${desc.pairValue ?? ''}|${up}|${+ctx.canDouble}${+ctx.canSplit}${+ctx.canSurrender}`;
  const hit = computedCache.get(key);
  if (hit) return hit;
  const ev = averagedEV(desc, up, rules);
  const allowed: Action[] = ['hit', 'stand'];
  if (ctx.canDouble) allowed.push('double');
  if (ctx.canSplit && desc.kind === 'pair') allowed.push('split');
  if (ctx.canSurrender) allowed.push('surrender');
  let best: Action = 'stand';
  for (const a of allowed) if (ev[a] !== undefined && ev[a]! > (ev[best] ?? -Infinity)) best = a;
  computedCache.set(key, best);
  return best;
}

/**
 * LA fonction centrale : la bonne décision de stratégie de base.
 * `values` = valeurs des cartes du joueur, `up` = carte du dealer.
 */
export function basicStrategy(values: readonly CardValue[], up: UpCard, rules: Rules, ctx: DecisionContext): Action {
  const desc = describeHand(values, ctx.canSplit);
  if (desc.total >= 21 && desc.kind !== 'pair') return 'stand';
  const table = tableFor(rules);
  if (table) return resolveCode(tableCode(table, desc, up), ctx);
  return computedAction(desc, up, rules, ctx);
}

/** L'assurance (sans compter les cartes) : toujours non. */
export function basicInsurance(): boolean {
  return false;
}
