/**
 * Tableaux de stratégie de base de référence (publiés), 4 à 8 jeux, double
 * après split autorisé. Sources : tableaux standards (Wizard of Odds, Griffin,
 * Schlesinger) pour la règle américaine S17 / H17 et pour l'ENHC européen
 * (« toutes mises perdues » sur blackjack du dealer).
 *
 * Codes :
 *   H  = tirer          S  = rester
 *   D  = doubler, sinon tirer       Ds = doubler, sinon rester
 *   P  = séparer
 *   Rh = abandonner si permis, sinon tirer
 *   Rs = abandonner si permis, sinon rester
 *   Rp = abandonner si permis, sinon séparer
 *
 * Colonnes : carte du dealer 2, 3, 4, 5, 6, 7, 8, 9, 10, As.
 */
export type Code = 'H' | 'S' | 'D' | 'Ds' | 'P' | 'Rh' | 'Rs' | 'Rp';

export interface StrategyTable {
  id: string;
  label: string;
  /** hard[total] pour 5..21 */
  hard: Record<number, Code[]>;
  /** soft[total] pour 13 (A-2) .. 21 */
  soft: Record<number, Code[]>;
  /** pair[valeur] pour 1 (As) .. 10 */
  pair: Record<number, Code[]>;
}

const row = (s: string): Code[] => {
  const r = s.trim().split(/\s+/) as Code[];
  if (r.length !== 10) throw new Error(`Ligne de tableau invalide : ${s}`);
  return r;
};
const all = (c: Code) => row(Array(10).fill(c).join(' '));

//                                2  3  4  5  6  7  8  9  10 A
const HC_S17: StrategyTable = {
  id: 'hc-s17',
  label: 'Carte cachée, S17, 4-8 jeux',
  hard: {
    5: all('H'), 6: all('H'), 7: all('H'), 8: all('H'),
    9:  row('H  D  D  D  D  H  H  H  H  H'),
    10: row('D  D  D  D  D  D  D  D  H  H'),
    11: row('D  D  D  D  D  D  D  D  D  H'),
    12: row('H  H  S  S  S  H  H  H  H  H'),
    13: row('S  S  S  S  S  H  H  H  H  H'),
    14: row('S  S  S  S  S  H  H  H  H  H'),
    15: row('S  S  S  S  S  H  H  H  Rh H'),
    16: row('S  S  S  S  S  H  H  Rh Rh Rh'),
    17: all('S'), 18: all('S'), 19: all('S'), 20: all('S'), 21: all('S'),
  },
  soft: {
    13: row('H  H  H  D  D  H  H  H  H  H'),
    14: row('H  H  H  D  D  H  H  H  H  H'),
    15: row('H  H  D  D  D  H  H  H  H  H'),
    16: row('H  H  D  D  D  H  H  H  H  H'),
    17: row('H  D  D  D  D  H  H  H  H  H'),
    18: row('S  Ds Ds Ds Ds S  S  H  H  H'),
    19: all('S'), 20: all('S'), 21: all('S'),
  },
  pair: {
    1:  all('P'),
    2:  row('P  P  P  P  P  P  H  H  H  H'),
    3:  row('P  P  P  P  P  P  H  H  H  H'),
    4:  row('H  H  H  P  P  H  H  H  H  H'),
    5:  row('D  D  D  D  D  D  D  D  H  H'),
    6:  row('P  P  P  P  P  H  H  H  H  H'),
    7:  row('P  P  P  P  P  P  H  H  H  H'),
    8:  all('P'),
    9:  row('P  P  P  P  P  S  P  P  S  S'),
    10: all('S'),
  },
};

/** H17 : quelques cases changent par rapport à S17. */
const HC_H17: StrategyTable = (() => {
  const t: StrategyTable = structuredClone({ ...HC_S17, id: 'hc-h17', label: 'Carte cachée, H17, 4-8 jeux' });
  t.hard[11] = all('D');
  t.hard[15] = row('S  S  S  S  S  H  H  H  Rh Rh');
  t.hard[17] = row('S  S  S  S  S  S  S  S  S  Rs');
  t.soft[18] = row('Ds Ds Ds Ds Ds S  S  H  H  H');
  t.soft[19] = row('S  S  S  S  Ds S  S  S  S  S');
  t.pair[8] = row('P  P  P  P  P  P  P  P  P  Rp');
  return t;
})();

/**
 * ENHC (France) : pas de carte cachée, toutes mises perdues sur blackjack.
 * Différences avec la règle américaine : on ne double pas 10 et 11 contre
 * 10/As, on ne sépare pas les As contre un As, ni les 8 contre 10/As.
 * (Tableau prévu sans abandon.)
 */
const ENHC_S17: StrategyTable = (() => {
  const t: StrategyTable = structuredClone({ ...HC_S17, id: 'enhc-s17', label: 'Pas de carte cachée (ENHC), S17, 4-8 jeux' });
  t.hard[11] = row('D  D  D  D  D  D  D  D  H  H');
  t.hard[15] = row('S  S  S  S  S  H  H  H  H  H');
  t.hard[16] = row('S  S  S  S  S  H  H  H  H  H');
  t.pair[1] = row('P  P  P  P  P  P  P  P  P  H');
  t.pair[8] = row('P  P  P  P  P  P  P  P  H  H');
  return t;
})();

export const TABLES = { HC_S17, HC_H17, ENHC_S17 };
