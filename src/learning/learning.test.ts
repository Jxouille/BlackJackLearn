import { describe, it, expect } from 'vitest';
import { masteryOf, review, MASTERY_BOX, isMistake, isDueReview, levelOf } from './leitner.ts';
import { allSituations, cellAction, correctAction, rowOf, sampleValues } from './situations.ts';
import { PRESETS } from '../engine/rules.ts';
import { seededRng } from '../engine/rng.ts';
import { candidates, pickSituation } from './picker.ts';
import { explain, explainInsurance } from '../strategy/explain.ts';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

describe('Leitner', () => {
  it('ne maîtrise pas une case en répondant 10 fois de suite', () => {
    let c = undefined;
    for (let i = 0; i < 10; i++) c = review(c, 'correct', 1000 + i);
    expect(c!.box).toBeLessThan(MASTERY_BOX);
    expect(masteryOf(c)).toBe('en-cours');
  });

  it('maîtrise après des bonnes réponses espacées, puis rechute en orange', () => {
    let t = 0;
    let c = review(undefined, 'correct', t); // boîte 1
    c = review(c, 'correct', t); // boîte 2
    t += 11 * MIN;
    c = review(c, 'correct', t); // boîte 3
    t += DAY + 1;
    c = review(c, 'correct', t); // boîte 4
    expect(masteryOf(c)).toBe('maitrise');
    c = review(c, 'wrong', t + 1);
    expect(masteryOf(c)).toBe('rechute');
    expect(isMistake(c)).toBe(true);
  });

  it('« à revoir » ne compte pas les cases qu’on vient de voir', () => {
    const c = review(undefined, 'correct', 0); // niveau 1, due tout de suite
    expect(isDueReview(c, 1)).toBe(false);
    const c2 = review(c, 'correct', 1); // niveau 2, due dans 10 min
    expect(isDueReview(c2, 2)).toBe(false);
    expect(isDueReview(c2, 11 * MIN)).toBe(true);
    expect(levelOf(c2)).toBe(2);
  });

  it('un indice ne fait ni monter ni descendre', () => {
    const c = review(review(undefined, 'correct', 0), 'hinted', 1);
    expect(c.box).toBe(1);
  });
});

describe('situations', () => {
  const fr = PRESETS.fr.rules;
  it('le carnet compte 28 lignes × 10 + assurance', () => {
    expect(allSituations(fr)).toHaveLength(281);
  });
  it('les mains tirées correspondent bien à leur ligne', () => {
    const rng = seededRng(5);
    for (const s of allSituations(fr)) {
      if (s.row === 'INS') continue;
      for (let i = 0; i < 5; i++) expect(rowOf(sampleValues(s.row, rng))).toBe(s.row);
    }
  });
  it('la bonne action d’une main tirée = celle de sa case', () => {
    const rng = seededRng(6);
    for (const s of allSituations(fr)) {
      if (s.row === 'INS') continue;
      const v = sampleValues(s.row, rng);
      expect(correctAction(v, s.up, fr)).toBe(cellAction(s.row, s.up, fr));
    }
  });
  it('filtre « famille ENHC » : les cases spécifiques françaises', () => {
    const keys = candidates(fr, { kind: 'family', family: 'enhc' }, {}).map((s) => `${s.row}/${s.up}`);
    // 11 contre As n'y est pas : en S17 on tire aussi avec la règle américaine.
    expect(keys.sort()).toEqual(['H11/10', 'P1/11', 'P8/10', 'P8/11'].sort());
  });
  it('le tirage pondéré renvoie une case du filtre', () => {
    const pool = candidates(fr, { kind: 'family', family: 'souples' }, {});
    const s = pickSituation(pool, {}, 0, seededRng(1));
    expect(s!.row.startsWith('S')).toBe(true);
  });
});

describe('explications', () => {
  const fr = PRESETS.fr.rules;
  it('chaque case a une explication et 3 indices non vides', () => {
    const rng = seededRng(9);
    for (const s of allSituations(fr)) {
      const e = s.row === 'INS' ? explainInsurance() : (() => {
        const v = sampleValues(s.row, rng);
        return explain(v, s.up, fr, correctAction(v, s.up, fr));
      })();
      expect(e.explication.length).toBeGreaterThan(20);
      for (const i of e.indices) expect(i.length).toBeGreaterThan(5);
    }
  });
  it('13 contre 5 : parle de carte faible et de rester', () => {
    const e = explain([10, 3], 5, fr, 'stand');
    expect(e.explication).toMatch(/faibles/);
    expect(e.explication).toMatch(/tu restes/);
  });
  it('11 contre 10 en France : mentionne l’absence de carte cachée', () => {
    const e = explain([6, 5], 10, fr, 'hit');
    expect(e.explication).toMatch(/pas de carte cachée/);
    expect(e.exception).toBe(true);
  });
});
