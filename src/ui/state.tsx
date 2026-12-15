/**
 * État global de l'app : progression (chargée depuis IndexedDB, sauvegardée à
 * chaque changement) + navigation entre écrans.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Rules } from '../engine/rules.ts';
import { review, type ReviewOutcome } from '../learning/leitner.ts';
import type { TrainingFilter } from '../learning/picker.ts';
import { loadProgress, saveProgress, todayKey, type Progress } from '../storage/progress.ts';

export type Screen =
  | { name: 'home' }
  | { name: 'story' }
  | { name: 'train'; filter?: TrainingFilter }
  | { name: 'free' }
  | { name: 'exam' }
  | { name: 'notebook' }
  | { name: 'principles' }
  | { name: 'about' }
  | { name: 'settings' };

interface AppCtx {
  progress: Progress;
  rules: Rules;
  screen: Screen;
  go: (s: Screen) => void;
  update: (fn: (p: Progress) => Progress) => void;
  /** Enregistre une décision (fiche Leitner + stats). */
  recordDecision: (key: string, outcome: ReviewOutcome, points: number) => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp hors du AppProvider');
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const loaded = useRef(false);

  useEffect(() => {
    // Demande au navigateur de ne pas effacer nos données (utile sur iOS).
    void navigator.storage?.persist?.().catch(() => false);
    void loadProgress().then((p) => {
      loaded.current = true;
      setProgress(p);
    });
  }, []);

  // Sauvegarde automatique (après le premier chargement seulement).
  useEffect(() => {
    if (progress && loaded.current) void saveProgress(progress);
  }, [progress]);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    setProgress((p) => (p ? fn(p) : p));
  }, []);

  const recordDecision = useCallback(
    (key: string, outcome: ReviewOutcome, points: number) => {
      update((p) => {
        const ok = outcome === 'wrong' ? 0 : 1;
        // Nouveau jour : le compteur « aujourd'hui » repart de zéro.
        const today = todayKey();
        const sameDay = p.stats.day === today;
        return {
          ...p,
          cards: { ...p.cards, [key]: review(p.cards[key], outcome, Date.now()) },
          stats: {
            ...p.stats,
            decisions: p.stats.decisions + 1,
            correct: p.stats.correct + ok,
            points: p.stats.points + points,
            day: today,
            dayCount: (sameDay ? p.stats.dayCount : 0) + 1,
            dayCorrect: (sameDay ? p.stats.dayCorrect : 0) + ok,
          },
        };
      });
    },
    [update],
  );

  const go = useCallback((s: Screen) => {
    setScreen(s);
    window.scrollTo(0, 0);
  }, []);

  if (!progress) return <div className="loading">Chargement…</div>;

  return (
    <Ctx.Provider value={{ progress, rules: progress.settings.rules, screen, go, update, recordDecision }}>
      {children}
    </Ctx.Provider>
  );
}
