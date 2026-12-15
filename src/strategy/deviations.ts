/**
 * Écarts de stratégie selon le true count (les « Illustrious 18 » des
 * compteurs américains, plus 11 contre 10 propre à la France). Les « Fab 4 »
 * (abandons) ne sont pas inclus : l'abandon n'existe pas en France.
 *
 * Pourquoi c'est vrai : quand le compte est haut, il reste plus de 10 et d'As.
 * Rester sur 16 contre un 10 devient meilleur (le dealer saute plus), doubler
 * rapporte plus, et l'assurance devient rentable quand plus d'1 carte sur 3
 * vaut 10.
 *
 * IMPORTANT (honnêteté) : les indices publiés (Schlesinger, « Blackjack
 * Attack ») sont calculés pour la règle américaine (carte cachée). Sans carte
 * cachée et avec perte de toutes les mises sur blackjack du dealer (France),
 * certains indices bougent : doubler contre un 10 ou un As coûte plus cher.
 * Nous recalculons donc chaque indice avec notre calculateur exact :
 *   - on fabrique un sabot « au compte voulu » (3 jeux restants, petites
 *     cartes retirées et grosses cartes ajoutées en proportion, méthode des
 *     effets de retrait linéaires) ;
 *   - on compare l'EV de l'action de base et de l'action déviée à chaque true
 *     count entier ;
 *   - l'indice est le point de bascule, arrondi à l'entier le plus proche.
 * Vérification : avec la même méthode en règle américaine, on retrouve les 18
 * indices publiés à ±1 près.
 * Les valeurs figées ci-dessous sont vérifiées par un test (deviations.test.ts).
 */
import { handTotalFromValues, type CardValue, type UpCard } from '../engine/cards.ts';
import { PRESETS, type Rules } from '../engine/rules.ts';
import type { Action } from '../engine/round.ts';
import { analyze, fullShoe, insuranceEV, removeCards, type Composition } from '../sim/exactEV.ts';
import { combosFor, describeHand } from './basicStrategy.ts';

/** Action déviée : une action de jeu, ou « prendre l'assurance ». */
export type DevAction = Action | 'insurance';

export interface DeviationSpec {
  id: string;
  /** Libellé court : « 16 contre 10 ». */
  label: string;
  /** Valeurs d'une main représentative (pour l'affichage et le calcul). */
  values: CardValue[];
  up: UpCard;
  /** Action de la stratégie de base (compte neutre). */
  basic: DevAction | 'no-insurance';
  /** Action quand l'écart s'applique. */
  alt: DevAction;
  /**
   * 'above' : on dévie quand TC ≥ indice (compte haut).
   * 'below' : on dévie quand TC < indice (compte bas).
   */
  dir: 'above' | 'below';
  /** Indice publié en règle américaine S17, 6 jeux (référence) ; absent = écart propre à la France. */
  published?: number;
  /** Règle à retenir, en une phrase. */
  memo: string;
}

