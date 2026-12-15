/**
 * Les tables de « Silence, on compte ! ».
 * `rules` ne précise que ce qui diffère des règles françaises par défaut.
 */
import type { TableDesign } from '../types.ts';

export const TABLES: TableDesign[] = [
  // Ch. 5, 10, 12 : la table pliante de la production, dans la caravane ou à l'hôtel.
  {
    id: 'entrainement',
    casino: 'Table d’entraînement',
    felt: '#5f7f5a',
    rail: '#6b5440',
    printed: 'PROPRIÉTÉ DE LA PRODUCTION — NE PAS POSER DE GOBELETS',
    limits: 'Jetons de location — à rendre',
    dealer: 'josiane',
  },
  // Ch. 1-3 : Bagnoles-de-l'Orne.
  {
    id: 'lac',
    casino: 'Casino du Lac — Bagnoles-de-l’Orne',
    felt: '#0f4d2e',
    rail: '#b08d3a',
    printed: 'LE BLACKJACK PAIE 3 POUR 2 · LA BANQUE TIRE À 16 ET RESTE À 17',
    limits: 'Mise 5 € – 100 €',
    dealer: 'firmin',
  },
  // Ch. 4-7 : Vichy, tapis bordeaux à feuillages art nouveau.
  {
    id: 'sources',
    casino: 'Casino des Sources — Vichy',
    felt: '#6b1d2a',
    rail: '#2e1a12',
    printed: 'L’ASSURANCE PAIE 2 POUR 1',
    limits: 'Mise 10 € – 300 €',
    dealer: 'samia',
  },
  // Ch. 8 : le piège du 6 pour 5.
  {
    id: 'violette',
    casino: 'Belle Rive « la Violette » — Aix-les-Bains',
    felt: '#5b2a86',
    rail: '#1a1026',
    printed: 'LE BLACKJACK PAIE 6 POUR 5',
    limits: 'Mise 5 € – 200 €',
    dealer: 'croupier',
    rules: { blackjackPays: 1.2 },
  },
  // Ch. 8 : la Mélangeuse, machine à mélange continu.
  {
    id: 'rouge',
    casino: 'Belle Rive « la Rouge » — Aix-les-Bains',
    felt: '#b3202a',
    rail: '#2a0b0e',
    printed: 'MÉLANGE AUTOMATIQUE CONTINU',
    limits: 'Mise 5 € – 200 €',
    dealer: 'croupier',
    rules: { shuffle: 'csm' },
  },
  // Ch. 8 : double restreint et coupe à la moitié du sabot.
  {
    id: 'verte',
    casino: 'Belle Rive « la Verte » — Aix-les-Bains',
    felt: '#5fa83a',
    rail: '#23331a',
    printed: 'DOUBLE AUTORISÉ SUR 10 ET 11',
    limits: 'Mise 10 € – 300 €',
    dealer: 'croupier',
    rules: { doubleOn: '10-11', penetration: 0.5 },
  },
  // Ch. 8-12 : la bonne table. 6 jeux, coupe aux trois quarts.
  {
    id: 'bleue',
    casino: 'Belle Rive « la Bleue » — Aix-les-Bains',
    felt: '#14254f',
    rail: '#3a2416',
    printed: 'LE BLACKJACK PAIE 3 POUR 2',
    limits: 'Mise 10 € – 500 €',
    dealer: 'samia',
    rules: { decks: 6, penetration: 0.75 },
  },
  // Ch. 1 (tapis de la reconstitution, sur le plateau) et ch. 13-15 : Cannes, noir et or, monogramme PR.
  // Pas de croupier attitré : au ch. 1 c'est un figurant ; aux ch. 13-15, Samia distribue sous l'œil de M. Paul
  // (à mettre en scène avec `cast`).
  {
    id: 'riviera',
    casino: 'Palais Riviera — Cannes',
    felt: '#141414',
    rail: '#b8902f',
    printed: 'LE BLACKJACK PAIE 3 POUR 2 · MISE MINIMUM 25 €',
    limits: 'Mise 25 € – 2 000 €',
  },
];
