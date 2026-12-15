/** Examen : sans aide, chrono par décision, bilan à la fin. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cryptoRng, randInt } from '../../engine/rng.ts';
import type { Action } from '../../engine/round.ts';
import { allSituations } from '../../learning/situations.ts';
import { firstDecisionContext } from '../../strategy/basicStrategy.ts';
import { ActionBar, InsuranceBar } from '../components/ActionBar.tsx';
import { choiceLabel, WhyPanel, type Choice } from '../components/Coach.tsx';
import { Header } from '../components/common.tsx';
import { TableView } from '../components/TableView.tsx';
import { makeQuestion, type Question } from '../question.ts';
import { useApp } from '../state.tsx';

const N = 20;
const PASS = 0.9;

interface Answer {
  q: Question;
  chosen: Choice | null; // null = temps écoulé
  ok: boolean;
}

export function Exam() {
  const { rules, progress, update, recordDecision } = useApp();
  const secs = progress.settings.examSeconds;
  const rng = useRef(cryptoRng()).current;

  // Tirage : toutes les cases, en évitant les évidences (8 ou moins / 17 ou plus) trop fréquentes.
  const pool = useMemo(() => allSituations(rules).filter((s) => !['H8', 'H17'].includes(s.row) || rng() < 0.2), [rules, rng]);
  const draw = useCallback((): Question => makeQuestion(pool[randInt(rng, pool.length)]!, rules, rng), [pool, rules, rng]);

  const [started, setStarted] = useState(false);
  const [q, setQ] = useState<Question>(() => draw());
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [whyFor, setWhyFor] = useState<Answer | null>(null);
  const finished = answers.length >= N;

  const answer = useCallback(
    (c: Choice | null) => {
      if (finished) return;
      const ok = c === q.correct;
      recordDecision(q.sit.key, ok ? 'correct' : 'wrong', ok ? 10 : 0);
      const next = [...answers, { q, chosen: c, ok }];
      setAnswers(next);
      if (next.length >= N) {
        const score = next.filter((a) => a.ok).length / N;
        update((p) => ({ ...p, stats: { ...p.stats, bestExam: Math.max(p.stats.bestExam ?? 0, score) } }));
      } else {
        let nq = draw();
        while (nq.sit.key === q.sit.key) nq = draw();
        setQ(nq);
      }
    },
    [finished, q, answers, recordDecision, update, draw],
  );

  // Chrono : temps écoulé = réponse fausse.
  useEffect(() => {
    if (!started || finished) return;
    const t = window.setTimeout(() => answer(null), secs * 1000);
    return () => window.clearTimeout(t);
  }, [started, finished, q, secs, answer]);

  if (!started) {
    return (
      <div className="screen">
        <Header title="Examen" />
        <div className="content">
          <p>
            <b>{N} décisions</b>, <b>{secs} secondes</b> par décision, <b>aucune aide</b>. Le bilan arrive à la fin.
          </p>
          <p>Objectif : au moins {Math.round(PASS * 100)} % de bonnes réponses.</p>
          {progress.stats.bestExam !== null && <p className="muted">Meilleur score : {Math.round(progress.stats.bestExam * 100)} %</p>}
          <button className="btn primary big" onClick={() => setStarted(true)}>
            Commencer
          </button>
        </div>
      </div>
    );
  }

  if (finished) {
    const ok = answers.filter((a) => a.ok).length;
    const errors = answers.filter((a) => !a.ok);
    return (
      <div className="screen">
        <Header title="Bilan de l’examen" />
        <div className="content">
          <div className={`exam-score ${ok / N >= PASS ? 'pass' : 'fail'}`}>
            {ok} / {N}
            <span>{ok / N >= PASS ? 'Réussi' : 'Pas encore'}</span>
          </div>
          {errors.length > 0 && <h3>Tes erreurs</h3>}
          {errors.map((a, i) => (
            <div key={i} className="exam-error">
              <p>
                <b>
                  {a.q.insurance ? 'Assurance' : a.q.cards.map((c) => c.rank).join('-')} contre {a.q.up === 11 ? 'As' : a.q.up}
                </b>{' '}
                : tu as répondu {a.chosen ? `« ${choiceLabel(a.chosen)} »` : '(temps écoulé)'}, il fallait « {choiceLabel(a.q.correct)} ».
              </p>
              <p className="muted">{a.q.expl.explication}</p>
              <button className="btn ghost small" onClick={() => setWhyFor(a)}>
                Pourquoi ?
              </button>
            </div>
          ))}
          <button
            className="btn primary big"
            onClick={() => {
              setAnswers([]);
              setQ(draw());
            }}
          >
            Recommencer
          </button>
        </div>
        {whyFor && (
          <WhyPanel
            open
            onClose={() => setWhyFor(null)}
            values={whyFor.q.values}
            up={whyFor.q.up}
            rules={rules}
            chosen={whyFor.chosen ?? undefined}
            correct={whyFor.q.correct}
          />
        )}
      </div>
    );
  }

  const ctx = firstDecisionContext(q.values, rules);
  const allowed: Action[] = ['hit', 'stand'];
  if (ctx.canDouble) allowed.push('double');
  if (ctx.canSplit) allowed.push('split');
  if (ctx.canSurrender) allowed.push('surrender');

  return (
    <div className="screen play">
      <Header title={`Examen · ${answers.length + 1}/${N}`} />
      <div className="timer" key={answers.length}>
        <span style={{ animationDuration: `${secs}s` }} />
      </div>
      <TableView
        rules={rules}
        dealer={q.hole ? [q.upCard, q.hole] : [q.upCard]}
        dealerHidden={q.hole ? 1 : 0}
        showSlot={!rules.holeCard}
        hands={[{ cards: q.cards }]}
        key={answers.length}
      />
      <div className="panel">
        {q.insurance ? (
          <InsuranceBar onAnswer={(t) => answer(t ? 'insurance-yes' : 'insurance-no')} />
        ) : (
          <ActionBar allowed={allowed} onAction={answer} showSurrender={rules.surrender === 'late'} />
        )}
      </div>
    </div>
  );
}
