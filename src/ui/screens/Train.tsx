/**
 * Entraînement ciblé : je joue d'abord, le coach réagit ensuite.
 * Aucune bonne réponse n'est montrée à l'avance.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { cryptoRng } from '../../engine/rng.ts';
import { levelOf, masteryOf, MASTERY_BOX, whenLabel, type CardState } from '../../learning/leitner.ts';
import { candidates, pickSituation, type TrainingFilter } from '../../learning/picker.ts';
import { familiesFor } from '../../strategy/principles.ts';
import { ActionBar, InsuranceBar } from '../components/ActionBar.tsx';
import { CoachBubble, HintBox, WhyPanel, type Choice } from '../components/Coach.tsx';
import { Header, useKeys } from '../components/common.tsx';
import { Burst, Flash } from '../components/fx.tsx';
import { TableView } from '../components/TableView.tsx';
import { makeQuestion, POINTS, type Question } from '../question.ts';
import { useApp } from '../state.tsx';
import type { Action } from '../../engine/round.ts';
import { firstDecisionContext } from '../../strategy/basicStrategy.ts';

export function Train({ filter }: { filter?: TrainingFilter }) {
  const { go } = useApp();
  if (!filter) return <FilterPicker onPick={(f) => go({ name: 'train', filter: f })} />;
  return <Drill key={JSON.stringify(filter)} filter={filter} />;
}

function FilterPicker({ onPick }: { onPick: (f: TrainingFilter) => void }) {
  const { rules, progress } = useApp();
  const count = (f: TrainingFilter) => {
    const list = candidates(rules, f, progress.cards);
    const mastered = list.filter((s) => masteryOf(progress.cards[s.key]) === 'maitrise').length;
    return { n: list.length, mastered };
  };
  const mistakes = count({ kind: 'mistakes' }).n;
  return (
    <div className="screen">
      <Header title="Entraînement" />
      <div className="list">
        <button className="list-item" onClick={() => onPick({ kind: 'all' })}>
          <b>Révision du jour</b>
          <span className="muted">Toutes les situations, celles à revoir en priorité</span>
        </button>
        <button className="list-item" disabled={mistakes === 0} onClick={() => onPick({ kind: 'mistakes' })}>
          <b>Mes erreurs</b>
          <span className="muted">{mistakes === 0 ? 'Aucune erreur à revoir pour l’instant' : `${mistakes} situation(s) à retravailler`}</span>
        </button>
        <h3 className="list-title">Par famille de principes</h3>
        {familiesFor(rules).map((f, i) => {
          const c = count({ kind: 'family', family: f.id });
          return (
            <button key={f.id} className="list-item" onClick={() => onPick({ kind: 'family', family: f.id })}>
              <b>
                {i + 1}. {f.titre}
              </b>
              <span className="progress-mini">
                <span style={{ width: `${(c.mastered / Math.max(1, c.n)) * 100}%` }} />
              </span>
              <span className="muted small">
                {c.mastered} / {c.n} maîtrisées
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

type Phase = 'ask' | 'right' | 'wrong';

/** Petites variations pour que « bien joué » ne soit pas toujours le même. */
const PRAISE = ['Bien joué', 'Exact', 'Parfait', 'Bien vu', 'Juste', 'Impeccable', 'Propre'];

/** Niveau de la case (0 à 4) après la réponse, et quand elle reviendra. */
function CardProgress({ card, hinted, wrong }: { card?: CardState; hinted?: boolean; wrong?: boolean }) {
  if (!card) return null;
  const lvl = levelOf(card);
  const dots = Array.from({ length: MASTERY_BOX }, (_, i) => (
    <span key={i} className={`dot${i < lvl ? ' on' : ''}`} />
  ));
  let text: string;
  if (lvl >= MASTERY_BOX) text = `Case maîtrisée ! Elle reviendra ${whenLabel(card.due, Date.now())}.`;
  else if (wrong) text = 'Cette case repart au niveau 1 : elle va revenir vite.';
  else if (hinted) text = 'Avec un indice, la case ne monte pas de niveau.';
  else text = `Niveau ${lvl}/${MASTERY_BOX} · elle reviendra ${whenLabel(card.due, Date.now())}.`;
  return (
    <div className={`card-progress${wrong ? ' wrong' : ''}`}>
      <span className="dots" aria-label={`niveau ${lvl} sur ${MASTERY_BOX}`}>
        {dots}
      </span>
      <span>{text}</span>
    </div>
  );
}

