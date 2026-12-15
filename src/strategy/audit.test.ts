/**
 * Audit COMPLET des tableaux (lent : lancé seulement avec `npm run audit:strategy`).
 * Compare chaque case du tableau publié à la meilleure action calculée et
 * affiche la liste des désaccords avec l'écart d'EV. Il n'échoue pas : c'est
 * un rapport à lire (les désaccords minuscules, < 0,1 %, sont des effets de
 * composition connus).
 */
import { describe, it } from 'vitest';
import { UPCARDS, upCardLabel } from '../engine/cards.ts';
import { PRESETS, type Rules } from '../engine/rules.ts';
import type { Action } from '../engine/round.ts';
import { averagedEV, resolveCode, tableCode, type HandDesc } from './basicStrategy.ts';
import { TABLES, type StrategyTable } from './tables.ts';

const run = !!process.env.AUDIT;

function audit(table: StrategyTable, rules: Rules, surrender: boolean) {
  const rows: HandDesc[] = [];
  for (let t = 5; t <= 19; t++) rows.push({ kind: 'hard', total: t });
  for (let t = 13; t <= 20; t++) rows.push({ kind: 'soft', total: t });
  for (let v = 1; v <= 10; v++) rows.push({ kind: 'pair', total: v === 1 ? 12 : 2 * v, pairValue: v as never });
  const ctx = { canDouble: true, canSplit: true, canSurrender: surrender };
  const issues: string[] = [];
  for (const desc of rows) {
    for (const up of UPCARDS) {
      const ev = averagedEV(desc, up, rules);
      const want = resolveCode(tableCode(table, desc, up), ctx);
      let best: Action = 'stand';
      for (const [k, v] of Object.entries(ev) as [Action, number][]) if (v > ev[best]!) best = k;
      if (best !== want) {
        const label = desc.kind === 'pair' ? `paire ${desc.pairValue}` : `${desc.kind === 'soft' ? 'souple' : 'dur'} ${desc.total}`;
        const gap = ((ev[best]! - ev[want]!) * 100).toFixed(3);
        issues.push(`${label} vs ${upCardLabel(up)} : tableau=${want}, calcul=${best} (écart ${gap} %)`);
      }
    }
  }
  console.log(`\n=== ${table.label} : ${issues.length} désaccord(s) ===\n${issues.join('\n')}`);
}

describe.skipIf(!run)('audit complet', () => {
  it('carte cachée S17 (abandon permis)', () => audit(TABLES.HC_S17, { ...PRESETS['vegas-s17'].rules, doubleOn: 'any', surrender: 'late' }, true), 600_000);
  it('carte cachée H17 (abandon permis)', () => audit(TABLES.HC_H17, { ...PRESETS['vegas-h17'].rules, doubleOn: 'any', surrender: 'late' }, true), 600_000);
  it('ENHC S17', () => audit(TABLES.ENHC_S17, { ...PRESETS.fr.rules, doubleOn: 'any' }, false), 600_000);
});
