import { describe, it, expect } from 'vitest';
import { defaultProgress, exportJSON, importJSON, mergeProgress } from './progress.ts';

describe('export / import', () => {
  it('aller-retour sans perte', () => {
    const p = defaultProgress();
    p.stats.points = 42;
    p.cards['x'] = { box: 3, due: 1, lastSeen: 1, attempts: 4, correct: 3, lapses: 0, wasMastered: false, history: [true] };
    expect(importJSON(exportJSON(p))).toEqual(p);
  });
  it('la fusion garde la fiche la plus récente de chaque appareil', () => {
    const phone = defaultProgress();
    const pc = defaultProgress();
    const card = (lastSeen: number, box: number) => ({ box, due: 0, lastSeen, attempts: 1, correct: 1, lapses: 0, wasMastered: false, history: [true] });
    phone.cards['a'] = card(10, 4);
    phone.cards['b'] = card(5, 1);
    pc.cards['b'] = card(20, 3);
    pc.cards['c'] = card(1, 2);
    pc.stats.points = 99;
    const m = mergeProgress(phone, pc);
    expect(m.cards['a']!.box).toBe(4);
    expect(m.cards['b']!.box).toBe(3);
    expect(m.cards['c']!.box).toBe(2);
    expect(m.stats.points).toBe(99);
  });
  it('refuse un fichier étranger', () => {
    expect(() => importJSON('{"foo":1}')).toThrow(/BlackJackLearn/);
    expect(() => importJSON('pas du json')).toThrow(/JSON/);
  });
});
