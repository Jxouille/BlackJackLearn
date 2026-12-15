/**
 * Calcul EXACT (probabiliste) de l'espérance de gain (EV) de chaque action.
 *
 * Principe : on connaît la composition du sabot (combien de cartes de chaque
 * valeur il reste). On énumère toutes les suites de tirages possibles,
 * chacune pondérée par sa probabilité, en retirant les cartes au fur et à
 * mesure (calcul « dépendant de la composition », plus juste qu'un jeu infini).
 *
 * EV = gain moyen en mises : −0,25 veut dire « en moyenne tu perds un quart de
 * ta mise à chaque fois que tu joues cette main ainsi ».
 *
 * Approximations assumées (standard dans les calculateurs publiés) :
 *  - split : on calcule une main issue du split et on multiplie par 2 ;
 *    pas de re-split dans le calcul.
 *  - en règle américaine (peek), on suppose que le dealer n'a pas blackjack
 *    (sinon la main est déjà finie) : distribution du dealer renormalisée.
 */
import type { CardValue, UpCard } from '../engine/cards.ts';
import { doubleAllowedForTotal, type Rules } from '../engine/rules.ts';
import type { Action } from '../engine/round.ts';

/** comp[v] = nombre de cartes de valeur v restantes (v = 1..10, index 0 inutilisé). */
export type Composition = number[];

export function fullShoe(decks: number): Composition {
  const c = new Array<number>(11).fill(0);
  for (let v = 1; v <= 9; v++) c[v] = 4 * decks;
  c[10] = 16 * decks;
  return c;
}

export function removeCards(comp: Composition, values: readonly number[]): Composition {
  const c = [...comp];
  for (const v of values) {
    if (c[v]! <= 0) throw new Error(`Plus de carte ${v} dans le sabot`);
    c[v]!--;
  }
  return c;
}

const sum = (c: Composition) => c.reduce((a, b) => a + b, 0);

/**
 * Distribution finale du dealer.
 * Index 0..4 = total 17..21, 5 = sauté (bust), 6 = blackjack.
 */
export type DealerDist = Float64Array;
export const D_BUST = 5;
export const D_BJ = 6;

const dealerCache = new Map<string, DealerDist>();

/** Distribution du dealer qui montre `up` (1..10, As = 1) et tire depuis `comp`. */
export function dealerDistribution(comp: Composition, up: CardValue, h17: boolean): DealerDist {
  const key = `${h17 ? 1 : 0}|${up}|${comp.join(',')}`;
  const cached = dealerCache.get(key);
  if (cached) return cached;
  if (dealerCache.size > 200_000) dealerCache.clear();

  const c = [...comp];
  const memo = new Map<string, DealerDist>();

  // hard = total en comptant les As pour 1 ; n = nombre de cartes du dealer.
  const rec = (hard: number, ace: boolean, n: number): DealerDist => {
    const soft = ace && hard + 10 <= 21;
    const total = soft ? hard + 10 : hard;
    const out = new Float64Array(7);
    if (n === 2 && total === 21) {
      out[D_BJ] = 1;
      return out;
    }
    if (total > 21) {
      out[D_BUST] = 1;
      return out;
    }
    if (total > 17 || (total === 17 && !(soft && h17))) {
      out[total - 17] = 1;
      return out;
    }
    // Clé : les cartes restantes déterminent entièrement ce qui a été tiré.
    const k = c.join(',');
    const m = memo.get(k);
    if (m) return m;
    const N = sum(c);
    for (let v = 1; v <= 10; v++) {
      const cnt = c[v]!;
      if (cnt === 0) continue;
      const p = cnt / N;
      c[v]!--;
      const sub = rec(hard + v, ace || v === 1, n + 1);
      c[v]!++;
      for (let i = 0; i < 7; i++) out[i]! += p * sub[i]!;
    }
    memo.set(k, out);
    return out;
  };

  const dist = rec(up, up === 1, 1);
  dealerCache.set(key, dist);
  return dist;
}

/** Contexte de calcul : règles + façon de traiter le blackjack du dealer. */
interface Ctx {
  rules: Rules;
  up: CardValue;
  /**
   * 'peek' : on raisonne sachant que le dealer n'a pas blackjack (règle
   * américaine, ou ENHC « OBO » où les décisions sont les mêmes).
   * 'enhc' : pas de carte cachée, toutes mises perdues sur blackjack du dealer.
   */
  bjMode: 'peek' | 'enhc';
}

