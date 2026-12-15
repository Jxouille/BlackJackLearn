/** Fabrique une « question » d'entraînement à partir d'une case du carnet. */
import { cardValue, type Card, type CardValue, type UpCard } from '../engine/cards.ts';
import type { Rules } from '../engine/rules.ts';
import type { Rng } from '../engine/rng.ts';
import { correctAction, sampleValues, toCards, upCardToCard, type Situation } from '../learning/situations.ts';
import { explain, explainInsurance, type Explanation } from '../strategy/explain.ts';
import type { Choice } from './components/Coach.tsx';

export interface Question {
  sit: Situation;
  values: CardValue[];
  cards: Card[];
  up: UpCard;
  upCard: Card;
  /** Carte cachée du dealer (règle américaine), juste pour l'affichage. */
  hole: Card | null;
  insurance: boolean;
  correct: Choice;
  expl: Explanation;
}

export function makeQuestion(sit: Situation, rules: Rules, rng: Rng): Question {
  const insurance = sit.row === 'INS';
  let values = sampleValues(sit.row, rng);
  const cards = toCards(values, rng);
  values = cards.map(cardValue);
  const upCard = upCardToCard(sit.up, rng);
  const hole = rules.holeCard ? toCards([2], rng)[0]! : null; // jamais montrée
  const correct: Choice = insurance ? 'insurance-no' : correctAction(values, sit.up, rules);
  const expl = insurance ? explainInsurance() : explain(values, sit.up, rules, correct as never);
  return { sit, values, cards, up: sit.up, upCard, hole, insurance, correct, expl };
}

/** Points selon le nombre d'indices utilisés. */
export const POINTS = [10, 6, 3, 0];
