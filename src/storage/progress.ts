/**
 * Progression du joueur : stockée dans IndexedDB (via idb-keyval), avec
 * export / import JSON (iOS peut effacer les données d'une PWA peu utilisée).
 */
import { get, set, del } from 'idb-keyval';
import { DEFAULT_RULES, type PresetId, type Rules } from '../engine/rules.ts';
import type { CardState } from '../learning/leitner.ts';

export const SCHEMA = 1;
const KEY = 'bjl-progress';

export interface Settings {
  preset: PresetId;
  rules: Rules;
  /** Coach actif à la table libre. */
  coachFreePlay: boolean;
  /** Secondes par décision en examen. */
  examSeconds: number;
}

export interface Stats {
  decisions: number;
  correct: number;
  points: number;
  handsPlayed: number;
  bestExam: number | null;
  /** Jour courant (AAAA-MM-JJ, heure locale) et nombre de décisions ce jour-là. */
  day: string;
  dayCount: number;
  dayCorrect: number;
}

/** Date locale du jour, ex. « 2026-12-15 ». */
export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Avancement dans l'histoire. */
export interface StoryProgress {
  /** Chapitre en cours (null = aucun), scène et position dans la scène. */
  current: { chapter: number; scene: number; pc: number } | null;
  /** Chapitres terminés. */
  done: number[];
  /** Scènes déjà vues (pour le journal). */
  seen: string[];
  flags: string[];
  /** Relations avec les personnages (+/-). */
  rel: Record<string, number>;
  /** Nombre de prises tournées par épreuve (pour le clap « PRISE 3 »). */
  takes: Record<string, number>;
}

export function defaultStory(): StoryProgress {
  return { current: null, done: [], seen: [], flags: [], rel: {}, takes: {} };
}

/** Comptage : meilleurs scores par exercice et réglages. */
export interface CountingProgress {
  /** Meilleur score (0..1) par exercice. */
  best: Record<string, number>;
  /** Vitesse du défilé de cartes (ms par carte). */
  speedMs: number;
  /** Rampe de mise choisie. */
  ramp: string;
}

export function defaultCounting(): CountingProgress {
  return { best: {}, speedMs: 900, ramp: '1-8' };
}

export interface Progress {
  schema: number;
  cards: Record<string, CardState>;
  stats: Stats;
  settings: Settings;
  /** Bankroll virtuelle de la table libre (en euros fictifs). */
  bankroll: number;
  story: StoryProgress;
  counting: CountingProgress;
}

export const START_BANKROLL = 1000;

export function defaultProgress(): Progress {
  return {
    schema: SCHEMA,
    cards: {},
    stats: { decisions: 0, correct: 0, points: 0, handsPlayed: 0, bestExam: null, day: todayKey(), dayCount: 0, dayCorrect: 0 },
    settings: { preset: 'fr', rules: DEFAULT_RULES, coachFreePlay: true, examSeconds: 10 },
    bankroll: START_BANKROLL,
    story: defaultStory(),
    counting: defaultCounting(),
  };
}

/** Complète une progression ancienne/incomplète avec les valeurs par défaut. */
function normalize(p: Partial<Progress>): Progress {
  const d = defaultProgress();
  return {
    schema: SCHEMA,
    cards: p.cards ?? {},
    stats: { ...d.stats, ...p.stats },
    settings: { ...d.settings, ...p.settings, rules: { ...d.settings.rules, ...p.settings?.rules } },
    bankroll: typeof p.bankroll === 'number' ? p.bankroll : d.bankroll,
    story: { ...defaultStory(), ...p.story },
    counting: { ...defaultCounting(), ...p.counting, best: { ...p.counting?.best } },
  };
}

export async function loadProgress(): Promise<Progress> {
  try {
    const p = await get<Partial<Progress>>(KEY);
    return p ? normalize(p) : defaultProgress();
  } catch {
    return defaultProgress();
  }
}

export async function saveProgress(p: Progress): Promise<void> {
  await set(KEY, p);
}

export async function resetProgress(): Promise<void> {
  await del(KEY);
}

export function exportJSON(p: Progress): string {
  return JSON.stringify({ app: 'BlackJackLearn', exportedAt: new Date().toISOString(), progress: p }, null, 2);
}

/**
 * Fusionne deux progressions (ex. iPhone + PC) sans rien perdre :
 * pour chaque fiche, on garde la version la plus récemment révisée ;
 * les compteurs prennent le maximum ; les réglages restent ceux de l'appareil.
 */
export function mergeProgress(local: Progress, incoming: Progress): Progress {
  const cards = { ...local.cards };
  for (const [k, c] of Object.entries(incoming.cards)) {
    const mine = cards[k];
    if (!mine || c.lastSeen > mine.lastSeen) cards[k] = c;
  }
  const best = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.max(a, b));
  // Histoire : on garde l'appareil le plus avancé, et l'union des scènes vues.
  const ls = local.story;
  const is = incoming.story;
  const further = is.done.length > ls.done.length ? is : ls;
  const story = {
    ...further,
    done: [...new Set([...ls.done, ...is.done])].sort((a, b) => a - b),
    seen: [...new Set([...ls.seen, ...is.seen])],
    flags: [...new Set([...ls.flags, ...is.flags])],
  };
  const bestCount = { ...local.counting.best };
  for (const [k, v] of Object.entries(incoming.counting.best)) bestCount[k] = Math.max(bestCount[k] ?? 0, v);
  return {
    ...local,
    story,
    counting: { ...local.counting, best: bestCount },
    cards,
    stats: {
      decisions: Math.max(local.stats.decisions, incoming.stats.decisions),
      correct: Math.max(local.stats.correct, incoming.stats.correct),
      points: Math.max(local.stats.points, incoming.stats.points),
      handsPlayed: Math.max(local.stats.handsPlayed, incoming.stats.handsPlayed),
      bestExam: best(local.stats.bestExam, incoming.stats.bestExam),
      day: local.stats.day,
      dayCount: local.stats.dayCount,
      dayCorrect: local.stats.dayCorrect,
    },
  };
}

/** Lit un fichier exporté. Lève une erreur claire si ce n'est pas le bon format. */
export function importJSON(text: string): Progress {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Ce fichier n’est pas un JSON valide.');
  }
  const d = data as { app?: string; progress?: Partial<Progress> };
  if (d.app !== 'BlackJackLearn' || !d.progress || typeof d.progress !== 'object') {
    throw new Error('Ce fichier ne vient pas de BlackJackLearn.');
  }
  if ((d.progress.schema ?? 0) > SCHEMA) {
    throw new Error('Ce fichier vient d’une version plus récente de l’app : mets-la à jour d’abord.');
  }
  return normalize(d.progress);
}
