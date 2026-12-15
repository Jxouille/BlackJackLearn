import { freshDeck, type Card } from './cards.ts';
import { randInt, type Rng } from './rng.ts';

/** Mélange de Fisher-Yates (en place) : chaque ordre a exactement la même probabilité. */
export function shuffleInPlace<T>(arr: T[], rng: Rng): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Sabot de N jeux.
 *
 * - Mode 'hand' (sabot à la main) : on distribue jusqu'à la carte de coupe
 *   (placée à `penetration` × nombre de cartes), puis on remélange au début de
 *   la main suivante. C'est le seul mode où compter les cartes a un sens.
 * - Mode 'csm' (machine à mélange continu) : les cartes jouées retournent dans
 *   la machine après chaque main ; on simule en remélangeant tout le sabot à
 *   chaque main. Le compte repart donc de zéro en permanence.
 */
export class Shoe {
  private cards: Card[] = [];
  private pos = 0;
  private cutIndex = 0;
  readonly decks: number;
  readonly penetration: number;
  readonly mode: 'hand' | 'csm';
  private readonly rng: Rng;

  constructor(opts: { decks: number; penetration: number; mode: 'hand' | 'csm'; rng: Rng }) {
    this.decks = opts.decks;
    this.penetration = opts.penetration;
    this.mode = opts.mode;
    this.rng = opts.rng;
    this.shuffle();
  }

  shuffle(): void {
    this.cards = [];
    for (let d = 0; d < this.decks; d++) this.cards.push(...freshDeck());
    shuffleInPlace(this.cards, this.rng);
    this.pos = 0;
    this.cutIndex = Math.floor(this.cards.length * this.penetration);
  }

  /** À appeler avant chaque nouvelle main : remélange si la carte de coupe est sortie (ou CSM). */
  prepareRound(): boolean {
    if (this.mode === 'csm' || this.pos >= this.cutIndex) {
      this.shuffle();
      return true;
    }
    return false;
  }

  draw(): Card {
    // Sécurité : si on arrive au bout du sabot en pleine main, on remélange.
    if (this.pos >= this.cards.length) this.shuffle();
    return this.cards[this.pos++]!;
  }

  get remaining(): number {
    return this.cards.length - this.pos;
  }

  get dealt(): number {
    return this.pos;
  }

  get size(): number {
    return this.cards.length;
  }
}

/**
 * Faux sabot qui distribue des cartes dans un ordre imposé (tests, exercices).
 * Quand la liste est épuisée, il continue avec un vrai sabot de secours.
 */
export class StackedShoe {
  private queue: Card[];
  private readonly fallback: Shoe;

  constructor(cards: Card[], fallback: Shoe) {
    this.queue = [...cards];
    this.fallback = fallback;
  }

  draw(): Card {
    return this.queue.shift() ?? this.fallback.draw();
  }
}

/** Ce dont le déroulé d'une main a besoin : quelque chose qui distribue des cartes. */
export interface CardSource {
  draw(): Card;
}
