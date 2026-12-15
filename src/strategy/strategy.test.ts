/**
 * Tests de contrôle : sur les cases « sensibles », l'action du tableau publié
 * doit être celle de meilleure EV selon le calculateur exact.
 * Si l'un de ces tests échoue, NE PAS « corriger » le tableau en silence :
 * c'est un désaccord à examiner (tableau, règle ou calculateur).
 */
import { describe, it, expect } from 'vitest';
import type { UpCard } from '../engine/cards.ts';
import { PRESETS, type Rules } from '../engine/rules.ts';
import type { Action } from '../engine/round.ts';
import { averagedEV, basicStrategy, firstDecisionContext, resolveCode, tableCode, tableFor, type HandDesc } from './basicStrategy.ts';
import { TABLES } from './tables.ts';

// Règles de contrôle : double autorisé partout (pour tester les D du tableau).
const HC_S17: Rules = { ...PRESETS['vegas-s17'].rules, doubleOn: 'any' };
const HC_H17: Rules = { ...PRESETS['vegas-h17'].rules, doubleOn: 'any' };
const ENHC: Rules = { ...PRESETS.fr.rules, doubleOn: 'any' };

const H = (total: number): HandDesc => ({ kind: 'hard', total });
const S = (total: number): HandDesc => ({ kind: 'soft', total });
const P = (v: number): HandDesc => ({ kind: 'pair', total: v === 1 ? 12 : 2 * v, pairValue: v as never });

const FULL = { canDouble: true, canSplit: true, canSurrender: false };

function best(ev: Partial<Record<Action, number>>): Action {
  let b: Action = 'stand';
  for (const [k, v] of Object.entries(ev) as [Action, number][]) if (v > ev[b]!) b = k;
  return b;
}

const SENSITIVE: [string, HandDesc, UpCard][] = [
  ['12 vs 2', H(12), 2],
  ['12 vs 3', H(12), 3],
  ['12 vs 4', H(12), 4],
  ['11 vs 10', H(11), 10],
  ['11 vs As', H(11), 11],
  ['A-7 vs 9', S(18), 9],
  ['A-7 vs 10', S(18), 10],
  ['A-7 vs 2', S(18), 2],
  ['8-8 vs As', P(8), 11],
  ['8-8 vs 10', P(8), 10],
  ['16 vs 10', H(16), 10],
  ['13 vs 2', H(13), 2],
  ['9 vs 2', H(9), 2],
  ['10 vs 10', H(10), 10],
  ['A-A vs As', P(1), 11],
  ['9-9 vs 7', P(9), 7],
];

for (const [name, table, rules] of [
  ['carte cachée S17', TABLES.HC_S17, HC_S17],
  ['carte cachée H17', TABLES.HC_H17, HC_H17],
  ['ENHC S17 (France)', TABLES.ENHC_S17, ENHC],
] as const) {
  describe(`contrôle du tableau : ${name}`, () => {
    for (const [label, desc, up] of SENSITIVE) {
      it(label, () => {
        const ev = averagedEV(desc, up, rules);
        const expected = resolveCode(tableCode(table, desc, up), FULL);
        expect(best(ev), JSON.stringify(ev)).toBe(expected);
      });
    }
  });
}

describe('sélection du tableau et repli', () => {
  it('préréglage France → tableau ENHC', () => {
    expect(tableFor(PRESETS.fr.rules)?.id).toBe('enhc-s17');
  });
  it('France : 11 contre 10 → tirer ; 8-8 contre As → tirer ; A-A contre As → tirer', () => {
    const fr = PRESETS.fr.rules;
    expect(basicStrategy([6, 5], 10, fr, firstDecisionContext([6, 5], fr))).toBe('hit');
    expect(basicStrategy([8, 8], 11, fr, firstDecisionContext([8, 8], fr))).toBe('hit');
    expect(basicStrategy([1, 1], 11, fr, firstDecisionContext([1, 1], fr))).toBe('hit');
  });
  it('France : A-7 contre 4 → rester (double interdit sur main souple)', () => {
    const fr = PRESETS.fr.rules;
    expect(basicStrategy([1, 7], 4, fr, firstDecisionContext([1, 7], fr))).toBe('stand');
    expect(basicStrategy([1, 6], 4, fr, firstDecisionContext([1, 6], fr))).toBe('hit');
  });
  it('règles exotiques (2 jeux) → stratégie calculée cohérente', () => {
    const r: Rules = { ...HC_S17, decks: 2 };
    expect(tableFor(r)).toBeNull();
    expect(basicStrategy([10, 6], 10, r, firstDecisionContext([10, 6], r))).toBe('hit');
    expect(basicStrategy([10, 7], 10, r, firstDecisionContext([10, 7], r))).toBe('stand');
    expect(basicStrategy([6, 5], 6, r, firstDecisionContext([6, 5], r))).toBe('double');
  });
});
