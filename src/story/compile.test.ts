import { describe, it, expect } from 'vitest';
import { applyChoice, compileScene, settle, type StoryVars } from './compile.ts';
import type { Node } from './types.ts';

const say = (text: string): Node => ({ t: 'say', who: 'narr', text });
const texts = (instrs: ReturnType<typeof compileScene>, pcs: number[]) =>
  pcs.map((pc) => {
    const i = instrs[pc]!;
    return i.op === 'show' && i.node.t === 'say' ? i.node.text : i.op;
  });

/** Joue une scène en suivant les choix donnés, renvoie le texte vu. */
function play(nodes: Node[], choices: number[], takeResults: boolean[] = [], vars: StoryVars = { flags: [], rel: {} }) {
  const ins = compileScene(nodes);
  const seen: string[] = [];
  let pc = settle(ins, 0, vars);
  let v = vars;
  while (pc < ins.length) {
    const i = ins[pc]!;
    if (i.op === 'show') {
      if (i.node.t === 'say') seen.push(i.node.text);
      pc = settle(ins, pc + 1, v);
    } else if (i.op === 'choice') {
      const r = applyChoice(ins, pc, choices.shift()!, v);
      pc = r.pc;
      v = r.vars;
    } else if (i.op === 'take' || i.op === 'pick' || i.op === 'exam') {
      seen.push(`[${i.op}]`);
      pc = settle(ins, takeResults.shift() ? i.successTo : i.failTo, v);
    } else throw new Error('inattendu');
  }
  return { seen, vars: v };
}

describe('compilateur de scènes', () => {
  it('suit la branche choisie puis reprend le fil commun', () => {
    const nodes: Node[] = [
      say('début'),
      { t: 'choice', options: [{ text: 'A', then: [say('a1')], rel: { jo: 1 } }, { text: 'B', then: [say('b1'), say('b2')], set: ['b'] }] },
      say('fin'),
    ];
    expect(play(nodes, [0]).seen).toEqual(['début', 'a1', 'fin']);
    const r = play(nodes, [1]);
    expect(r.seen).toEqual(['début', 'b1', 'b2', 'fin']);
    expect(r.vars.flags).toContain('b');
    expect(play(nodes, [0]).vars.rel['jo']).toBe(1);
  });

  it('condition sur un drapeau', () => {
    const nodes: Node[] = [{ t: 'if', flag: 'x', then: [say('oui')], else: [say('non')] }, say('après')];
    expect(play(nodes, [], [], { flags: ['x'], rel: {} }).seen).toEqual(['oui', 'après']);
    expect(play(nodes, []).seen).toEqual(['non', 'après']);
  });

  it('prise ratée : « Coupez ! » puis on rejoue la prise', () => {
    const nodes: Node[] = [
      say('action'),
      { t: 'take', table: 't', count: 5, goal: 4, success: [say('dans la boîte')], fail: [say('coupez')] },
      say('suite'),
    ];
    expect(play(nodes, [], [false, false, true]).seen).toEqual([
      'action',
      '[take]',
      'coupez',
      '[take]',
      'coupez',
      '[take]',
      'dans la boîte',
      'suite',
    ]);
  });

  it('la position est un simple index (sauvegardable)', () => {
    const ins = compileScene([say('a'), say('b')]);
    expect(texts(ins, [0, 1])).toEqual(['a', 'b']);
  });
});
