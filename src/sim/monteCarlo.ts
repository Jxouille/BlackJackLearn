/**
 * Simulateur Monte-Carlo : on joue des milliers de mains au hasard avec le
 * vrai moteur, et on fait la moyenne des gains.
 *
 * Plus lent et moins précis que le calcul exact, mais indépendant de lui :
 * il sert à vérifier que les deux disent la même chose, et (en V3) à étudier
 * la variance, le comptage et le risque de ruine.
 */
import { cardFromValue, cardValue, freshDeck, upCardOf, type Card, type CardValue, type UpCard } from '../engine/cards.ts';
import type { Rules } from '../engine/rules.ts';
import { act, decideInsurance, legalActions, startRound, type Action, type Round } from '../engine/round.ts';
import { Shoe, shuffleInPlace, type CardSource } from '../engine/shoe.ts';
import type { Rng } from '../engine/rng.ts';
import { basicStrategy } from '../strategy/basicStrategy.ts';

export interface SimResult {
  /** Gain moyen par main (en mises). */
  mean: number;
  /** Erreur-type de la moyenne (±2 × stdErr ≈ intervalle de confiance à 95 %). */
  stdErr: number;
  n: number;
}

function stats(sum: number, sumSq: number, n: number): SimResult {
  const mean = sum / n;
  const variance = sumSq / n - mean * mean;
  return { mean, stdErr: Math.sqrt(variance / n), n };
}

/** Joue la main active avec la stratégie de base jusqu'à la fin. */
export function playOutWithBasic(r: Round, src: CardSource): Round {
  while (r.phase === 'insurance') r = decideInsurance(r, src, false);
  while (r.phase === 'player') {
    const legal = legalActions(r);
    const h = r.hands[r.active]!;
    const values = h.cards.map(cardValue);
    const action = basicStrategy(values, upCardOf(r.dealer[0]!), r.rules, {
      canDouble: legal.includes('double'),
      canSplit: legal.includes('split'),
      canSurrender: legal.includes('surrender'),
    });
    r = act(r, src, legal.includes(action) ? action : 'stand');
  }
  return r;
}

/** Sabot tiré au hasard, privé de cartes connues (pour simuler une situation précise). */
class RemainingShoe implements CardSource {
  private cards: Card[];
  private i = 0;
  constructor(decks: number, removed: CardValue[], rng: Rng) {
    const all: Card[] = [];
    for (let d = 0; d < decks; d++) all.push(...freshDeck());
    for (const v of removed) {
      const k = all.findIndex((c) => cardValue(c) === v);
      all.splice(k, 1);
    }
    this.cards = shuffleInPlace(all, rng);
  }
  draw(): Card {
    return this.cards[this.i++]!;
  }
}

/**
 * EV simulée d'une première action dans une situation donnée, la suite étant
 * jouée en stratégie de base. En règle américaine, on ne garde que les donnes
 * où le dealer n'a pas blackjack (comme le calcul exact).
 */
export function simulateAction(
  player: CardValue[],
  upCard: UpCard,
  action: Action,
  rules: Rules,
  n: number,
  rng: Rng,
): SimResult {
  const up = (upCard === 11 ? 1 : upCard) as CardValue;
  const noInsurance = { ...rules, insurance: false };
  let sum = 0;
  let sumSq = 0;
  let done = 0;
  while (done < n) {
    const rest = new RemainingShoe(rules.decks, [...player, up], rng);
    // Ordre de distribution du moteur : joueur, dealer, joueur, (carte cachée).
    const queue = [cardFromValue(player[0]!), cardFromValue(up), cardFromValue(player[1]!)];
    const src: CardSource = { draw: () => queue.shift() ?? rest.draw() };
    let r = startRound(noInsurance, src);
    if (r.phase === 'done') continue; // blackjack du dealer détecté au « peek »
    if (!legalActions(r).includes(action)) throw new Error(`Action ${action} impossible ici`);
    r = act(r, src, action);
    r = playOutWithBasic(r, src);
    const net = r.outcome!.net;
    sum += net;
    sumSq += net * net;
    done++;
  }
  return stats(sum, sumSq, n);
}

/** Avantage de la maison avec la stratégie de base parfaite (gain moyen par main). */
export function simulateHouseEdge(rules: Rules, hands: number, rng: Rng): SimResult {
  const shoe = new Shoe({ decks: rules.decks, penetration: rules.penetration, mode: rules.shuffle, rng });
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < hands; i++) {
    shoe.prepareRound();
    const r = playOutWithBasic(startRound(rules, shoe), shoe);
    const net = r.outcome!.net;
    sum += net;
    sumSq += net * net;
  }
  return stats(sum, sumSq, hands);
}
