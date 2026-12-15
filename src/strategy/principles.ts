/**
 * Familles de principes : au lieu d'apprendre 300 cases, on apprend une règle
 * générale par famille + quelques exceptions.
 */
import type { UpCard } from '../engine/cards.ts';
import type { Rules } from '../engine/rules.ts';
import { TABLES } from './tables.ts';
import { tableFor, col } from './basicStrategy.ts';

export type FamilyId = 'faible-fort' | 'douze' | 'extremes' | 'doubles' | 'souples' | 'paires' | 'assurance' | 'enhc';

export interface Family {
  id: FamilyId;
  titre: string;
  regle: string;
  exceptions: string[];
}

export const FAMILIES: Family[] = [
  {
    id: 'faible-fort',
    titre: 'Dealer faible, dealer fort',
    regle:
      'Le dealer doit tirer jusqu’à 17. Avec un 2 à 6, il saute souvent : avec 13 à 16, tu restes et tu le laisses prendre le risque. Avec un 7 à As, il finit souvent entre 17 et 21 : tu tires.',
    exceptions: ['Si l’abandon est autorisé : 16 contre 9, 10, As et 15 contre 10, on abandonne (règle américaine).'],
  },
  {
    id: 'douze',
    titre: 'Le cas du 12',
    regle: 'Avec 12, seules les cartes valant 10 te font sauter. Tu restes contre 4, 5, 6 ; tu tires contre tout le reste.',
    exceptions: ['12 contre 2 ou 3 : tu tires (le dealer n’est pas assez faible).'],
  },
  {
    id: 'extremes',
    titre: 'Les évidences : 8 ou moins, 17 ou plus',
    regle: 'Avec 8 ou moins, aucune carte ne peut te faire sauter : tu tires. Avec 17 ou plus, tu restes toujours.',
    exceptions: [],
  },
  {
    id: 'doubles',
    titre: 'Doubler',
    regle:
      'Tu doubles quand tu as l’avantage : un 10 ou un 11 face à un dealer qui n’est pas trop fort, un 9 face à un dealer faible (3 à 6).',
    exceptions: ['10 contre 10 ou As : tu tires.', '9 contre 2 : tu tires.', 'Sans carte cachée : 11 contre 10 ou As, tu tires.'],
  },
  {
    id: 'souples',
    titre: 'Les mains souples (avec un As)',
    regle:
      'Une main souple ne peut pas sauter en tirant une carte : l’As redevient 1. Jusqu’à A-6 (17 souple), tu tires toujours (ou tu doubles contre un dealer faible si c’est permis). A-8 et A-9 : tu restes.',
    exceptions: ['A-7 (18) : tu restes contre 2, 7, 8 ; tu tires contre 9, 10, As ; tu doubles contre 3 à 6 si c’est permis, sinon tu restes.'],
  },
  {
    id: 'paires',
    titre: 'Les paires',
    regle: 'Toujours séparer les As et les 8. Jamais séparer les 10 et les 5. Les petites paires (2, 3, 6, 7) se séparent contre un dealer faible.',
    exceptions: [
      '2-2, 3-3, 7-7 : séparer contre 2 à 7.',
      '6-6 : séparer contre 2 à 6.',
      '4-4 : séparer seulement contre 5 et 6.',
      '9-9 : séparer, sauf contre 7, 10 et As (tu restes).',
    ],
  },
  {
    id: 'assurance',
    titre: 'Assurance (et abandon)',
    regle: 'L’assurance perd de l’argent sur le long terme : sans compter les cartes, tu refuses toujours.',
    exceptions: ['L’abandon, quand il est autorisé, sert pour les pires mains (16 contre 9, 10, As ; 15 contre 10).'],
  },
  {
    id: 'enhc',
    titre: 'Spécial « pas de carte cachée »',
    regle:
      'En France, le dealer prend sa 2e carte après toi. S’il fait blackjack, tu perds aussi ce que tu as doublé ou séparé. Donc contre un 10 ou un As, tu évites de mettre plus d’argent sur la table.',
    exceptions: ['11 contre 10 ou As : tirer (pas doubler).', 'A-A contre As : tirer.', '8-8 contre 10 ou As : tirer.'],
  },
];

export const familyById = (id: FamilyId) => FAMILIES.find((f) => f.id === id)!;

/** Les cases qui diffèrent entre la règle américaine et l'ENHC « toutes mises perdues ». */
function isEnhcSpecific(row: string, up: UpCard): boolean {
  const n = Number(row.slice(1));
  const c = col(up);
  const pick = (t: typeof TABLES.HC_S17) =>
    row[0] === 'P' ? t.pair[n]?.[c] : row[0] === 'S' ? t.soft[n]?.[c] : n >= 9 && n <= 16 ? t.hard[n]?.[c] : 'X';
  const a = pick(TABLES.HC_S17);
  const b = pick(TABLES.ENHC_S17);
  // On ignore les différences dues seulement à l'abandon.
  return a !== b && !(a?.startsWith('R') && b === 'H');
}

/** Familles auxquelles appartient une case (une case peut être dans 2 familles). */
export function familiesOf(row: string, up: UpCard, rules: Rules): FamilyId[] {
  if (row === 'INS') return ['assurance'];
  const n = Number(row.slice(1));
  const out: FamilyId[] = [];
  if (row[0] === 'P') out.push('paires');
  else if (row[0] === 'S') out.push('souples');
  else if (n === 8 || n === 17) out.push('extremes');
  else if (n === 12) out.push('douze');
  else if (n >= 13) out.push('faible-fort');
  else out.push('doubles');
  const t = tableFor(rules);
  if (!rules.holeCard && rules.enhcLoseAll && isEnhcSpecific(row, up)) out.push('enhc');
  if (rules.surrender === 'late' && t) {
    const c = col(up);
    const code = row[0] === 'H' ? t.hard[n]?.[c] : row[0] === 'P' ? t.pair[n]?.[c] : undefined;
    if (code?.startsWith('R')) out.push('assurance');
  }
  return out;
}

/** Familles utiles pour ces règles (pas de famille ENHC en règle américaine). */
export function familiesFor(rules: Rules): Family[] {
  return FAMILIES.filter((f) => f.id !== 'enhc' || (!rules.holeCard && rules.enhcLoseAll));
}
