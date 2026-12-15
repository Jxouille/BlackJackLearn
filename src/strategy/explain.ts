/**
 * Génère les explications du coach, en langage naturel, à partir de principes
 * (et non « parce que le tableau le dit »).
 *
 * Pour chaque situation on produit :
 *  - `explication` : pourquoi la bonne décision est la bonne ;
 *  - 3 niveaux d'indice : une question qui guide → le principe → la réponse.
 */
import { upCardLabel, type CardValue, type UpCard } from '../engine/cards.ts';
import type { Rules } from '../engine/rules.ts';
import { ACTION_LABELS, type Action } from '../engine/round.ts';
import { dealerBustChance } from '../sim/exactEV.ts';
import { familiesOf, familyById } from './principles.ts';
import { firstDecisionContext } from './basicStrategy.ts';

export interface Explanation {
  explication: string;
  indices: [string, string, string];
  /** Vrai si la case est une exception à la règle générale de sa famille. */
  exception: boolean;
}

const pct = (x: number) => `${Math.round(x * 100)} %`;
/** « un 6 », « un As », « un 8 » */
const carte = (up: UpCard) => (up === 11 ? 'un As' : up === 8 ? 'un 8' : `un ${up}`);
const faible = (up: UpCard) => up >= 2 && up <= 6;

function sumOf(values: CardValue[]) {
  const hard = values.reduce<number>((s, v) => s + v, 0);
  const soft = values.includes(1) && hard + 10 <= 21;
  return { hard, total: soft ? hard + 10 : hard, soft };
}

export function explainInsurance(): Explanation {
  return {
    explication:
      'L’assurance paie 2 contre 1, mais la 2e carte du dealer ne vaut 10 qu’environ 4 fois sur 13 (31 %). Pour être rentable, il faudrait plus d’une chance sur 3. Sur le long terme, elle te coûte environ 7 % de ce que tu assures : tu refuses.',
    indices: [
      'Combien de cartes sur 13 valent 10 ? Est-ce plus ou moins d’une sur trois ?',
      familyById('assurance').regle,
      'Non : on refuse l’assurance.',
    ],
    exception: false,
  };
}

/**
 * Explication d'une décision. `values` = cartes du joueur, `correct` = bonne action.
 */
export function explain(
  values: CardValue[],
  up: UpCard,
  rules: Rules,
  correct: Action,
  /** Le double est-il possible ici ? (par défaut : selon les règles, sur 2 cartes) */
  canDouble?: boolean,
): Explanation {
  const { total, soft } = sumOf(values);
  const ctx = { ...firstDecisionContext(values, rules), ...(canDouble === undefined ? {} : { canDouble }) };
  const bust = dealerBustChance(up, rules);
  const u = carte(up);
  const enhc = !rules.holeCard && rules.enhcLoseAll;
  const pair = values.length === 2 && values[0] === values[1];
  const pv = values[0]!;
  const rep = `${ACTION_LABELS[correct]}.`;
  const doubleRefused = !ctx.canDouble;

  // Petite aide commune aux cas « dealer faible / fort ».
  const dealerFaible = `Le dealer montre ${u}. C’est une de ses cartes faibles : il doit tirer jusqu’à 17 et saute dans ${pct(bust)} des cas.`;
  const dealerFort = `Le dealer montre ${u} : une carte forte. Il ne saute que dans ${pct(bust)} des cas et finit souvent entre 17 et 21.`;

  let explication = '';
  let question = '';
  let principe = '';
  let exception = false;
  const fam = familiesOf(pair ? `P${pv}` : soft ? `S${total}` : `H${total}`, up, rules);

  if (correct === 'surrender') {
    explication = `${total} contre ${upCardLabel(up)}, c’est l’une des pires situations du jeu : tu perds plus de la moitié du temps quoi que tu fasses. L’abandon te rend la moitié de ta mise : c’est la perte la plus petite.`;
    question = 'Quelle est ta chance de gagner cette main, quoi que tu fasses ? Plus ou moins de 25 % ?';
    principe = familyById('assurance').exceptions[0]!;
    exception = true;
  } else if (pair) {
    ({ explication, question, principe, exception } = explainPair(pv, up, correct, enhc, u));
  } else if (soft) {
    ({ explication, question, principe, exception } = explainSoft(total, up, correct, doubleRefused, u));
  } else if (total <= 8) {
    explication = `Avec ${total}, aucune carte ne peut te faire dépasser 21. Tu n’as rien à perdre à tirer.`;
    question = 'Existe-t-il une carte qui peut te faire sauter ?';
    principe = familyById('extremes').regle;
  } else if (total >= 17) {
    explication = `Avec ${total}, la plupart des cartes te feraient sauter. Tu restes, quelle que soit la carte du dealer.`;
    question = `Combien de cartes te feraient dépasser 21 si tu tirais avec ${total} ?`;
    principe = familyById('extremes').regle;
  } else if (total >= 9 && total <= 11) {
    ({ explication, question, principe, exception } = explainDouble(total, up, correct, doubleRefused, enhc, u));
  } else if (total === 12) {
    principe = familyById('douze').regle;
    question = `Avec 12, quelles cartes te font sauter ? Et ${u}, c’est faible ou fort ?`;
    if (correct === 'stand') {
      explication = `${dealerFaible} Avec 12, seules les cartes valant 10 te feraient sauter, mais ça fait quand même 4 cartes sur 13. Inutile de prendre ce risque : tu restes et tu le laisses sauter.`;
    } else if (faible(up)) {
      exception = true;
      explication = `Exception à retenir : 12 contre 2 ou 3, tu tires. Avec 12, seules les cartes valant 10 te font sauter (4 sur 13), et un ${up} n’est pas assez faible (${pct(bust)} de bust) pour justifier d’attendre.`;
      principe = familyById('douze').exceptions[0]!;
    } else {
      explication = `${dealerFort} Rester sur 12, c’est perdre chaque fois qu’il ne saute pas. Avec 12 tu ne sautes qu’avec une carte valant 10 : tu tires.`;
    }
  } else {
    // 13 à 16
    principe = familyById('faible-fort').regle;
    question = `${upCardLabel(up)}, c’est une carte faible ou forte pour le dealer ? Qui doit prendre le risque de sauter ?`;
    if (correct === 'stand') {
      explication = `${dealerFaible} Avec ${total}, tu laisses le risque de son côté : tu restes.`;
    } else {
      explication = `${dealerFort} Rester sur ${total}, c’est perdre presque à chaque fois qu’il ne saute pas (environ ${pct(1 - bust)} du temps). Tirer est risqué, mais c’est le moindre mal : tu tires.`;
      if (total === 16 && up === 10) {
        explication += ' (16 contre 10 est la décision la plus serrée du jeu : tirer ne gagne que de très peu.)';
      }
    }
  }

  if (enhc && fam.includes('enhc')) exception = true;

  return { explication, indices: [question, principe, `Réponse : ${rep}`], exception };
}

