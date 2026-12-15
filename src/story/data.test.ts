import { describe, it, expect } from 'vitest';
import { FULL_STORY } from './data/index.ts';
import { DEMO } from './data/demo.ts';
import { validateStory } from './validate.ts';

describe('données de l’histoire', () => {
  it('la démo technique est valide', () => {
    expect(validateStory(DEMO)).toEqual([]);
  });
  it('les chapitres écrits sont cohérents (personnages, tables, cartes, objectifs)', () => {
    expect(validateStory(FULL_STORY)).toEqual([]);
  });
});
