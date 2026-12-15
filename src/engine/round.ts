/**
 * Déroulé d'une main de blackjack (un joueur contre le dealer).
 *
 * Machine à états pure : chaque fonction reçoit l'état courant et renvoie un
 * NOUVEL état (on ne modifie jamais l'ancien), ce qui colle bien à React.
 * La seule chose « impure » est la source de cartes (le sabot), passée en paramètre.
 *
 * Ordre de distribution :
 *   joueur, dealer (visible), joueur, puis
 *   - règle américaine (holeCard) : 2e carte du dealer face cachée tout de suite ;
 *   - ENHC (France) : le dealer ne reçoit sa 2e carte qu'à la fin du tour du joueur.
 */
import { handTotal, isBlackjack, cardValue, upCardOf, type Card } from './cards.ts';
import { doubleAllowedForTotal, type Rules } from './rules.ts';
import type { CardSource } from './shoe.ts';

export type Action = 'hit' | 'stand' | 'double' | 'split' | 'surrender';

export const ACTION_LABELS: Record<Action, string> = {
  hit: 'Tirer',
  stand: 'Rester',
  double: 'Doubler',
  split: 'Séparer',
  surrender: 'Abandonner',
};

export interface PlayerHand {
  cards: Card[];
  /** Mise sur cette main (doublée si `doubled`). */
  bet: number;
  doubled: boolean;
  /** Main issue d'un split (21 en 2 cartes n'y est pas un blackjack). */
  fromSplit: boolean;
  /** Main issue d'un split d'As. */
  splitAces: boolean;
  finished: boolean;
  surrendered: boolean;
}

export type Phase = 'insurance' | 'player' | 'done';

export type HandResult = 'blackjack' | 'win' | 'push' | 'lose' | 'bust' | 'surrender';

export interface HandOutcome {
  result: HandResult;
  /** Gain net en unités de mise (négatif = perte). */
  net: number;
}

export interface RoundOutcome {
  hands: HandOutcome[];
  insuranceNet: number;
  dealerBlackjack: boolean;
  dealerBust: boolean;
  dealerTotal: number;
  /** Gain net total de la main (mains + assurance). */
  net: number;
}

export interface Round {
  rules: Rules;
  baseBet: number;
  hands: PlayerHand[];
  /** Index de la main que le joueur est en train de jouer. */
  active: number;
  dealer: Card[];
  phase: Phase;
  insuranceBet: number;
  outcome?: RoundOutcome;
}

function newHand(cards: Card[], bet: number, fromSplit = false, splitAces = false): PlayerHand {
  return { cards, bet, doubled: false, fromSplit, splitAces, finished: false, surrendered: false };
}

const clone = (r: Round): Round => structuredClone(r);

/** Carte visible du dealer (2..10, 11 = As). */
export function dealerUpCard(r: Round) {
  return upCardOf(r.dealer[0]!);
}

/** Démarre une main : distribue les cartes initiales. */
export function startRound(rules: Rules, src: CardSource, bet = 1): Round {
  const p1 = src.draw();
  const d1 = src.draw();
  const p2 = src.draw();
  const dealer = [d1];
  if (rules.holeCard) dealer.push(src.draw());

  const r: Round = {
    rules,
    baseBet: bet,
    hands: [newHand([p1, p2], bet)],
    active: 0,
    dealer,
    phase: 'player',
    insuranceBet: 0,
  };

  // L'assurance est proposée quand le dealer montre un As.
  if (rules.insurance && cardValue(d1) === 1) {
    r.phase = 'insurance';
    return r;
  }
  return afterInsurance(r, src);
}

/** Le joueur prend (ou refuse) l'assurance : une demi-mise qui paie 2:1 si le dealer a blackjack. */
export function decideInsurance(round: Round, src: CardSource, take: boolean): Round {
  if (round.phase !== 'insurance') throw new Error("Pas de décision d'assurance en attente");
  const r = clone(round);
  r.insuranceBet = take ? r.baseBet / 2 : 0;
  r.phase = 'player';
  return afterInsurance(r, src);
}

function afterInsurance(r: Round, src: CardSource): Round {
  const up = dealerUpCard(r);
  // Règle américaine : le dealer vérifie tout de suite s'il a blackjack.
  if (r.rules.holeCard && (up === 11 || up === 10) && isBlackjack(r.dealer)) {
    return finishRound(r, src);
  }
  // Blackjack du joueur : sa main est terminée d'office.
  if (isBlackjack(r.hands[0]!.cards)) {
    r.hands[0]!.finished = true;
    return finishRound(r, src);
  }
  return r;
}

/** Actions autorisées pour la main active. */
export function legalActions(r: Round): Action[] {
  if (r.phase !== 'player') return [];
  const h = r.hands[r.active];
  if (!h || h.finished) return [];
  const rules = r.rules;
  const { total, soft } = handTotal(h.cards);
  const lockedAces = h.splitAces && !rules.hitSplitAces;
  const two = h.cards.length === 2;
  const actions: Action[] = [];

  if (!lockedAces && total < 21) actions.push('hit');
  actions.push('stand');
  if (two && !lockedAces && doubleAllowedForTotal(rules, total, soft) && (!h.fromSplit || rules.doubleAfterSplit)) {
    actions.push('double');
  }
  if (two && cardValue(h.cards[0]!) === cardValue(h.cards[1]!) && r.hands.length < rules.maxSplitHands) {
    const aces = cardValue(h.cards[0]!) === 1;
    if (!aces || !h.splitAces || rules.resplitAces) actions.push('split');
  }
  if (rules.surrender === 'late' && two && r.hands.length === 1 && !h.fromSplit) actions.push('surrender');
  return actions;
}