function explainDouble(total: number, up: UpCard, correct: Action, refused: boolean, enhc: boolean, u: string) {
  const principe = familyById('doubles').regle;
  let explication: string;
  let exception = false;
  const question = `Avec ${total}, quelle carte espères-tu ? Et ${u}, est-ce que ça le met en difficulté ?`;
  if (correct === 'double') {
    explication =
      total === 11
        ? `Avec 11, une carte valant 10 (près d’une sur trois) te donne 21, et presque toutes les autres te laissent une bonne main. Face à ${u}, tu as l’avantage : c’est le moment de mettre plus d’argent. Tu doubles.`
        : total === 10
          ? `Avec 10, une carte valant 10 ou un As te donne 20 ou 21. Face à ${u}, tu as l’avantage : tu doubles pour en profiter.`
          : `Avec 9, tu n’as qu’un petit avantage : il ne vaut la peine de doubler que contre un dealer vraiment faible comme ${u}.`;
  } else {
    if (refused) {
      explication = `Ici, les règles de la table ne permettent pas de doubler cette main. Avec ${total}, aucune carte ne peut te faire sauter : tu tires.`;
    } else if (enhc && total === 11 && (up === 10 || up === 11)) {
      exception = true;
      explication = `Ici, pas de carte cachée : s’il fait blackjack, tu perds aussi ce que tu as doublé. Contre ${u}, doubler 11 devient trop risqué : tu tires simplement.`;
    } else if (total === 11 && up === 11) {
      exception = true;
      explication = `Contre un As, le dealer est très fort. Avec la règle « reste sur 17 souple », doubler 11 rapporte un peu moins que tirer simplement : tu tires.`;
    } else if (total === 10) {
      exception = true;
      explication = `Contre ${u}, le dealer est trop fort : il finit souvent à 20 ou 21. Ton 10 n’est pas assez avantageux pour doubler : tu tires.`;
    } else {
      exception = up === 2;
      explication =
        up === 2
          ? 'Avec 9 contre 2, le dealer n’est pas assez faible : l’avantage est trop mince pour doubler. Tu tires.'
          : `Avec 9 contre ${u}, le dealer est trop fort pour doubler. Aucune carte ne te fait sauter : tu tires.`;
    }
  }
  return { explication, question, principe, exception };
}