function dealerFor(ctx: Ctx, comp: Composition): DealerDist {
  const d = dealerDistribution(comp, ctx.up, ctx.rules.dealerHitsSoft17);
  if (ctx.bjMode === 'enhc') return d;
  const pNo = 1 - d[D_BJ]!;
  const out = new Float64Array(7);
  for (let i = 0; i < 6; i++) out[i] = d[i]! / pNo;
  return out;
}

/** EV de rester avec `total` (par mise). */
function standEV(ctx: Ctx, comp: Composition, total: number): number {
  if (total > 21) return -1;
  const d = dealerFor(ctx, comp);
  let ev = d[D_BUST]! - d[D_BJ]!; // dealer saute : +1 ; blackjack du dealer : −1
  for (let t = 17; t <= 21; t++) {
    const p = d[t - 17]!;
    if (total > t) ev += p;
    else if (total < t) ev -= p;
  }
  // Total < 17 : le dealer finit toujours à 17+ (ou saute), donc on perd si pas bust : déjà couvert.
  return ev;
}

const totalOf = (hard: number, ace: boolean) => (ace && hard + 10 <= 21 ? hard + 10 : hard);

/**
 * EV de la meilleure façon de continuer (tirer ou rester) à partir d'une main,
 * en supposant qu'on joue ensuite parfaitement.
 */
function hitOrStandEV(ctx: Ctx, comp: Composition, hard: number, ace: boolean): { stand: number; hit: number } {
  const memo = new Map<string, number>();
  const c = [...comp];

  const best = (h: number, a: boolean): number => {
    const t = totalOf(h, a);
    if (t > 21) return -1;
    const k = c.join(',');
    const m = memo.get(k);
    if (m !== undefined) return m;
    const s = standEV(ctx, c, t);
    const v = t >= 21 ? s : Math.max(s, hit(h, a));
    memo.set(k, v);
    return v;
  };
  const hit = (h: number, a: boolean): number => {
    const N = sum(c);
    let ev = 0;
    for (let v = 1; v <= 10; v++) {
      const cnt = c[v]!;
      if (cnt === 0) continue;
      c[v]!--;
      ev += (cnt / N) * best(h + v, a || v === 1);
      c[v]!++;
    }
    return ev;
  };

  const t = totalOf(hard, ace);
  return { stand: standEV(ctx, c, t), hit: t >= 21 ? -1 : hit(hard, ace) };
}

/** EV de doubler : une seule carte, mise × 2. */
function doubleEV(ctx: Ctx, comp: Composition, hard: number, ace: boolean): number {
  const N = sum(comp);
  const c = [...comp];
  let ev = 0;
  for (let v = 1; v <= 10; v++) {
    const cnt = c[v]!;
    if (cnt === 0) continue;
    c[v]!--;
    ev += (cnt / N) * standEV(ctx, c, totalOf(hard + v, ace || v === 1));
    c[v]!++;
  }
  return 2 * ev;
}

/** EV de séparer une paire de `pv` (approximation : 2 × une main, sans re-split). */
function splitEV(ctx: Ctx, comp: Composition, pv: CardValue): number {
  const rules = ctx.rules;
  const aces = pv === 1;
  // Le calcul d'une main : on retire l'autre carte de la paire (elle part dans l'autre main).
  const c = removeCards(comp, [pv]);
  const N = sum(c);
  let ev = 0;
  for (let v = 1; v <= 10; v++) {
    const cnt = c[v]!;
    if (cnt === 0) continue;
    const c2 = removeCards(c, [v]);
    const hard = pv + v;
    const ace = aces || v === 1;
    const t = totalOf(hard, ace);
    let best: number;
    if (aces && !rules.hitSplitAces) {
      best = standEV(ctx, c2, t); // une seule carte sur chaque As
    } else {
      const hs = hitOrStandEV(ctx, c2, hard, ace);
      best = Math.max(hs.stand, hs.hit);
      const soft = ace && hard + 10 <= 21;
      if (rules.doubleAfterSplit && doubleAllowedForTotal(rules, t, soft)) {
        best = Math.max(best, doubleEV(ctx, c2, hard, ace));
      }
    }
    ev += (cnt / N) * best;
  }
  return 2 * ev;
}

