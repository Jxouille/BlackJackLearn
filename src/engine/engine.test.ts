import { describe, it, expect } from 'vitest';
import { cardFromValue, handTotal, type CardValue } from './cards.ts';
import { PRESETS, type Rules } from './rules.ts';
import { Shoe, StackedShoe, shuffleInPlace } from './shoe.ts';
import { seededRng } from './rng.ts';
import { act, decideInsurance, legalActions, startRound } from './round.ts';

const FR = PRESETS.fr.rules;
const VEGAS = PRESETS['vegas-s17'].rules;

/** Sabot truqué : les valeurs données, dans l'ordre de distribution. */
function stacked(values: CardValue[]) {
  const fallback = new Shoe({ decks: 6, penetration: 0.75, mode: 'hand', rng: seededRng(1) });
  return new StackedShoe(values.map((v) => cardFromValue(v)), fallback);
}
const withRules = (base: Rules, patch: Partial<Rules>): Rules => ({ ...base, ...patch });

describe('cartes et totaux', () => {
  it('compte les As en souple puis en dur', () => {
    expect(handTotal([cardFromValue(1), cardFromValue(6)])).toEqual({ total: 17, soft: true });
    expect(handTotal([cardFromValue(1), cardFromValue(6), cardFromValue(10)])).toEqual({ total: 17, soft: false });
    expect(handTotal([cardFromValue(1), cardFromValue(1)])).toEqual({ total: 12, soft: true });
  });
});

describe('sabot', () => {
  it('contient 6 × 52 cartes et remélange après la carte de coupe', () => {
    const shoe = new Shoe({ decks: 6, penetration: 0.75, mode: 'hand', rng: seededRng(42) });
    expect(shoe.size).toBe(312);
    for (let i = 0; i < 234; i++) shoe.draw();
    expect(shoe.prepareRound()).toBe(true);
    expect(shoe.dealt).toBe(0);
  });
  it('en mélange continu, remélange à chaque main', () => {
    const shoe = new Shoe({ decks: 6, penetration: 0.75, mode: 'csm', rng: seededRng(42) });
    shoe.draw();
    expect(shoe.prepareRound()).toBe(true);
  });
  it('Fisher-Yates est à peu près uniforme', () => {
    const rng = seededRng(7);
    const counts = [0, 0, 0];
    for (let i = 0; i < 30000; i++) counts[shuffleInPlace([0, 1, 2], rng)[0]!]!++;
    for (const c of counts) expect(Math.abs(c - 10000)).toBeLessThan(400);
  });
});

describe('ENHC (règles françaises)', () => {
  it('le dealer n’a qu’une carte pendant le tour du joueur', () => {
    // joueur 10, dealer 6, joueur 5
    const r = startRound(FR, stacked([10, 6, 5]));
    expect(r.dealer).toHaveLength(1);
    expect(r.phase).toBe('player');
  });

  it('blackjack du dealer : le joueur perd aussi sa mise doublée (toutes mises perdues)', () => {
    // joueur 6+5=11, dealer 10 ; double → 2 ; dealer reçoit As = blackjack
    const src = stacked([6, 10, 5, 2, 1]);
    let r = startRound(FR, src);
    expect(legalActions(r)).toContain('double');
    r = act(r, src, 'double');
    expect(r.phase).toBe('done');
    expect(r.outcome!.dealerBlackjack).toBe(true);
    expect(r.outcome!.net).toBe(-2);
  });

  it('blackjack du dealer en OBO : seule la mise initiale est perdue', () => {
    const src = stacked([6, 10, 5, 2, 1]);
    let r = startRound(withRules(FR, { enhcLoseAll: false }), src);
    r = act(r, src, 'double');
    expect(r.outcome!.net).toBe(-1);
  });

  it('blackjack du dealer : les deux mains d’un split sont perdues', () => {
    // joueur 8,8 ; dealer As (assurance refusée) ; split : 8+3, 8+2 ; dealer reçoit 10
    const src = stacked([8, 1, 8, 3, 2, 10]);
    let r = startRound(FR, src);
    expect(r.phase).toBe('insurance');
    r = decideInsurance(r, src, false);
    r = act(r, src, 'split');
    r = act(r, src, 'stand');
    r = act(r, src, 'stand');
    expect(r.outcome!.dealerBlackjack).toBe(true);
    expect(r.outcome!.net).toBe(-2);
  });

  it('double seulement sur 9, 10, 11 (durs)', () => {
    const r12 = startRound(FR, stacked([7, 6, 5]));
    expect(legalActions(r12)).not.toContain('double');
    // A-6 souple : pas de double avec la règle 9-11
    const soft = startRound(FR, stacked([1, 6, 6]));
    expect(legalActions(soft)).not.toContain('double');
  });

  it('blackjack du joueur payé 3:2 si le dealer ne fait pas blackjack', () => {
    // joueur As + 10, dealer 10 puis 7
    const r = startRound(FR, stacked([1, 10, 10, 7]));
    expect(r.phase).toBe('done');
    expect(r.outcome!.net).toBe(1.5);
  });

  it('blackjack contre blackjack = égalité', () => {
    const r = startRound(FR, stacked([1, 10, 10, 1]));
    expect(r.outcome!.net).toBe(0);
  });

  it('assurance : paie 2:1 si le dealer fait blackjack', () => {
    const src = stacked([10, 1, 9, 10]);
    let r = startRound(FR, src);
    r = decideInsurance(r, src, true);
    r = act(r, src, 'stand');
    expect(r.outcome!.insuranceNet).toBe(1); // 0,5 × 2
    expect(r.outcome!.net).toBe(0); // -1 + 1
  });
});