function explainSoft(total: number, up: UpCard, correct: Action, refused: boolean, u: string) {
  const fam = familyById('souples');
  const label = `A-${total - 11}`;
  const base = `${label}, c’est une main souple : l’As peut redevenir 1, donc tirer une carte ne peut pas te faire sauter.`;
  let explication: string;
  let exception = false;
  const question = `Avec ${label}, une carte peut-elle te faire sauter ? Et ${total}, est-ce une main qui gagne contre ${u} ?`;
  if (total >= 19) {
    explication = `${label} vaut ${total} : c’est déjà une très bonne main. Tu restes.`;
    if (correct === 'double') {
      exception = true;
      explication = `${label} vaut ${total}, mais contre ${u} le dealer saute tellement souvent qu’il vaut mieux doubler (règle « tire sur 17 souple »).`;
    }
  } else if (total === 18) {
    exception = true;
    if (correct === 'stand') {
      explication =
        up === 2 || up === 7 || up === 8
          ? `${label} vaut 18. Contre ${u}, le dealer finit souvent à 17 ou 18 : ton 18 gagne ou fait égalité. Tu restes.`
          : `${label} vaut 18 et le dealer est faible avec ${u}. Doubler serait encore mieux, mais ${refused ? 'la table ne le permet pas sur une main souple' : 'ce n’est pas permis ici'} : tu restes.`;
    } else if (correct === 'double') {
      explication = `${base} Contre ${u}, le dealer saute souvent : tu doubles pour profiter de sa faiblesse, sans risque de sauter.`;
    } else {
      explication = `${label} vaut 18, mais contre ${u} le dealer finit souvent à 19 ou 20 : 18 perd souvent. Comme tu ne peux pas sauter en tirant une carte, tu tires pour améliorer.`;
    }
  } else if (correct === 'double') {
    explication = `${base} ${total} n’est pas une bonne main, mais contre ${u} le dealer saute souvent : tu doubles pour en profiter.`;
  } else {
    explication = `${base} Et ${total} n’est pas une main qui gagne : tu tires pour l’améliorer${refused && up >= 3 && up <= 6 ? ' (doubler n’est pas permis ici sur une main souple)' : ''}.`;
  }
  return { explication, question, principe: fam.regle, exception };
}

function explainPair(pv: CardValue, up: UpCard, correct: Action, enhc: boolean, u: string) {
  const fam = familyById('paires');
  let explication: string;
  let exception = false;
  let principe = fam.regle;
  const nom = pv === 1 ? 'deux As' : `deux ${pv}`;
  const question = `Est-ce que ${pv === 1 ? '12' : 2 * pv} est une bonne main ? Et deux mains qui commencent chacune par ${pv === 1 ? 'un As' : `un ${pv}`}, ce serait mieux ?`;
  const fe = familyById('enhc');

  switch (pv) {
    case 1:
      if (correct === 'split') {
        explication = 'Deux As font 12, une main médiocre. Séparés, ce sont deux mains qui commencent par un As : la meilleure base possible. Tu sépares toujours.';
      } else {
        exception = true;
        principe = fe.regle;
        explication = `Exception sans carte cachée : contre un As, le dealer fait souvent blackjack, et tu perdrais tes deux mises. Tu tires simplement.`;
      }
      break;
    case 8:
      if (correct === 'split' || correct === 'surrender') {
        explication = '16 est la pire main du jeu. Deux mains qui commencent par un 8 valent bien mieux : tu sépares.';
      } else {
        exception = true;
        principe = fe.regle;
        explication = `Exception sans carte cachée : contre ${u}, s’il fait blackjack tu perds les deux mises. 16 reste mauvais, mais séparer coûte encore plus cher : tu tires.`;
      }
      break;
    case 10:
      explication = '20, c’est une excellente main : elle gagne la grande majorité du temps. Ne la casse jamais : tu restes.';
      break;
    case 5:
      explication = `Deux 5 font 10 : une très bonne main pour doubler. Séparés, ce seraient deux mains qui commencent par un 5, c’est mauvais. Traite-la comme un 10 : ${correct === 'double' ? 'tu doubles' : 'tu tires'}.`;
      break;
    case 9:
      if (correct === 'split') {
        explication = `18 est correct, mais contre ${u}, deux mains qui commencent par un 9 rapportent plus. Tu sépares.`;
      } else {
        exception = true;
        explication =
          up === 7
            ? 'Contre un 7, le dealer finit souvent à 17 : ton 18 gagne déjà. Tu restes.'
            : `Contre ${u}, le dealer est trop fort : deux mains de 9 ne feraient pas mieux que ton 18. Tu restes.`;
      }
      break;
    default:
      if (correct === 'split') {
        explication = `${nom} font ${2 * pv}, une main faible. Contre ${u}, le dealer est en difficulté : en séparant, tu mets plus d’argent sur la table au bon moment. Tu sépares.`;
      } else {
        explication = `${nom} font ${2 * pv}. Contre ${u}, séparer reviendrait à jouer deux mains faibles contre un dealer ${faible(up) ? 'pas assez faible' : 'fort'}. Tu ${correct === 'double' ? 'doubles' : 'tires'}.`;
      }
      if (pv === 4) exception = true;
  }
  if (!enhc && principe === fe.regle) principe = fam.regle;
  return { explication, question, principe, exception };
}