/** Applique une action du joueur sur la main active. */
export function act(round: Round, src: CardSource, action: Action): Round {
  if (!legalActions(round).includes(action)) {
    throw new Error(`Action interdite : ${action}`);
  }
  const r = clone(round);
  const h = r.hands[r.active]!;

  switch (action) {
    case 'hit': {
      h.cards.push(src.draw());
      // À 21 ou au-delà, la main s'arrête automatiquement.
      if (handTotal(h.cards).total >= 21) h.finished = true;
      break;
    }
    case 'stand':
      h.finished = true;
      break;
    case 'double':
      h.bet *= 2;
      h.doubled = true;
      h.cards.push(src.draw());
      h.finished = true;
      break;
    case 'surrender':
      h.surrendered = true;
      h.finished = true;
      break;
    case 'split': {
      const aces = cardValue(h.cards[0]!) === 1;
      const second = h.cards.pop()!;
      h.fromSplit = true;
      h.splitAces = aces;
      const other = newHand([second], h.bet, true, aces);
      r.hands.splice(r.active + 1, 0, other);
      // La main courante reçoit sa 2e carte tout de suite ; l'autre l'aura quand on y arrivera.
      h.cards.push(src.draw());
      settleSplitHandStart(r, h);
      break;
    }
  }
  return advance(r, src);
}

/** Après qu'une main issue d'un split a reçu sa 2e carte : As séparés bloqués, 21 auto. */
function settleSplitHandStart(r: Round, h: PlayerHand): void {
  if (h.splitAces && !r.rules.hitSplitAces) {
    // Exception : si on peut re-séparer des As et qu'on reçoit un nouvel As, on laisse décider.
    const canResplit =
      r.rules.resplitAces && cardValue(h.cards[1]!) === 1 && r.hands.length < r.rules.maxSplitHands;
    if (!canResplit) h.finished = true;
  }
  if (handTotal(h.cards).total === 21) h.finished = true;
}

/** Passe à la main suivante non terminée, ou au tour du dealer. */
function advance(r: Round, src: CardSource): Round {
  while (r.active < r.hands.length) {
    const h = r.hands[r.active]!;
    if (h.cards.length === 1) {
      h.cards.push(src.draw());
      settleSplitHandStart(r, h);
    }
    if (!h.finished) return r;
    r.active++;
  }
  return finishRound(r, src);
}

/** Le dealer joue (si nécessaire) puis on règle les mises. */
function finishRound(r: Round, src: CardSource): Round {
  const rules = r.rules;
  // ENHC : le dealer reçoit maintenant sa 2e carte.
  if (r.dealer.length === 1) r.dealer.push(src.draw());

  const dealerBJ = isBlackjack(r.dealer);
  const playerBJ = r.hands.length === 1 && isBlackjack(r.hands[0]!.cards);
  // Le dealer ne tire que s'il reste au moins une main « vivante » à battre.
  const someoneAlive = r.hands.some(
    (h) => !h.surrendered && handTotal(h.cards).total <= 21,
  );
  if (!dealerBJ && someoneAlive && !playerBJ) {
    for (;;) {
      const { total, soft } = handTotal(r.dealer);
      if (total < 17 || (total === 17 && soft && rules.dealerHitsSoft17)) r.dealer.push(src.draw());
      else break;
    }
  }

  r.outcome = settle(r);
  r.phase = 'done';
  return r;
}

/** Calcule les gains et pertes de chaque main. */
export function settle(r: Round): RoundOutcome {
  const rules = r.rules;
  const dealerBJ = isBlackjack(r.dealer);
  const { total: dealerTotal } = handTotal(r.dealer);
  const dealerBust = dealerTotal > 21;
  const single = r.hands.length === 1;

  let hands: HandOutcome[] = r.hands.map((h) => {
    const { total } = handTotal(h.cards);
    const playerBJ = single && !h.fromSplit && isBlackjack(h.cards);
    if (h.surrendered) {
      // En ENHC, l'abandon ne protège pas contre un blackjack du dealer
      // (interprétation prudente : la mise entière est perdue).
      if (dealerBJ && !rules.holeCard) return { result: 'lose', net: -h.bet };
      return { result: 'surrender', net: -h.bet / 2 };
    }
    if (dealerBJ) {
      if (playerBJ) return { result: 'push', net: 0 };
      return { result: 'lose', net: -h.bet };
    }
    if (total > 21) return { result: 'bust', net: -h.bet };
    if (playerBJ) return { result: 'blackjack', net: h.bet * rules.blackjackPays };
    if (dealerBust || total > dealerTotal) return { result: 'win', net: h.bet };
    if (total === dealerTotal) return { result: 'push', net: 0 };
    return { result: 'lose', net: -h.bet };
  });

  // ENHC « OBO » : face à un blackjack du dealer, on ne perd que la mise initiale.
  // (Simplification : la perte totale de la main est plafonnée à la mise de départ.)
  if (dealerBJ && !rules.holeCard && !rules.enhcLoseAll) {
    const playerBJ = single && isBlackjack(r.hands[0]!.cards);
    hands = hands.map((o, i) =>
      playerBJ ? o : i === 0 ? { result: 'lose', net: -r.baseBet } : { result: 'push', net: 0 },
    );
  }

  const insuranceNet = r.insuranceBet > 0 ? (dealerBJ ? 2 * r.insuranceBet : -r.insuranceBet) : 0;
  const net = hands.reduce((s, h) => s + h.net, 0) + insuranceNet;
  return { hands, insuranceNet, dealerBlackjack: dealerBJ, dealerBust, dealerTotal, net };
}