describe('règle américaine (carte cachée)', () => {
  it('le dealer vérifie son blackjack avant que le joueur joue', () => {
    // joueur 10, dealer 10, joueur 9, dealer (caché) As
    const r = startRound(VEGAS, stacked([10, 10, 9, 1]));
    expect(r.phase).toBe('done');
    expect(r.outcome!.net).toBe(-1);
  });

  it('dealer S17 reste sur A-6, dealer H17 tire', () => {
    // joueur 10+8, dealer 1 (As) + 6 caché ; assurance refusée ; joueur reste ; H17 tire un 2 → 19
    const srcS = stacked([10, 1, 8, 6]);
    let s = decideInsurance(startRound(VEGAS, srcS), srcS, false);
    s = act(s, srcS, 'stand');
    expect(s.outcome!.dealerTotal).toBe(17);
    expect(s.outcome!.net).toBe(1);

    const srcH = stacked([10, 1, 8, 6, 2]);
    let h = decideInsurance(startRound(PRESETS['vegas-h17'].rules, srcH), srcH, false);
    h = act(h, srcH, 'stand');
    expect(h.outcome!.dealerTotal).toBe(19);
    expect(h.outcome!.net).toBe(-1);
  });

  it('abandon : récupère la moitié de la mise', () => {
    const rules = withRules(VEGAS, { surrender: 'late' });
    const src = stacked([10, 10, 6, 7]);
    let r = startRound(rules, src);
    r = act(r, src, 'surrender');
    expect(r.outcome!.net).toBe(-0.5);
  });
});

describe('splits', () => {
  it('As séparés : une seule carte chacun, pas de blackjack payé 3:2', () => {
    // joueur A,A ; dealer 6 ; split → A+10 (21, pas BJ), A+5 ; dealer 6+10+...
    const src = stacked([1, 6, 1, 10, 5, 10, 4]);
    let r = startRound(FR, src);
    r = act(r, src, 'split');
    expect(r.phase).toBe('done'); // les deux mains d'As sont bloquées
    expect(r.hands.map((h) => handTotal(h.cards).total)).toEqual([21, 16]);
    // dealer 6+10+4 = 20 : 21 gagne 1 (pas 1,5), 16 perd
    expect(r.outcome!.net).toBe(0);
  });

  it('re-split jusqu’à 4 mains maximum', () => {
    const src = stacked([8, 6, 8, 8, 8, 8]);
    let r = startRound(FR, src);
    r = act(r, src, 'split'); // 2 mains, la 1re reçoit 8
    r = act(r, src, 'split'); // 3 mains
    r = act(r, src, 'split'); // 4 mains
    expect(r.hands).toHaveLength(4);
    expect(legalActions(r)).not.toContain('split');
  });

  it('double après split respecte la restriction 9-11', () => {
    // 5,5 contre 6 : split → 5+4 = 9 → double permis
    const src = stacked([5, 6, 5, 4]);
    let r = startRound(FR, src);
    r = act(r, src, 'split');
    expect(legalActions(r)).toContain('double');
    const noDas = withRules(FR, { doubleAfterSplit: false });
    const src2 = stacked([5, 6, 5, 4]);
    let r2 = startRound(noDas, src2);
    r2 = act(r2, src2, 'split');
    expect(legalActions(r2)).not.toContain('double');
  });
});
