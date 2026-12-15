/**
 * Point d'entrée des données de l'histoire.
 * Les personnages, tables et chapitres sont écrits par le scénariste dans ce
 * dossier ; ce fichier les rassemble.
 */
import type { StoryData } from '../types.ts';
import { DEMO } from './demo.ts';

export const STORY: StoryData = {
  characters: [...DEMO.characters],
  tables: [...DEMO.tables],
  // La démo technique n'apparaît qu'en développement (npm run dev).
  chapters: import.meta.env.DEV ? [...DEMO.chapters] : [],
};

export const characterById = (id: string) => STORY.characters.find((c) => c.id === id);
export const tableById = (id: string) => STORY.tables.find((t) => t.id === id);
