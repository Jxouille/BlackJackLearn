/**
 * Une série de N décisions sur une table (utilisée par les « prises » et les
 * épreuves de l'histoire). Mode 'take' : coach actif. Mode 'exam' : chrono,
 * pas d'aide. Chaque réponse compte aussi pour le carnet (Leitner).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cryptoRng } from '../../engine/rng.ts';
import type { Rules } from '../../engine/rules.ts';
import type { Action } from '../../engine/round.ts';
import { candidates, pickSituation } from '../../learning/picker.ts';
import { allSituations, type Situation } from '../../learning/situations.ts';
import { firstDecisionContext } from '../../strategy/basicStrategy.ts';
import type { FamilyId } from '../../strategy/principles.ts';
import type { TableDesign } from '../../story/types.ts';
import { makeQuestion, type Question } from '../question.ts';
import { useApp } from '../state.tsx';
import { ActionBar, InsuranceBar } from './ActionBar.tsx';
import { CoachBubble, WhyPanel, type Choice } from './Coach.tsx';
import { useKeys } from './common.tsx';
import { Burst } from './fx.tsx';
import { TableView } from './TableView.tsx';

export function DecisionRun({
  rules,
  design,
  dealerName,
  families,
  count,
  goal,
  mode,
  seconds = 10,
  onDone,
}: {
  rules: Rules;
  design?: TableDesign;
  dealerName?: string;
  families?: FamilyId[];
  count: number;
  goal: number;
  mode: 'take' | 'exam';
  seconds?: number;
  onDone: (score: number, passed: boolean) => void;
}) {
  const { progress, recordDecision } = useApp();
  const rng = useRef(cryptoRng()).current;
  const cardsRef = useRef(progress.cards);
  cardsRef.current = progress.cards;

  const pool = useMemo<Situation[]>(() => {
    if (!families || families.length === 0) return allSituations(rules);
    const seen = new Map<string, Situation>();
    for (const f of families) for (const s of candidates(rules, { kind: 'family', family: f }, {})) seen.set(s.key, s);
    return [...seen.values()];
  }, [rules, families]);

  const draw = useCallback(
    (avoid?: string): Question => makeQuestion(pickSituation(pool, cardsRef.current, Date.now(), rng, avoid)!, rules, rng),
    [pool, rules, rng],
  );

  const [q, setQ] = useState<Question>(() => draw());
  const [results, setResults] = useState<boolean[]>([]);
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [chosen, setChosen] = useState<Choice | null>(null);
  const [why, setWhy] = useState(false);
  const [burst, setBurst] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  const finishOrNext = useCallback(
    (res: boolean[]) => {
      if (res.length >= count) {
        const score = res.filter(Boolean).length;
        onDone(score, score >= goal);
        return;
      }
      setQ((cur) => draw(cur.sit.key));
      setPhase('ask');
      setChosen(null);
      setWhy(false);
    },
    [count, goal, onDone, draw],
  );

  const answer = useCallback(
    (c: Choice | null) => {
      if (phase !== 'ask') return;
      const ok = c === q.correct;
      recordDecision(q.sit.key, ok ? 'correct' : 'wrong', ok ? 10 : 0);
      const res = [...results, ok];
      setResults(res);
      setChosen(c);
      if (mode === 'exam') {
        finishOrNext(res);
        return;
      }
      if (ok) {
        setPhase('right');
        setBurst((b) => b + 1);
        timer.current = window.setTimeout(() => finishOrNext(res), 850);
      } else {
        setPhase('wrong');
      }
    },
    [phase, q, results, recordDecision, mode, finishOrNext],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Chrono en mode épreuve.
  useEffect(() => {
    if (mode !== 'exam') return;
    const t = window.setTimeout(() => answer(null), seconds * 1000);
    return () => window.clearTimeout(t);
  }, [mode, q, seconds, answer]);

  const keys = useMemo(
    () => ({
      p: () => phase === 'wrong' && setWhy(true),
      enter: () => phase === 'wrong' && finishOrNext(results),
    }),
    [phase, finishOrNext, results],
  );
  useKeys(keys, !why);

  const ctx = firstDecisionContext(q.values, rules);
  const allowed: Action[] = ['hit', 'stand'];
  if (ctx.canDouble) allowed.push('double');
  if (ctx.canSplit) allowed.push('split');
  if (ctx.canSurrender) allowed.push('surrender');

  return (
    // En développement seulement : la bonne réponse est exposée pour les tests automatisés.
    <div className="decision-run" data-correct={import.meta.env.DEV ? q.correct : undefined}>
      <div className="run-strip" aria-label={`${results.filter(Boolean).length} justes sur ${results.length}`}>
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={`run-dot${i < results.length ? (results[i] ? ' ok' : ' ko') : i === results.length ? ' cur' : ''}`} />
        ))}
        <span className="run-goal">
          objectif {goal}/{count}
        </span>
      </div>
      {mode === 'exam' && (
        <div className="timer" key={`timer-${results.length}`}>
          <span style={{ animationDuration: `${seconds}s` }} />
        </div>
      )}
      <TableView
        key={`table-${results.length}`}
        rules={rules}
        design={design}
        dealerLabel={dealerName}
        dealer={q.hole ? [q.upCard, q.hole] : [q.upCard]}
        dealerHidden={q.hole ? 1 : 0}
        showSlot={!rules.holeCard}
        hands={[{ cards: q.cards }]}
        fx={phase === 'wrong' ? 'shake s0' : phase === 'right' ? 'glow' : ''}
      />
      <div className="panel">
        {phase === 'right' && (
          <div className="feedback-ok" role="status">
            <Burst trigger={burst} count={10} />✓ Juste
          </div>
        )}
        {phase === 'wrong' && chosen && (
          <CoachBubble
            chosen={chosen}
            correct={q.correct}
            explication={q.expl.explication}
            onWhy={() => setWhy(true)}
            onNext={() => finishOrNext(results)}
          />
        )}
        {phase === 'ask' &&
          (q.insurance ? (
            <InsuranceBar onAnswer={(t) => answer(t ? 'insurance-yes' : 'insurance-no')} />
          ) : (
            <ActionBar allowed={allowed} onAction={answer} showSurrender={rules.surrender === 'late'} />
          ))}
      </div>
      <WhyPanel open={why} onClose={() => setWhy(false)} values={q.values} up={q.up} rules={rules} chosen={chosen ?? undefined} correct={q.correct} />
    </div>
  );
}
