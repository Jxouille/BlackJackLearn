import { describe, it, expect } from 'vitest';
import { PRESETS } from '../engine/rules.ts';
import { seededRng } from '../engine/rng.ts';
import { analyze, insuranceEV, fullShoe } from './exactEV.ts';
import { simulateAction, simulateHouseEdge } from './monteCarlo.ts';

describe('Monte-Carlo vs calcul exact', () => {
  // « Rester » ne dépend d'aucune décision ultérieure : les deux méthodes
  // doivent concorder à l'erreur statistique près.
  for (const [name, rules] of [
    ['carte cachée', PRESETS['vegas-s17'].rules],
    ['ENHC', PRESETS.fr.rules],
  ] as const) {
    it(`16 contre 10, rester (${name})`, () => {
      const exact = analyze([10, 6], 10, rules).ev.stand!;
      const sim = simulateAction([10, 6], 10, 'stand', rules, 40_000, seededRng(3));
      expect(Math.abs(sim.mean - exact)).toBeLessThan(4 * sim.stdErr);
    });
    it(`11 contre 6, doubler (${name})`, () => {
      const exact = analyze([6, 5], 6, rules).ev.double!;
      const sim = simulateAction([6, 5], 6, 'double', rules, 40_000, seededRng(4));
      expect(Math.abs(sim.mean - exact)).toBeLessThan(4 * sim.stdErr);
    });
  }
});

describe('honnêteté mathématique', () => {
  it("l'assurance coûte environ 7 % de la mise assurée (sabot plein)", () => {
    const comp = fullShoe(6);
    comp[1]!--; // l'As du dealer
    expect(insuranceEV(comp)).toBeCloseTo(-0.074, 2);
  });

  it('avec la stratégie de base, la maison garde un petit avantage (règles françaises)', () => {
    const r = simulateHouseEdge(PRESETS.fr.rules, 60_000, seededRng(11));
    // Avantage maison attendu autour de 0,5 % : on vérifie juste l'ordre de grandeur.
    expect(r.mean).toBeLessThan(0.02);
    expect(r.mean).toBeGreaterThan(-0.03);
  });
});