export interface Analysis {
  /** EV par action possible (en mises). */
  ev: Partial<Record<Action, number>>;
  /** Action de meilleure EV. */
  best: Action;
  /** Probabilité que le dealer saute (vu les cartes connues). */
  dealerBust: number;
  /** Probabilité que le dealer ait blackjack (ENHC : avant sa 2e carte). */
  dealerBlackjack: number;
}

export interface AnalyzeOptions {
  /** Main de départ en 2 cartes : double / split / abandon possibles. */
  firstDecision?: boolean;
  /** Le split est-il encore possible (nombre de mains max non atteint) ? */
  canSplit?: boolean;
  /** Composition du sabot (par défaut : sabot plein du nombre de jeux des règles). */
  shoe?: Composition;
}

/**
 * Analyse une décision : `player` = valeurs des cartes du joueur (1..10),
 * `upCard` = carte visible du dealer (2..11).
 */
export function analyze(player: CardValue[], upCard: UpCard, rules: Rules, opts: AnalyzeOptions = {}): Analysis {
  const up = (upCard === 11 ? 1 : upCard) as CardValue;
  const base = opts.shoe ?? fullShoe(rules.decks);
  const comp = removeCards(base, [...player, up]);
  const firstDecision = opts.firstDecision ?? player.length === 2;

  // En OBO (ENHC, mise initiale seulement), les décisions sont exactement celles
  // de la règle américaine : on calcule en « peek » puis on corrige l'EV affichée.
  const enhcAll = !rules.holeCard && rules.enhcLoseAll;
  const ctx: Ctx = { rules, up, bjMode: enhcAll ? 'enhc' : 'peek' };

  let hard = 0;
  let ace = false;
  for (const v of player) {
    hard += v;
    if (v === 1) ace = true;
  }
  const total = totalOf(hard, ace);
  const soft = ace && hard + 10 <= 21;

  const ev: Partial<Record<Action, number>> = {};
  const hs = hitOrStandEV(ctx, comp, hard, ace);
  ev.stand = hs.stand;
  if (total < 21) ev.hit = hs.hit;
  if (firstDecision && player.length === 2 && doubleAllowedForTotal(rules, total, soft)) {
    ev.double = doubleEV(ctx, comp, hard, ace);
  }
  if (firstDecision && player.length === 2 && player[0] === player[1] && (opts.canSplit ?? true)) {
    ev.split = splitEV(ctx, comp, player[0]!);
  }

  const raw = dealerDistribution(comp, up, rules.dealerHitsSoft17);
  const pBJ = raw[D_BJ]!;
  if (firstDecision && rules.surrender === 'late') {
    // Peek : on récupère la moitié. ENHC : l'abandon ne protège pas du blackjack du dealer.
    ev.surrender = enhcAll ? -0.5 * (1 - pBJ) - pBJ : -0.5;
  }

  // ENHC OBO : EV réelle = (pas de BJ dealer) × EV + (BJ dealer) × (−1 mise initiale).
  if (!rules.holeCard && !rules.enhcLoseAll) {
    for (const a of Object.keys(ev) as Action[]) ev[a] = (1 - pBJ) * ev[a]! - pBJ;
  }

  let best: Action = 'stand';
  for (const a of Object.keys(ev) as Action[]) if (ev[a]! > ev[best]! + 1e-12) best = a;

  const shown = dealerFor(ctx, comp);
  return { ev, best, dealerBust: shown[D_BUST]!, dealerBlackjack: rules.holeCard ? 0 : pBJ };
}

/** Probabilité de bust du dealer pour une carte visible (sabot plein), utile au coach. */
export function dealerBustChance(upCard: UpCard, rules: Rules): number {
  const up = (upCard === 11 ? 1 : upCard) as CardValue;
  const comp = removeCards(fullShoe(rules.decks), [up]);
  const d = dealerDistribution(comp, up, rules.dealerHitsSoft17);
  if (!rules.holeCard) return d[D_BUST]!;
  return d[D_BUST]! / (1 - d[D_BJ]!);
}

/** EV de l'assurance par unité assurée : paie 2:1 si la carte suivante vaut 10. */
export function insuranceEV(comp: Composition): number {
  const p10 = comp[10]! / sum(comp);
  return 3 * p10 - 1;
}
