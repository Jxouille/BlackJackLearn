import { describe, expect, it } from 'vitest';
import { PRESETS } from '../engine/rules.ts';
import { computeIndex, DEVIATION_SPECS, FR_INDICES, compositionAtTC, deviationAction, deviationsFor } from './deviations.ts';
import { hiLoOfValue } from '../counting/hilo.ts';
import type { CardValue } from '../engine/cards.ts';

const PRINT = process.env.PRINT === '1';
const AUDIT = process.env.AUDIT === '1';

describe('écarts de stratégie', () => {
  it('le sabot fabriqué a bien le true count demandé', () => {
    for (const tc of [-4, 0, 3, 7]) {
      const c = compositionAtTC(tc, 3);
      const full = 52 * 3;
      const total = c.reduce((a, b) => a + b, 0);
      expect(total).toBeCloseTo(full, 9);
      // running count des cartes sorties = −(somme des étiquettes de ce qui reste, écart au neutre)
      let rest = 0;
      for (let v = 1; v <= 10; v++) rest += hiLoOfValue(v as CardValue) * c[v]!;
      expect(-rest / 3).toBeCloseTo(tc, 9);
    }
  });

  it.runIf(PRINT)('affiche les indices calculés', () => {
    const rows: string[] = [];
    for (const s of DEVIATION_SPECS) {
      const t0 = Date.now();
      const fr = computeIndex(s, PRESETS.fr.rules);
      const us = computeIndex(s, PRESETS['vegas-s17'].rules);
      rows.push(`${s.id.padEnd(6)} publié ${String(s.published ?? '-').padStart(3)} | calc US ${String(us).padStart(4)} | calc FR ${String(fr).padStart(4)} (${Date.now() - t0} ms)`);
    }
    console.log(rows.join('\n'));
  }, 600_000);

  it('notre méthode retrouve les indices publiés (règle américaine, à ±1 près)', () => {
    // Les écarts rapides à calculer ; l'audit complet : AUDIT=1 npm run audit:strategy (ou PRINT=1).
    for (const id of ['ins', '16v10', '15v10', '16v9', 'TTv6']) {
      const s = DEVIATION_SPECS.find((d) => d.id === id)!;
      const us = computeIndex(s, PRESETS['vegas-s17'].rules);
      expect(us, id).not.toBeNull();
      expect(Math.abs(us! - s.published!), id).toBeLessThanOrEqual(1);
    }
  }, 120_000);

  it('les indices figés pour la France sont ceux du calculateur', () => {
    const ids = AUDIT ? DEVIATION_SPECS.map((d) => d.id) : ['ins', '16v10', '15v10', '16v9', '11v10', '10v10'];
    for (const id of ids) {
      const s = DEVIATION_SPECS.find((d) => d.id === id)!;
      expect(FR_INDICES[id], id).toBe(computeIndex(s, PRESETS.fr.rules));
    }
  }, 600_000);

  it('deviationsFor : au compte 0, on joue toujours la stratégie de base', () => {
    const fr = deviationsFor(PRESETS.fr.rules)!;
    expect(fr.find((d) => d.id === '10v10')).toBeUndefined();
    for (const d of fr) expect(deviationAction(d, 0), d.id).toBe(d.basic);
    const ins = fr.find((d) => d.id === 'ins')!;
    expect(deviationAction(ins, 3)).toBe('insurance');
    expect(deviationAction(ins, 2)).toBe('no-insurance');
    const d12v4 = fr.find((d) => d.id === '12v4')!;
    expect(deviationAction(d12v4, -1)).toBe('hit');
    expect(deviationsFor({ ...PRESETS.fr.rules, decks: 2 })).toBeNull();
    // La CSM ne change pas les indices (elle rend juste le compte inutile).
    expect(deviationsFor({ ...PRESETS.fr.rules, shuffle: 'csm' })).not.toBeNull();
  });
});