/** Les 18 écarts classiques (S17), dans l'ordre de leur valeur. */
export const DEVIATION_SPECS: DeviationSpec[] = [
  { id: 'ins', label: 'Assurance', values: [10, 7], up: 11, basic: 'no-insurance', alt: 'insurance', dir: 'above', published: 3,
    memo: 'L’assurance devient rentable quand il reste beaucoup de 10.' },
  { id: '16v10', label: '16 contre 10', values: [10, 6], up: 10, basic: 'hit', alt: 'stand', dir: 'above', published: 0,
    memo: 'Compte positif : le 10 du dealer cache plus souvent un bust qu’on ne croit.' },
  { id: '15v10', label: '15 contre 10', values: [10, 5], up: 10, basic: 'hit', alt: 'stand', dir: 'above', published: 4,
    memo: 'Comme 16 contre 10, mais il faut un compte nettement plus haut.' },
  { id: 'TTv5', label: '10-10 contre 5', values: [10, 10], up: 5, basic: 'stand', alt: 'split', dir: 'above', published: 5,
    memo: 'Séparer des 10 : uniquement à compte très haut, contre un 5 ou un 6.' },
  { id: 'TTv6', label: '10-10 contre 6', values: [10, 10], up: 6, basic: 'stand', alt: 'split', dir: 'above', published: 4,
    memo: 'Séparer des 10 : uniquement à compte très haut, contre un 5 ou un 6.' },
  { id: '10v10', label: '10 contre 10', values: [6, 4], up: 10, basic: 'hit', alt: 'double', dir: 'above', published: 4,
    memo: 'Beaucoup de 10 restants : ton 10 a plus de chances de devenir 20.' },
  { id: '12v3', label: '12 contre 3', values: [10, 2], up: 3, basic: 'hit', alt: 'stand', dir: 'above', published: 2,
    memo: 'Compte haut : le 3 du dealer saute assez pour rester sur 12.' },
  { id: '12v2', label: '12 contre 2', values: [10, 2], up: 2, basic: 'hit', alt: 'stand', dir: 'above', published: 3,
    memo: 'Même idée qu’avec le 3, il faut juste un peu plus.' },
  { id: '11vA', label: '11 contre As', values: [6, 5], up: 11, basic: 'hit', alt: 'double', dir: 'above', published: 1,
    memo: 'Doubler 11 contre As : seulement quand le compte le justifie.' },
  { id: '11v10', label: '11 contre 10', values: [6, 5], up: 10, basic: 'hit', alt: 'double', dir: 'above',
    memo: 'Sans carte cachée, 11 contre 10 se tire… sauf quand le compte est haut.' },
  { id: '9v2', label: '9 contre 2', values: [5, 4], up: 2, basic: 'hit', alt: 'double', dir: 'above', published: 1,
    memo: 'Compte positif : le 9 contre 2 vaut la peine d’être doublé.' },
  { id: '10vA', label: '10 contre As', values: [6, 4], up: 11, basic: 'hit', alt: 'double', dir: 'above', published: 4,
    memo: 'Doubler contre un As demande un compte très haut.' },
  { id: '9v7', label: '9 contre 7', values: [5, 4], up: 7, basic: 'hit', alt: 'double', dir: 'above', published: 3,
    memo: 'Compte haut : même le 7 du dealer ne t’empêche plus de doubler 9.' },
  { id: '16v9', label: '16 contre 9', values: [10, 6], up: 9, basic: 'hit', alt: 'stand', dir: 'above', published: 5,
    memo: 'Rester sur 16 contre 9 : il faut un compte très haut.' },
  { id: '13v2', label: '13 contre 2', values: [10, 3], up: 2, basic: 'stand', alt: 'hit', dir: 'below', published: -1,
    memo: 'Compte négatif : il reste des petites cartes, tirer sur 13 redevient sûr.' },
  { id: '12v4', label: '12 contre 4', values: [10, 2], up: 4, basic: 'stand', alt: 'hit', dir: 'below', published: 0,
    memo: 'Dès que le compte est négatif, 12 contre 4 se tire.' },
  { id: '12v5', label: '12 contre 5', values: [10, 2], up: 5, basic: 'stand', alt: 'hit', dir: 'below', published: -2,
    memo: 'Compte nettement négatif : 12 contre 5 se tire.' },
  { id: '12v6', label: '12 contre 6', values: [10, 2], up: 6, basic: 'stand', alt: 'hit', dir: 'below', published: -1,
    memo: 'Compte négatif : 12 contre 6 se tire.' },
  { id: '13v3', label: '13 contre 3', values: [10, 3], up: 3, basic: 'stand', alt: 'hit', dir: 'below', published: -2,
    memo: 'Compte nettement négatif : 13 contre 3 se tire.' },
];

// ---------------------------------------------------------------------------
// Calcul des indices

/** Jeux restants utilisés pour fabriquer le sabot « au compte voulu ». */
export const CALC_DECKS = 3;

/**
 * Composition d'un sabot de `decks` jeux restants dont le true count Hi-Lo vaut
 * `tc` : chaque rang de 2 à 6 perd `a` cartes, les 10 en gagnent 4a et les As a
 * (les grosses cartes représentent 5 rangs sur 13). Running count = 10a, donc
 * a = tc × decks / 10. Les nombres de cartes peuvent être fractionnaires :
 * le calcul exact travaille sur des proportions, ce n'est pas un problème.
 */
export function compositionAtTC(tc: number, decks = CALC_DECKS): Composition {
  const c = fullShoe(decks);
  const a = (tc * decks) / 10;
  for (let v = 2; v <= 6; v++) c[v] = c[v]! - a;
  c[10] = c[10]! + 4 * a;
  c[1] = c[1]! + a;
  return c;
}

/** EV (moyennée sur les façons de faire le total) d'une action, au true count `tc`. */
export function evAt(spec: DeviationSpec, act: DevAction | 'no-insurance', tc: number, rules: Rules): number {
  const shoe = compositionAtTC(tc);
  if (act === 'insurance' || act === 'no-insurance') {
    // EV de l'assurance seule (par unité assurée) ; ne pas s'assurer = 0.
    if (act === 'no-insurance') return 0;
    return insuranceEV(removeCards(shoe, [...spec.values, 1]));
  }
  const pair = spec.values[0] === spec.values[1];
  const desc = describeHand(spec.values, pair);
  const combos = pair ? [{ cards: spec.values, weight: 1 }] : combosFor(desc, rules.decks);
  let acc = 0;
  let wsum = 0;
  for (const { cards, weight } of combos) {
    const r = analyze(cards, spec.up, rules, { shoe, canSplit: pair });
    const v = r.ev[act];
    if (v === undefined) throw new Error(`Action ${act} impossible pour ${spec.label}`);
    acc += weight * v;
    wsum += weight;
  }
  return acc / wsum;
}

const TC_MIN = -10;
const TC_MAX = 12;

