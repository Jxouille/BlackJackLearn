/**
 * Mises selon le compte (« bet ramp ») et chiffres honnêtes sur l'avantage.
 *
 * Le principe : on mise le minimum tant que le compte est neutre ou négatif
 * (la maison a l'avantage), et on augmente quand le true count monte (c'est
 * nous qui l'avons). Chaque point de true count vaut environ +0,5 % d'avantage.
 * En règles françaises (pas de carte cachée, toutes mises perdues sur
 * blackjack du dealer), on part d'environ −0,6 % : il faut un true count
 * d'environ +2 pour que le joueur passe devant.
 */

/** Une rampe : nombre d'unités misées selon le true count (tronqué). */
export interface BetRamp {
  id: string;
  label: string;
  /** units[i] = mise pour TC = i (i de 0 à la fin) ; au-delà, la dernière valeur. TC < 0 → units[0]. */
  units: number[];
}

export const RAMPS: BetRamp[] = [
  { id: 'plat', label: 'Mise fixe (sans compter)', units: [1] },
  { id: '1-4', label: 'Prudente 1 → 4', units: [1, 1, 2, 3, 4] },
  { id: '1-8', label: 'Classique 1 → 8', units: [1, 1, 2, 4, 6, 8] },
  { id: '1-12', label: 'Agressive 1 → 12', units: [1, 1, 3, 6, 9, 12] },
];

export const DEFAULT_RAMP = RAMPS[2]!;

export function rampById(id: string): BetRamp {
  return RAMPS.find((r) => r.id === id) ?? DEFAULT_RAMP;
}

/** Nombre d'unités à miser pour un true count. */
export function unitsFor(ramp: BetRamp, tc: number): number {
  if (tc <= 0) return ramp.units[0]!;
  return ramp.units[Math.min(tc, ramp.units.length - 1)]!;
}

/** Écart entre la plus petite et la plus grosse mise (« spread »). */
export function spreadOf(ramp: BetRamp): number {
  return Math.max(...ramp.units) / ramp.units[0]!;
}

/**
 * Risque de ruine « horizon infini » (formule classique, résultats supposés
 * gaussiens) : RoR = exp(−2 · μ · B / σ²), avec μ et σ par main, en unités,
 * B la bankroll en unités. Si μ ≤ 0, la ruine est certaine à long terme.
 */
export function rorFormula(meanPerHand: number, sdPerHand: number, bankrollUnits: number): number {
  if (meanPerHand <= 0) return 1;
  return Math.min(1, Math.exp((-2 * meanPerHand * bankrollUnits) / (sdPerHand * sdPerHand)));
}
