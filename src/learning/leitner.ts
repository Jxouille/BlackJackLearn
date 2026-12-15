/**
 * Répétition espacée, système de Leitner (boîtes 0 à 5).
 *
 * Chaque case du carnet est une « fiche ». Bonne réponse → la fiche monte d'une
 * boîte et revient plus tard. Mauvaise réponse → elle retombe en boîte 1 et
 * revient tout de suite.
 *
 * Pour qu'une case soit « maîtrisée » (boîte 4), il faut des bonnes réponses
 * ESPACÉES DANS LE TEMPS : une fiche ne monte que si elle était « due »
 * (on ne gagne rien à répondre 10 fois de suite à la même question).
 */

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/** Délai avant la prochaine révision, selon la boîte. */
export const INTERVALS = [0, 0, 10 * MIN, 1 * DAY, 3 * DAY, 7 * DAY];
export const MASTERY_BOX = 4;
export const MAX_BOX = 5;

export interface CardState {
  box: number;
  /** Date (ms) à partir de laquelle la fiche est à revoir. */
  due: number;
  lastSeen: number;
  attempts: number;
  correct: number;
  /** Nombre de fois où une réponse fausse l'a fait retomber. */
  lapses: number;
  /** A déjà été maîtrisée au moins une fois (pour la couleur « rechute »). */
  wasMastered: boolean;
  /** Dernières réponses (true = juste), la plus récente à la fin. */
  history: boolean[];
}

export type ReviewOutcome = 'correct' | 'hinted' | 'wrong';

export function newCard(): CardState {
  return { box: 0, due: 0, lastSeen: 0, attempts: 0, correct: 0, lapses: 0, wasMastered: false, history: [] };
}

export function review(prev: CardState | undefined, outcome: ReviewOutcome, now: number): CardState {
  const c: CardState = prev ? { ...prev, history: [...prev.history] } : newCard();
  c.attempts++;
  c.lastSeen = now;
  const isDue = now >= c.due;

  if (outcome === 'correct') {
    c.correct++;
    if (isDue || c.box < 2) c.box = Math.min(MAX_BOX, c.box + 1);
    c.due = now + INTERVALS[c.box]!;
    if (c.box >= MASTERY_BOX) c.wasMastered = true;
  } else if (outcome === 'hinted') {
    // Avec un indice : pas de promotion, mais pas de sanction non plus. À revoir bientôt.
    c.due = now + INTERVALS[2]!;
  } else {
    if (c.box >= 2) c.lapses++;
    c.box = 1;
    c.due = now;
  }
  c.history.push(outcome === 'correct');
  if (c.history.length > 8) c.history.shift();
  return c;
}

export type Mastery = 'nouveau' | 'en-cours' | 'maitrise' | 'rechute';

export function masteryOf(c: CardState | undefined): Mastery {
  if (!c || c.attempts === 0) return 'nouveau';
  if (c.box >= MASTERY_BOX) return 'maitrise';
  if (c.wasMastered) return 'rechute';
  return 'en-cours';
}

/**
 * Priorité de tirage d'une fiche (plus c'est grand, plus elle a de chances de sortir).
 * Fiches dues et fragiles d'abord, puis nouvelles, puis le reste (rarement).
 */
export function priority(c: CardState | undefined, now: number): number {
  if (!c || c.attempts === 0) return 3;
  const due = now >= c.due;
  const fragile = 6 - c.box + c.lapses;
  if (due) return 4 + fragile;
  return 0.3;
}

/** Niveau affiché au joueur : 0 à 4 (4 = maîtrisée). */
export function levelOf(c: CardState | undefined): number {
  return c ? Math.min(MASTERY_BOX, c.box) : 0;
}

/**
 * Fiche réellement « à revoir » : déjà bien avancée (niveau 2+) et dont la date
 * de révision est passée. Les fiches de niveau 0-1 reviennent de toute façon
 * dans l'entraînement : on ne les compte pas, sinon le compteur gonfle pendant qu'on joue.
 */
export function isDueReview(c: CardState | undefined, now: number): boolean {
  return !!c && c.attempts > 0 && c.box >= 2 && now >= c.due;
}

/** « dans 10 min », « demain », « dans 3 jours » */
export function whenLabel(due: number, now: number): string {
  const ms = due - now;
  if (ms <= 60_000) return 'dans cette séance';
  if (ms < 60 * MIN) return `dans ${Math.round(ms / MIN)} min`;
  const days = Math.round(ms / DAY);
  if (days <= 1) return 'demain';
  return `dans ${days} jours`;
}

/** La dernière réponse était fausse, ou la fiche est retombée : « mes erreurs ». */
export function isMistake(c: CardState | undefined): boolean {
  if (!c || c.attempts === 0) return false;
  return c.history[c.history.length - 1] === false || (c.lapses > 0 && c.box < MASTERY_BOX);
}