function Drill({ filter }: { filter: TrainingFilter }) {
  const { rules, progress, recordDecision, go } = useApp();
  const rng = useRef(cryptoRng()).current;
  const cardsRef = useRef(progress.cards);
  cardsRef.current = progress.cards;
  // Le filtre « mes erreurs » est figé au démarrage (sinon la liste se vide en cours de route).
  // eslint-disable-next-line react-hooks/exhaustive-deps -- volontaire : figé au démarrage
  const pool = useMemo(() => candidates(rules, filter, progress.cards), [rules, filter]);

  const next = useCallback(
    (avoid?: string): Question | null => {
      const s = pickSituation(pool, cardsRef.current, Date.now(), rng, avoid);
      return s ? makeQuestion(s, rules, rng) : null;
    },
    [pool, rules, rng],
  );

  const [q, setQ] = useState<Question | null>(() => next());
  const [phase, setPhase] = useState<Phase>('ask');
  const [hint, setHint] = useState(0);
  const [chosen, setChosen] = useState<Choice | null>(null);
  const [why, setWhy] = useState(false);
  const [session, setSession] = useState({ n: 0, ok: 0, streak: 0, points: 0 });
  const timer = useRef<number | undefined>(undefined);
  // Effets visuels : gerbe (bonne réponse), secousse (erreur), bannière de série.
  const [fx, setFx] = useState({ burst: 0, big: false, shake: 0, flash: 0, flashText: '' });

  const goNext = useCallback(() => {
    window.clearTimeout(timer.current);
    setQ((cur) => next(cur?.sit.key));
    setPhase('ask');
    setHint(0);
    setChosen(null);
    setWhy(false);
  }, [next]);

  const answer = useCallback(
    (c: Choice) => {
      if (!q || phase !== 'ask') return;
      const ok = c === q.correct;
      const pts = ok ? POINTS[hint]! : 0;
      recordDecision(q.sit.key, ok ? (hint === 0 ? 'correct' : 'hinted') : 'wrong', pts);
      const streak = ok ? session.streak + 1 : 0;
      setSession((s) => ({ n: s.n + 1, ok: s.ok + (ok ? 1 : 0), streak, points: s.points + pts }));
      setChosen(c);
      const milestone = [3, 5, 10, 15, 20, 30, 50, 75, 100].includes(streak);
      setFx((f) =>
        ok
          ? {
              ...f,
              burst: f.burst + 1,
              big: milestone,
              flash: milestone ? f.flash + 1 : f.flash,
              flashText: milestone ? `Série de ${streak} ! 🔥` : f.flashText,
            }
          : { ...f, shake: f.shake + 1 },
      );
      if (ok) {
        setPhase('right');
        timer.current = window.setTimeout(goNext, hint > 0 ? 2000 : 1500);
      } else {
        setPhase('wrong');
      }
    },
    [q, phase, hint, recordDecision, goNext, session.streak],
  );

  const keys = useMemo(
    () => ({
      i: () => phase === 'ask' && setHint((h) => Math.min(3, h + 1)),
      p: () => {
        if (phase === 'ask') return;
        window.clearTimeout(timer.current);
        setWhy(true);
      },
      enter: () => phase !== 'ask' && goNext(),
    }),
    [phase, goNext],
  );
  useKeys(keys, !why);

  if (!q) {
    return (
      <div className="screen">
        <Header title="Entraînement" onBack={() => go({ name: 'train' })} />
        <p className="empty">Rien à revoir ici pour l’instant. Bravo !</p>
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
      <Header
        title={filter.kind === 'mistakes' ? 'Mes erreurs' : 'Entraînement'}
        onBack={() => go({ name: 'train' })}
        right={
          <span className="score" title="Série de bonnes réponses / réponses de la séance">
            {session.streak > 1 && (
              <span key={session.streak} className="streak pop">
                🔥{session.streak}
              </span>
            )}
            <span key={session.n} className="pop">
              {session.ok}/{session.n}
            </span>
          </span>
        }
      />
      <TableView
        rules={rules}
        dealer={q.hole ? [q.upCard, q.hole] : [q.upCard]}
        dealerHidden={q.hole ? 1 : 0}
        showSlot={!rules.holeCard}
        hands={[{ cards: q.cards }]}
        fx={phase === 'wrong' ? `shake s${fx.shake % 2}` : phase === 'right' ? 'glow' : ''}
      />
      <Flash text={fx.flashText} trigger={fx.flash} />

      <div className="panel">
        {phase === 'right' && (
          <div className="feedback-ok" role="status">
            <Burst trigger={fx.burst} big={fx.big} />
            ✓ {hint > 0 ? `Juste (avec indice : +${POINTS[hint]} pts)` : PRAISE[fx.burst % PRAISE.length]}
            <CardProgress card={progress.cards[q.sit.key]} hinted={hint > 0} />
          </div>
        )}
        {phase === 'wrong' && <CardProgress card={progress.cards[q.sit.key]} wrong />}
        {phase === 'wrong' && chosen && (
          <CoachBubble chosen={chosen} correct={q.correct} explication={q.expl.explication} onWhy={() => setWhy(true)} onNext={goNext} />
        )}
        {phase === 'ask' && (
          <>
            <HintBox level={hint} indices={q.expl.indices} />
            {q.insurance ? (
              <InsuranceBar onAnswer={(t) => answer(t ? 'insurance-yes' : 'insurance-no')} />
            ) : (
              <ActionBar allowed={allowed} onAction={answer} showSurrender={rules.surrender === 'late'} />
            )}
            <button className="btn ghost hint-btn" disabled={hint >= 3} onClick={() => setHint((h) => h + 1)}>
              {hint === 0 ? 'Indice' : hint < 3 ? 'Indice suivant' : 'Plus d’indice'} ({hint}/3) <kbd>I</kbd>
            </button>
          </>
        )}
        {phase === 'right' && (
          <div className="coach-actions">
            <button
              className="btn ghost"
              onClick={() => {
                window.clearTimeout(timer.current); // on reste sur cette main le temps de lire
                setWhy(true);
              }}
            >
              Pourquoi ? <kbd>P</kbd>
            </button>
            <button className="btn primary" onClick={goNext}>
              Suivant <kbd>⏎</kbd>
            </button>
          </div>
        )}
      </div>

      <WhyPanel
        open={why}
        onClose={() => setWhy(false)}
        values={q.values}
        up={q.up}
        rules={rules}
        chosen={chosen ?? undefined}
        correct={q.correct}
      />
    </div>
  );
}
