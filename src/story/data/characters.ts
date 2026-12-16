/**
 * Personnages de « Silence, on compte ! ».
 * Le héros a l'id 'moi' : Bastien Morel, comédien au chômage.
 */
import type { Character } from '../types.ts';

export const CHARACTERS: Character[] = [
  // Le héros : 33 ans, comédien, dernier rôle connu : un yaourt qui parle.
  {
    id: 'moi',
    name: 'Bastien',
    color: '#7fd3ff',
    portrait: {
      skin: '#e9c3a0',
      hair: { style: 'court', color: '#6b4a2b' },
      outfit: { style: 'veste', color: '#3b5b7a', accent: '#f2efe6' },
      accessories: ['barbe-courte'],
      age: 'adulte',
      face: 'carre',
    },
  },
  // Josiane Pelletier, 68 ans : conseillère technique. Carré argent, lunettes sur chaînette, vieux gilet de croupière.
  {
    id: 'josiane',
    name: 'Josiane',
    color: '#e3b955',
    portrait: {
      skin: '#f0c8a8',
      hair: { style: 'carre', color: '#c9ccd1' },
      outfit: { style: 'gilet-croupier', color: '#141414', accent: '#d4a937' },
      accessories: ['lunettes', 'collier'],
      age: 'age',
      face: 'fin',
    },
  },
  // Gaspard Roux, 41 ans : réalisateur. Boucles en bataille, barbe de trois jours, longue écharpe moutarde.
  {
    id: 'gaspard',
    name: 'Gaspard',
    color: '#ff9a3c',
    portrait: {
      skin: '#e6b892',
      hair: { style: 'boucles', color: '#3b2416' },
      outfit: { style: 'chemise', color: '#2f3a46', accent: '#c9a227' },
      accessories: ['barbe-courte', 'echarpe'],
      age: 'adulte',
      face: 'rond',
    },
  },
  // Kenzo Abadie, 29 ans : la doublure. Platine en pétard, bomber vert bouteille.
  {
    id: 'kenzo',
    name: 'Kenzo',
    color: '#7ee08a',
    portrait: {
      skin: '#d9a77f',
      hair: { style: 'herisse', color: '#ece6c8' },
      outfit: { style: 'blouson', color: '#1f4a2e', accent: '#e0b84a' },
      accessories: ['boucles-oreilles'],
      age: 'jeune',
      face: 'fin',
    },
  },
  // Hélène Mars, 52 ans : productrice. Tailleur blanc, rouge carmin, chignon strict.
  {
    id: 'helene',
    name: 'Hélène',
    color: '#ff5a6e',
    portrait: {
      skin: '#f2d3bd',
      hair: { style: 'chignon', color: '#1e1512' },
      outfit: { style: 'tailleur', color: '#f4f1ea', accent: '#b3122e' },
      accessories: ['rouge-levres', 'boucles-oreilles'],
      age: 'adulte',
      face: 'fin',
    },
  },
  // Lulu Barbier, 19 ans : stagiaire au clap. Casquette rouge, sweat gris trop grand.
  {
    id: 'lulu',
    name: 'Lulu',
    color: '#c68cff',
    portrait: {
      skin: '#f3d2b8',
      hair: { style: 'court', color: '#c0532b' },
      outfit: { style: 'pull', color: '#8a8d91' },
      accessories: ['casquette', 'grain-de-beaute'],
      age: 'jeune',
      face: 'rond',
    },
  },
  // Firmin Lacombe, 61 ans : croupier à Bagnoles. Moustache en guidon, nœud pap bordeaux.
  {
    id: 'firmin',
    name: 'Firmin',
    color: '#8ff0bd',
    portrait: {
      skin: '#efc9a8',
      hair: { style: 'degarni', color: '#a9a9a9' },
      outfit: { style: 'gilet-croupier', color: '#1d3a2a', accent: '#7a1f2b' },
      accessories: ['moustache', 'noeud-pap'],
      age: 'age',
      face: 'carre',
    },
  },
  // Samia Belkacem, 34 ans : croupière à Vichy. Queue de cheval haute, créoles dorées, gilet bordeaux.
  {
    id: 'samia',
    name: 'Samia',
    color: '#ffb3d1',
    portrait: {
      skin: '#c98e6a',
      hair: { style: 'queue', color: '#111111' },
      outfit: { style: 'gilet-croupier', color: '#7a1f2b', accent: '#e3b955' },
      accessories: ['boucles-oreilles', 'rouge-levres'],
      age: 'adulte',
      face: 'fin',
    },
  },
  // Monsieur Paul Ferracci, 66 ans : chef de table au Palais Riviera. Crâne rasé, trois-pièces anthracite.
  {
    id: 'mpaul',
    name: 'M. Paul',
    color: '#d9d9d9',
    portrait: {
      skin: '#d9b08c',
      hair: { style: 'chauve', color: '#3a3a3a' },
      outfit: { style: 'costume', color: '#3a3d42', accent: '#ffffff' },
      accessories: ['lunettes-rondes', 'cravate'],
      age: 'age',
      face: 'carre',
    },
  },
  // Raphaël Valmont : l'acteur viré au chapitre 1. Gominé, smoking, lunettes noires, écharpe du Prince.
  {
    id: 'valmont',
    name: 'Raphaël Valmont',
    color: '#9aa7ff',
    portrait: {
      skin: '#eac2a0',
      hair: { style: 'plaque', color: '#1c1c1c' },
      outfit: { style: 'costume', color: '#101010', accent: '#ffffff' },
      accessories: ['lunettes-soleil', 'echarpe'],
      age: 'adulte',
      face: 'fin',
    },
  },
  // Le figurant : le croupier des rushes de Cannes (2009), qui fait le geste américain interdit.
  {
    id: 'figurant',
    name: 'Le figurant',
    color: '#d9c38f',
    portrait: {
      skin: '#e7c3a2',
      hair: { style: 'plaque', color: '#8a8a8a' },
      outfit: { style: 'gilet-croupier', color: '#151515', accent: '#e3b955' },
      accessories: ['moustache', 'noeud-pap'],
      age: 'age',
      face: 'rond',
    },
  },
  // Croupier anonyme du Belle Rive (Aix-les-Bains), tables Violette, Rouge et Verte.
  {
    id: 'croupier',
    name: 'Le croupier',
    color: '#b0b0b0',
    portrait: {
      skin: '#c8a07e',
      hair: { style: 'court', color: '#2a2a2a' },
      outfit: { style: 'gilet-croupier', color: '#2a2a5a', accent: '#c0c0c0' },
      accessories: ['noeud-pap'],
      age: 'adulte',
      face: 'carre',
    },
  },
];
