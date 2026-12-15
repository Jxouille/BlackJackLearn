/**
 * Jeu de règles d'une table + préréglages.
 *
 * Point clé : `holeCard`.
 *  - false = ENHC (« European No Hole Card ») : le dealer ne reçoit sa 2e carte
 *    qu'après que le joueur a fini. C'est la règle des casinos français.
 *  - true  = règle américaine : le dealer a une carte cachée et regarde tout de
 *    suite s'il a blackjack (« peek ») quand il montre un As ou un 10.
 */
export type DoubleRule = 'any' | '9-11' | '10-11';
export type SurrenderRule = 'none' | 'late';
export type ShuffleMode = 'hand' | 'csm';

export interface Rules {
  decks: number;
  /** Le dealer tire sur 17 souple (H17) ; sinon il reste (S17). */
  dealerHitsSoft17: boolean;
  holeCard: boolean;
  /**
   * ENHC seulement : si le dealer fait blackjack, le joueur perd TOUTES ses mises
   * (doubles et splits compris). Sinon « OBO » (Original Bets Only) : il ne perd
   * que sa mise initiale.
   */
  enhcLoseAll: boolean;
  /** Paiement du blackjack : 1.5 (3:2) ou 1.2 (6:5). */
  blackjackPays: number;
  doubleOn: DoubleRule;
  doubleAfterSplit: boolean;
  /** Nombre maximum de mains après splits (4 = on peut re-séparer jusqu'à 4 mains). */
  maxSplitHands: number;
  resplitAces: boolean;
  /** Peut-on tirer d'autres cartes sur des As séparés ? (presque jamais) */
  hitSplitAces: boolean;
  surrender: SurrenderRule;
  insurance: boolean;
  /** Sabot distribué à la main, ou machine à mélange continu (CSM). */
  shuffle: ShuffleMode;
  /** Pénétration : part du sabot distribuée avant la carte de coupe (0.5 à 0.9). */
  penetration: number;
}

export type PresetId = 'fr' | 'vegas-s17' | 'vegas-h17' | 'custom';

export const PRESETS: Record<Exclude<PresetId, 'custom'>, { label: string; rules: Rules }> = {
  fr: {
    label: 'Casino français (pas de carte cachée)',
    rules: {
      decks: 6,
      dealerHitsSoft17: false,
      holeCard: false,
      enhcLoseAll: true,
      blackjackPays: 1.5,
      doubleOn: '9-11',
      doubleAfterSplit: true,
      maxSplitHands: 4,
      resplitAces: false,
      hitSplitAces: false,
      surrender: 'none',
      insurance: true,
      shuffle: 'hand',
      penetration: 0.75,
    },
  },
  'vegas-s17': {
    label: 'Las Vegas — carte cachée, S17',
    rules: {
      decks: 6,
      dealerHitsSoft17: false,
      holeCard: true,
      enhcLoseAll: false,
      blackjackPays: 1.5,
      doubleOn: 'any',
      doubleAfterSplit: true,
      maxSplitHands: 4,
      resplitAces: false,
      hitSplitAces: false,
      surrender: 'none',
      insurance: true,
      shuffle: 'hand',
      penetration: 0.75,
    },
  },
  'vegas-h17': {
    label: 'Las Vegas — carte cachée, H17',
    rules: {
      decks: 6,
      dealerHitsSoft17: true,
      holeCard: true,
      enhcLoseAll: false,
      blackjackPays: 1.5,
      doubleOn: 'any',
      doubleAfterSplit: true,
      maxSplitHands: 4,
      resplitAces: false,
      hitSplitAces: false,
      surrender: 'none',
      insurance: true,
      shuffle: 'hand',
      penetration: 0.75,
    },
  },
};

export const DEFAULT_RULES: Rules = PRESETS.fr.rules;

/** Retrouve le préréglage correspondant exactement à des règles, sinon 'custom'. */
export function presetOf(rules: Rules): PresetId {
  for (const [id, p] of Object.entries(PRESETS)) {
    if (JSON.stringify(p.rules) === JSON.stringify(rules)) return id as PresetId;
  }
  return 'custom';
}

/**
 * Le double est-il permis pour cette main (2 cartes) ?
 * Pour '9-11' et '10-11', on ne compte que les totaux DURS : une main souple
 * (avec un As compté 11) ne peut pas être doublée. C'est l'interprétation la
 * plus prudente ; elle varie selon les casinos.
 */
export function doubleAllowedForTotal(rules: Rules, total: number, soft: boolean): boolean {
  switch (rules.doubleOn) {
    case 'any':
      return true;
    case '9-11':
      return !soft && total >= 9 && total <= 11;
    case '10-11':
      return !soft && total >= 10 && total <= 11;
  }
}

/** Résumé lisible des règles (pour l'en-tête de table). */
export function describeRules(r: Rules): string[] {
  return [
    `${r.decks} jeux`,
    r.holeCard ? 'carte cachée (peek)' : 'pas de carte cachée',
    r.dealerHitsSoft17 ? 'tire sur 17 souple' : 'reste sur 17 souple',
    `BJ payé ${r.blackjackPays === 1.5 ? '3:2' : r.blackjackPays === 1.2 ? '6:5' : r.blackjackPays}`,
    r.doubleOn === 'any' ? 'double sur toute main' : `double sur ${r.doubleOn}`,
    r.doubleAfterSplit ? 'double après split' : 'pas de double après split',
    r.surrender === 'late' ? 'abandon autorisé' : "pas d'abandon",
    ...(r.holeCard ? [] : [r.enhcLoseAll ? 'BJ du dealer : toutes mises perdues' : 'BJ du dealer : mise initiale seulement']),
  ];
}
