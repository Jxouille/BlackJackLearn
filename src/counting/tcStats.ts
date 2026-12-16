/**
 * Statistiques d'un compteur parfait, par true count, pour quelques types de
 * table (règles françaises). Calculées une fois par simulation (millions de
 * mains, voir tcStats.gen.test.ts) puis figées ici : l'app les recombine
 * instantanément avec n'importe quelle rampe de mise, même sur téléphone.
 *
 * Pour chaque true count (de −4 à +6, bornes regroupées) :
 *  - share : part des mains jouées à ce compte ;
 *  - mean  : gain moyen par main à mise 1 (l'avantage du joueur à ce compte) ;
 *  - m2    : moyenne du carré du gain (pour la variance).
 * Un test (counting.test.ts) vérifie ces valeurs contre une nouvelle simulation.
 */
import { PRESETS, type Rules } from '../engine/rules.ts';
import { unitsFor, type BetRamp } from './betting.ts';

export const TC_MIN = -4;
export const TC_MAX = 6;

export interface TableKind {
  id: string;
  label: string;
  rules: Rules;
}

export const TABLE_KINDS: TableKind[] = [
  { id: 'bonne', label: 'Bonne table française (3:2, sabot à la main, coupe aux ¾)', rules: PRESETS.fr.rules },
  { id: 'coupe', label: 'Carte de coupe à la moitié du sabot', rules: { ...PRESETS.fr.rules, penetration: 0.5 } },
  { id: '65', label: 'Blackjack payé 6:5', rules: { ...PRESETS.fr.rules, blackjackPays: 1.2 } },
  { id: 'csm', label: 'Machine à mélange continu', rules: { ...PRESETS.fr.rules, shuffle: 'csm' } },
];

export interface TCStats {
  hands: number;
  share: number[];
  mean: number[];
  m2: number[];
}

/** Valeurs figées (régénérer avec GEN=1, voir l'en-tête). */
export const TC_STATS: Record<string, TCStats> = {
  bonne: {
    hands: 6000000,
    share: [0.048468, 0.038402, 0.067573, 0.123326, 0.453786, 0.118784, 0.065538, 0.037144, 0.021204, 0.011914, 0.01386],
    mean: [-0.029181, -0.020335, -0.018016, -0.014079, -0.005661, 0.003362, 0.00681, 0.008294, 0.016946, 0.020732, 0.037117],
    m2: [1.30515, 1.26724, 1.25713, 1.25341, 1.23581, 1.22958, 1.21809, 1.2077, 1.23835, 1.32775, 1.30462],
  },
  coupe: {
    hands: 6000000,
    share: [0.013354, 0.023809, 0.057504, 0.129189, 0.564967, 0.121982, 0.054294, 0.02224, 0.008587, 0.002865, 0.001209],
    mean: [-0.022477, -0.023528, -0.01755, -0.015312, -0.005749, 0.004911, 0.006634, 0.010552, 0.007365, 0.012305, 0.024259],
    m2: [1.28929, 1.26832, 1.25778, 1.25319, 1.23649, 1.23044, 1.21946, 1.20961, 1.233, 1.32565, 1.31482],
  },
  '65': {
    hands: 6000000,
    share: [0.048646, 0.038571, 0.067836, 0.123615, 0.454061, 0.1184, 0.065265, 0.03691, 0.021056, 0.011863, 0.013778],
    mean: [-0.039854, -0.034063, -0.030115, -0.027037, -0.019019, -0.012562, -0.009392, -0.005604, -0.002679, 0.001891, 0.004831],
    m2: [1.28489, 1.24327, 1.22922, 1.22039, 1.19914, 1.17816, 1.16734, 1.15593, 1.14389, 1.14048, 1.10918],
  },
  csm: {
    hands: 6000000,
    share: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0],
    mean: [0, 0, 0, 0, -0.005589, 0, 0, 0, 0, 0, 0],
    m2: [0, 0, 0, 0, 1.23722, 0, 0, 0, 0, 0, 0],
  },
};

export interface RampOutcome {
  /** Gain moyen par main (unités). */
  mean: number;
  /** Écart-type par main (unités). */
  sd: number;
  /** Mise moyenne (unités). */
  avgBet: number;
  /** Gain ÷ total misé. */
  edge: number;
}

/** Combine les statistiques par compte avec une rampe de mise. */
export function combine(stats: TCStats, ramp: BetRamp): RampOutcome {
  let mean = 0;
  let m2 = 0;
  let bet = 0;
  stats.share.forEach((s, i) => {
    const u = unitsFor(ramp, i + TC_MIN);
    mean += s * u * stats.mean[i]!;
    m2 += s * u * u * stats.m2[i]!;
    bet += s * u;
  });
  return { mean, sd: Math.sqrt(m2 - mean * mean), avgBet: bet, edge: mean / bet };
}

/** Loi normale : fonction de répartition (approximation d'Abramowitz-Stegun, erreur < 1e-7). */
export function normCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp((-x * x) / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}

export interface Horizon {
  /** Gain espéré sur la durée (unités). */
  expected: number;
  /** Écart-type du résultat sur la durée (unités). */
  sd: number;
  /** Probabilité de finir en perte. */
  pLoss: number;
  /** Probabilité de perdre toute la bankroll avant la fin. */
  pRuin: number;
  /** Résultat « mauvais jour » : 1 fois sur 20, on fait pire que ça (unités). */
  bad5: number;
}

/**
 * Sur n mains, avec un gain par main de moyenne μ et d'écart-type σ, et une
 * bankroll B : approximation par un mouvement brownien (très bonne au-delà de
 * quelques centaines de mains). Ruine = toucher −B avant la fin (principe de
 * réflexion).
 */
export function horizon(o: RampOutcome, hands: number, bankrollUnits: number): Horizon {
  const mu = o.mean * hands;
  const s = o.sd * Math.sqrt(hands);
  const B = bankrollUnits;
  const drift = o.mean;
  const v = o.sd * o.sd;
  const reflect = Math.exp(Math.max(-700, Math.min(700, (-2 * drift * B) / v)));
  const pRuin = Math.min(1, normCdf((-B - mu) / s) + reflect * normCdf((-B + mu) / s));
  return {
    expected: mu,
    sd: s,
    pLoss: normCdf(-mu / s),
    pRuin,
    bad5: mu - 1.6449 * s,
  };
}
