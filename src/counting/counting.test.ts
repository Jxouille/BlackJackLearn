import { describe, expect, it } from 'vitest';
import { estimateDecksRemaining, fmtCount, hiLoOfValue, runningCount, trueCount } from './hilo.ts';
import { RAMPS, rampById, rorFormula, unitsFor } from './betting.ts';
import { freshDeck } from '../engine/cards.ts';
import { PRESETS } from '../engine/rules.ts';
import { seededRng } from '../engine/rng.ts';
import { riskOfRuin, simulateCounting } from '../sim/countSim.ts';
import { combine, horizon, TC_STATS } from './tcStats.ts';

const PRINT = process.env.PRINT === '1';

describe('Hi-Lo', () => {
  it('étiquettes', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => hiLoOfValue(v as never))).toEqual([-1, 1, 1, 1, 1, 1, 0, 0, 0, -1]);
  });
  it('un jeu complet fait 0 (compte équilibré)', () => {
    expect(runningCount(freshDeck())).toBe(0);
  });
  it('true count et jeux restants', () => {
    expect(trueCount(6, 3)).toBe(2);
    expect(trueCount(7, 2)).toBe(3); // 3,5 → 3
    expect(trueCount(-3, 2)).toBe(-1); // −1,5 → −1
    expect(Object.is(trueCount(-1, 4), -0)).toBe(false);
    expect(estimateDecksRemaining(6, 52 * 2.3)).toBe(3.5);
    expect(estimateDecksRemaining(6, 52 * 5.9)).toBe(0.5);
    expect(fmtCount(3)).toBe('+3');
    expect(fmtCount(-2)).toBe('−2');
  });
});

describe('mises', () => {
  it('rampe classique', () => {
    const r = rampById('1-8');
    expect([-3, 0, 1, 2, 3, 4, 5, 9].map((tc) => unitsFor(r, tc))).toEqual([1, 1, 1, 2, 4, 6, 8, 8]);
    expect(RAMPS.length).toBeGreaterThan(2);
  });
  it('formule du risque de ruine', () => {
    expect(rorFormula(-0.01, 1.1, 100)).toBe(1);
    expect(rorFormula(0.02, 3, 200)).toBeCloseTo(Math.exp((-2 * 0.02 * 200) / 9), 9);
  });
});

describe('simulation du compteur (règles françaises)', () => {
  const rules = PRESETS.fr.rules;
  const N = PRINT ? 2_000_000 : 300_000;
  const res = simulateCounting(rules, { hands: N, ramp: rampById('1-8'), deviations: true, rng: seededRng(2026) });

  it.runIf(PRINT)('affiche les chiffres', () => {
    const pct = (x: number) => `${(x * 100).toFixed(2)} %`;
    console.log(
      [
        `mains ${N}, mise moyenne ${res.avgBet.toFixed(2)} u, gain/main ${res.mean.toFixed(4)} u, écart-type ${res.sd.toFixed(2)} u, avantage global ${pct(res.edge)}`,
        ...res.byTC.map((b, i) => `TC ${String(b.tc).padStart(3)} : ${pct(b.edge).padStart(9)} ± ${pct(2 * b.stdErr)}  (${pct(res.share[i]!)} des mains)`),
      ].join('\n'),
    );
  });

  it('l’avantage du joueur monte avec le true count', () => {
    // On regroupe les comptes pour avoir assez de mains : négatif (≤ −1) contre haut (≥ +2).
    const group = (keep: (tc: number) => boolean) => {
      let n = 0;
      let m = 0;
      let v = 0;
      for (const b of res.byTC) {
        if (!keep(b.tc) || !b.n) continue;
        n += b.n;
        m += b.edge * b.n;
        v += b.stdErr * b.stdErr * b.n * b.n;
      }
      return { edge: m / n, stdErr: Math.sqrt(v) / n };
    };
    const low = group((tc) => tc <= -1);
    const high = group((tc) => tc >= 2);
    expect(low.edge).toBeLessThan(0);
    // Différence nettement au-delà du bruit statistique (≈ 4 écarts-types attendus).
    expect(high.edge - low.edge).toBeGreaterThan(2 * Math.hypot(high.stdErr, low.stdErr));
  });

  it('avec une machine à mélange continu, le compte ne sert à rien : mise toujours minimale', () => {
    const csm = simulateCounting({ ...rules, shuffle: 'csm' }, { hands: 5000, ramp: rampById('1-8'), deviations: true, rng: seededRng(1) });
    expect(csm.avgBet).toBe(1);
  });

  it('risque de ruine : plus de bankroll → moins de ruine', () => {
    const small = riskOfRuin(res.results, 50, 5000, 300, seededRng(3));
    const big = riskOfRuin(res.results, 800, 5000, 300, seededRng(3));
    expect(big.ruin).toBeLessThanOrEqual(small.ruin);
    expect(small.ruin).toBeGreaterThan(0);
  });
});

describe('statistiques figées par true count', () => {
  it('concordent avec une nouvelle simulation (rampe 1-8, règles françaises)', () => {
    const frozen = combine(TC_STATS.bonne!, rampById('1-8'));
    const fresh = simulateCounting(PRESETS.fr.rules, { hands: 300_000, ramp: rampById('1-8'), deviations: true, rng: seededRng(77) });
    const se = fresh.sd / Math.sqrt(fresh.hands);
    expect(Math.abs(fresh.mean - frozen.mean)).toBeLessThan(4 * se);
    expect(fresh.avgBet).toBeCloseTo(frozen.avgBet, 1);
  }, 120_000);

  it('cohérence : CSM = mise plate, 6:5 bien pire, moins de ruine avec plus de bankroll', () => {
    const csm = combine(TC_STATS.csm!, rampById('1-12'));
    expect(csm.avgBet).toBe(1);
    expect(csm.edge).toBeLessThan(0);
    expect(combine(TC_STATS['65']!, rampById('1-8')).edge).toBeLessThan(-0.01);
    const good = combine(TC_STATS.bonne!, rampById('1-12'));
    const a = horizon(good, 6000, 50);
    const b = horizon(good, 6000, 500);
    expect(b.pRuin).toBeLessThan(a.pRuin);
    expect(a.pLoss).toBeGreaterThan(0.2);
  });
});
