/**
 * Simulation d'un compteur de cartes avec le vrai moteur de jeu.
 *
 * Le joueur simulé :
 *  - suit le running count Hi-Lo de toutes les cartes vues ;
 *  - calcule le true count avec le nombre EXACT de jeux restants (un humain
 *    estime au demi-jeu près : c'est un peu optimiste, on le dit) ;
 *  - mise selon une rampe ;
 *  - joue la stratégie de base + les écarts (si demandé), et l'assurance à +3.
 *
 * Sorties : avantage par true count, gain moyen et écart-type par main, et
 * l'échantillon des résultats pour estimer le risque de ruine.
 */
import { cardValue, upCardOf, type Card } from '../engine/cards.ts';
import type { Rules } from '../engine/rules.ts';
import { act, decideInsurance, legalActions, startRound, type Round } from '../engine/round.ts';
import { Shoe } from '../engine/shoe.ts';
import type { Rng } from '../engine/rng.ts';
import { basicStrategy } from '../strategy/basicStrategy.ts';
import { deviationsFor, matchDeviation, deviationAction, type Deviation } from '../strategy/deviations.ts';
import { hiLo, trueCount } from '../counting/hilo.ts';
import { unitsFor, type BetRamp } from '../counting/betting.ts';

export interface CountSimOptions {
  hands: number;
  ramp: BetRamp;
  /** Jouer les écarts de stratégie (sinon : stratégie de base pure). */
  deviations: boolean;
  rng: Rng;
}

export interface TCBucket {
  tc: number;
  n: number;
  /** Gain moyen par main à mise 1 (= avantage du joueur à ce compte). */
  edge: number;
  stdErr: number;
}

export interface CountSimResult {
  hands: number;
  /** Gain moyen par main, en unités. */
  mean: number;
  /** Écart-type par main, en unités. */
  sd: number;
  /** Mise moyenne, en unités. */
  avgBet: number;
  /** Gain ÷ total misé (l'« avantage » global du compteur). */
  edge: number;
  /** Avantage par true count (de −4 à +6, bornes regroupées). */
  byTC: TCBucket[];
  /** Part des mains jouées à chaque compte (même ordre que byTC). */
  share: number[];
  /** Résultat de chaque main, en unités (pour le risque de ruine). */
  results: Float32Array;
}

const TC_LO = -4;
const TC_HI = 6;

/** Joue une main avec base + écarts au true count `tc`. */
function playHand(r: Round, shoe: Shoe, tc: number, devs: Deviation[] | null): Round {
  while (r.phase === 'insurance') {
    const ins = devs?.find((d) => d.id === 'ins');
    r = decideInsurance(r, shoe, !!ins && deviationAction(ins, tc) === 'insurance');
  }
  while (r.phase === 'player') {
    const legal = legalActions(r);
    const h = r.hands[r.active]!;
    const values = h.cards.map(cardValue);
    const up = upCardOf(r.dealer[0]!);
    const ctx = {
      canDouble: legal.includes('double'),
      canSplit: legal.includes('split'),
      canSurrender: legal.includes('surrender'),
    };
    let action = basicStrategy(values, up, r.rules, ctx);
    if (devs) {
      const d = matchDeviation(devs, values, up, ctx);
      if (d) {
        const a = deviationAction(d, tc);
        if (a !== 'insurance' && a !== 'no-insurance' && legal.includes(a)) action = a;
      }
    }
    r = act(r, shoe, legal.includes(action) ? action : 'stand');
  }
  return r;
}

function seenCards(r: Round): Card[] {
  return [...r.dealer, ...r.hands.flatMap((h) => h.cards)];
}

export function simulateCounting(rules: Rules, opts: CountSimOptions): CountSimResult {
  const shoe = new Shoe({ decks: rules.decks, penetration: rules.penetration, mode: rules.shuffle, rng: opts.rng });
  const devs = opts.deviations ? deviationsFor(rules) : null;
  const nb = TC_HI - TC_LO + 1;
  const bSum = new Float64Array(nb);
  const bSq = new Float64Array(nb);
  const bN = new Float64Array(nb);
  const results = new Float32Array(opts.hands);
  let rc = 0;
  let sum = 0;
  let sumSq = 0;
  let wagered = 0;

  for (let i = 0; i < opts.hands; i++) {
    if (shoe.prepareRound()) rc = 0;
    const tc = trueCount(rc, shoe.remaining / 52);
    const units = unitsFor(opts.ramp, tc);
    // On joue à mise 1 puis on multiplie : le résultat ne dépend pas de la mise.
    let r = startRound(rules, shoe);
    // Les décisions se prennent avec le compte du début de main (simplification
    // courante ; un vrai compteur ajouterait les cartes déjà visibles).
    r = playHand(r, shoe, tc, devs);
    const net = r.outcome!.net;
    for (const c of seenCards(r)) rc += hiLo(c);

    const k = Math.max(TC_LO, Math.min(TC_HI, tc)) - TC_LO;
    bSum[k]! += net;
    bSq[k]! += net * net;
    bN[k]!++;

    const won = net * units;
    results[i] = won;
    sum += won;
    sumSq += won * won;
    wagered += units;
  }

  const mean = sum / opts.hands;
  const byTC: TCBucket[] = [];
  const share: number[] = [];
  for (let k = 0; k < nb; k++) {
    const n = bN[k]!;
    const m = n ? bSum[k]! / n : 0;
    const v = n ? bSq[k]! / n - m * m : 0;
    byTC.push({ tc: k + TC_LO, n, edge: m, stdErr: n ? Math.sqrt(v / n) : 0 });
    share.push(n / opts.hands);
  }
  return {
    hands: opts.hands,
    mean,
    sd: Math.sqrt(sumSq / opts.hands - mean * mean),
    avgBet: wagered / opts.hands,
    edge: sum / wagered,
    byTC,
    share,
    results,
  };
}

export interface RuinResult {
  /** Part des trajectoires tombées à zéro avant la fin. */
  ruin: number;
  /** Part des trajectoires qui finissent en perte. */
  losing: number;
  /** Quantiles de la bankroll finale (unités) : 5 %, 50 %, 95 %. */
  p5: number;
  p50: number;
  p95: number;
}

/**
 * Risque de ruine sur un horizon donné, par ré-échantillonnage des résultats
 * simulés (chaque main est tirée au hasard dans l'échantillon : on ignore la
 * corrélation entre mains d'un même sabot, ce qui sous-estime un peu la
 * variance).
 */
export function riskOfRuin(results: Float32Array, bankrollUnits: number, horizonHands: number, trials: number, rng: Rng): RuinResult {
  const n = results.length;
  let ruined = 0;
  let losing = 0;
  const finals: number[] = [];
  for (let t = 0; t < trials; t++) {
    let b = bankrollUnits;
    for (let h = 0; h < horizonHands; h++) {
      b += results[Math.floor(rng() * n)]!;
      if (b <= 0) break;
    }
    if (b <= 0) {
      ruined++;
      b = 0;
    }
    if (b < bankrollUnits) losing++;
    finals.push(b);
  }
  finals.sort((a, b) => a - b);
  const q = (p: number) => finals[Math.min(finals.length - 1, Math.floor(p * finals.length))]!;
  return { ruin: ruined / trials, losing: losing / trials, p5: q(0.05), p50: q(0.5), p95: q(0.95) };
}