/**
 * Indice calculé. On calcule « EV(écart) − EV(base) » à chaque true count
 * entier, on repère où cette différence change de signe, on interpole le
 * point de bascule et on l'arrondit à l'entier le plus proche (même convention
 * que les tables publiées : à l'indice exact, les deux choix se valent presque).
 * null si la différence ne change pas de signe entre −10 et +12 : l'écart ne
 * vaut jamais la peine à ces règles.
 */
export function computeIndex(spec: DeviationSpec, rules: Rules): number | null {
  const diff = (tc: number) => evAt(spec, spec.alt, tc, rules) - evAt(spec, spec.basic, tc, rules);
  const step = spec.dir === 'above' ? 1 : -1;
  let tc = spec.dir === 'above' ? TC_MIN : TC_MAX;
  let prev = diff(tc);
  if (prev > 0) return null; // l'« écart » serait déjà meilleur au compte extrême : spec incohérente
  for (tc += step; tc >= TC_MIN && tc <= TC_MAX; tc += step) {
    const d = diff(tc);
    if (d > 0) {
      const crossing = tc - step + (step * prev) / (prev - d);
      // Sens 'below' : on dévie quand tc < indice ; la bascule c donne indice = c arrondi.
      return Math.round(crossing) + 0; // + 0 évite « −0 »
    }
    prev = d;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Indices figés (recalculés et vérifiés par deviations.test.ts)

/**
 * Indices pour les règles françaises par défaut (6 jeux, S17, pas de carte
 * cachée, toutes mises perdues sur blackjack, double 9-11, DAS).
 * null = écart sans intérêt à ces règles.
 */
export const FR_INDICES: Record<string, number | null> = {
  ins: 3,
  '16v10': 1,
  '15v10': 4,
  TTv5: 5,
  TTv6: 5,
  '10v10': null, // sans carte cachée, doubler contre un 10 ne paie jamais
  '12v3': 1,
  '12v2': 3,
  '11vA': null, // idem contre un As
  '11v10': 4, // écart propre à la France (la base dit « tirer »)
  '9v2': 0,
  '10vA': null,
  '9v7': 3,
  '16v9': 6,
  '13v2': -1,
  '12v4': 0,
  '12v5': -2,
  '12v6': -1,
  '13v3': -2,
};

/**
 * Au compte neutre (0), on garde toujours la stratégie de base : un écart
 * « vers le haut » commence au plus tôt à +1, un écart « vers le bas » au plus
 * tard sous 0 (à 0 les deux choix se valent à quelques millièmes près).
 */
function usable(dir: 'above' | 'below', i: number): number {
  return dir === 'above' ? Math.max(1, i) : Math.min(0, i);
}

/** Une ligne prête à l'emploi : spec + indice applicable aux règles. */
export interface Deviation extends DeviationSpec {
  index: number;
}

/** Les écarts applicables à des règles, ou null si nous n'avons pas d'indices fiables pour elles. */
export function deviationsFor(rules: Rules): Deviation[] | null {
  const same = (p: Rules) => JSON.stringify({ ...rules, shuffle: 'hand', penetration: 0 }) === JSON.stringify({ ...p, shuffle: 'hand', penetration: 0 });
  let idx: (s: DeviationSpec) => number | null;
  if (same(PRESETS.fr.rules)) idx = (s) => FR_INDICES[s.id] ?? null;
  else if (same(PRESETS['vegas-s17'].rules)) idx = (s) => s.published ?? null;
  else return null;
  const out: Deviation[] = [];
  for (const s of DEVIATION_SPECS) {
    const i = idx(s);
    if (i !== null) out.push({ ...s, index: usable(s.dir, i) });
  }
  return out;
}

/**
 * L'écart qui concerne une main, s'il y en a un.
 * - 10-10 : seulement la paire de départ (si on peut séparer) ;
 * - doubles : un total dur de 2 cartes, si on peut doubler ;
 * - tirer / rester : tout total dur, même à 3 cartes et plus (16 = 10-4-2
 *   compte aussi), sauf une paire qu'on va séparer.
 */
export function matchDeviation(
  devs: Deviation[],
  values: readonly CardValue[],
  up: UpCard,
  ctx: { canDouble: boolean; canSplit: boolean },
): Deviation | null {
  const { total, soft } = handTotalFromValues(values);
  const isPair = values.length === 2 && values[0] === values[1];
  for (const d of devs) {
    if (d.up !== up || d.alt === 'insurance') continue;
    if (d.alt === 'split') {
      if (isPair && ctx.canSplit && values[0] === d.values[0]) return d;
      continue;
    }
    if (soft || (isPair && ctx.canSplit)) continue;
    const dTotal = d.values[0]! + d.values[1]!;
    if (total !== dTotal) continue;
    if (d.alt === 'double' && !ctx.canDouble) continue;
    return d;
  }
  return null;
}

/** L'action à jouer selon le compte. */
export function deviationAction(d: Deviation, tc: number): DevAction | 'no-insurance' {
  const deviate = d.dir === 'above' ? tc >= d.index : tc < d.index;
  return deviate ? d.alt : d.basic;
}
