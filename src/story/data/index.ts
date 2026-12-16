/**
 * Point d'entrée des données de l'histoire.
 * Les personnages, tables et chapitres sont écrits par le scénariste dans ce
 * dossier ; ce fichier les rassemble.
 */
import type { Chapter, StoryData } from '../types.ts';
import { DEMO } from './demo.ts';
import { CHARACTERS } from './characters.ts';
import { TABLES } from './tables.ts';
import { CH01 } from './ch01.ts';
import { CH02 } from './ch02.ts';
import { CH03 } from './ch03.ts';
import { CH04 } from './ch04.ts';
import { CH05 } from './ch05.ts';
import { CH06 } from './ch06.ts';
import { CH07 } from './ch07.ts';
import { CH08 } from './ch08.ts';
import { CH09 } from './ch09.ts';
import { CH10 } from './ch10.ts';
import { CH11 } from './ch11.ts';
import { CH12 } from './ch12.ts';
import { CH13 } from './ch13.ts';
import { CH14 } from './ch14.ts';
import { CH15 } from './ch15.ts';

// Chapitres écrits (ajoutés au fur et à mesure).
const CHAPTERS: Chapter[] = [CH01, CH02, CH03, CH04, CH05, CH06, CH07, CH08, CH09, CH10, CH11, CH12, CH13, CH14, CH15];

/** Toutes les données (pour les tests). */
export const FULL_STORY: StoryData = { characters: CHARACTERS, tables: TABLES, chapters: CHAPTERS };

export const STORY: StoryData = {
  characters: [...CHARACTERS, ...DEMO.characters],
  tables: [...TABLES, ...DEMO.tables],
  // La démo technique n'apparaît qu'en développement (npm run dev).
  chapters: [...CHAPTERS, ...(import.meta.env.DEV ? DEMO.chapters : [])],
};

export const characterById = (id: string) => STORY.characters.find((c) => c.id === id);
export const tableById = (id: string) => STORY.tables.find((t) => t.id === id);
