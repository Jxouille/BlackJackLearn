/** Choix de la prochaine situation à présenter en entraînement. */
import type { Rules } from '../engine/rules.ts';
import { randInt, type Rng } from '../engine/rng.ts';
import { familiesOf, type FamilyId } from '../strategy/principles.ts';
import { isMistake, priority, type CardState } from './leitner.ts';
import { allSituations, type Situation } from './situations.ts';

export type TrainingFilter = { kind: 'all' } | { kind: 'family'; family: FamilyId } | { kind: 'mistakes' };

export function candidates(rules: Rules, filter: TrainingFilter, cards: Record<string, CardState>): Situation[] {
  const all = allSituations(rules);
  switch (filter.kind) {
    case 'all':
      return all;
    case 'family':
      return all.filter((s) => familiesOf(s.row, s.up, rules).includes(filter.family));
    case 'mistakes':
      return all.filter((s) => isMistake(cards[s.key]));
  }
}

/** Tirage pondéré par la priorité Leitner (en évitant de reposer la même case 2 fois de suite). */
export function pickSituation(
  pool: Situation[],
  cards: Record<string, CardState>,
  now: number,
  rng: Rng,
  avoidKey?: string,
): Situation | null {
  if (pool.length === 0) return null;
  const list = pool.length > 1 && avoidKey ? pool.filter((s) => s.key !== avoidKey) : pool;
  const weights = list.map((s) => priority(cards[s.key], now));
  const total = weights.reduce((a, b) => a + b, 0);
  let x = rng() * total;
  for (let i = 0; i < list.length; i++) {
    x -= weights[i]!;
    if (x <= 0) return list[i]!;
  }
  return list[randInt(rng, list.length)]!;
}
