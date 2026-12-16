/**
 * Exercices de comptage, utilisables seuls (écran Comptage) ou comme
 * « prises » dans l'histoire. Chacun : N questions, un objectif, puis onDone.
 *
 *  - TagDrill      : la valeur Hi-Lo d'une carte (+1 / 0 / −1), en vitesse.
 *  - RunningDrill  : suivre le running count sur une série de cartes.
 *  - TrueDrill     : running count + bac de défausse → true count.
 *  - BetDrill      : la bonne mise selon le compte.
 *  - DeviationDrill: jouer la main selon le true count (écarts).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Card, CardValue } from '../../engine/cards.ts';
import { cryptoRng, randInt } from '../../engine/rng.ts';
import { PRESETS, type Rules } from '../../engine/rules.ts';
import { ACTION_LABELS, type Action } from '../../engine/round.ts';
import { estimateDecksRemaining, hiLo, runningCount, trueCount, trueCountRaw } from '../../counting/hilo.ts';
import { DEFAULT_RAMP, unitsFor, type BetRamp } from '../../counting/betting.ts';
import { deviationAction, deviationsFor, type DevAction, type Deviation } from '../../strategy/deviations.ts';
import { toCards } from '../../learning/situations.ts';
import type { TableDesign } from '../../story/types.ts';
import { ActionBar, InsuranceBar } from '../components/ActionBar.tsx';
import { PlayingCard } from '../components/PlayingCard.tsx';
import { TableView } from '../components/TableView.tsx';
import { useKeys } from '../components/common.tsx';
import { Burst } from '../components/fx.tsx';
import { useApp } from '../state.tsx';
import { between, CardStream, CountBadge, CountPad, DiscardTray, drawCards, fmtCount, RunStrip, TagReplay } from './kit.tsx';

export interface DrillProps {
  count: number;
  goal: number;
  onDone: (score: number, passed: boolean) => void;
  /** Look de table (histoire). */
  design?: TableDesign;
}

/** Résultats d'une série + passage à la question suivante. */
function useRun(count: number, goal: number, onDone: DrillProps['onDone']) {
  const [results, setResults] = useState<boolean[]>([]);
  const [burst, setBurst] = useState(0);
  const push = useCallback(
    (ok: boolean) => {
      setResults((r) => [...r, ok]);
      if (ok) setBurst((b) => b + 1);
    },
    [],
  );
  const finished = results.length >= count;
  const next = useCallback(
    (after: () => void) => {
      if (results.length >= count) {
        const score = results.filter(Boolean).length;
        onDone(score, score >= goal);
      } else after();
    },
    [results, count, goal, onDone],
  );
  return { results, push, next, finished, burst };
}

// ---------------------------------------------------------------------------

/** Valeur Hi-Lo de chaque carte, le plus vite possible. */
export function TagDrill({ count, goal, onDone }: DrillProps) {
  const rng = useRef(cryptoRng()).current;
  const cards = useMemo(() => drawCards(count, rng), [count, rng]);
  const run = useRun(count, goal, onDone);
  const [wrong, setWrong] = useState<number | null>(null);
  const t0 = useRef(Date.now());
  const i = run.results.length;
  const card = cards[Math.min(i, count - 1)]!;

  const answer = useCallback(
    (v: -1 | 0 | 1) => {
      if (wrong !== null || run.finished) return;
      const ok = hiLo(card) === v;
      run.push(ok);
      if (!ok) setWrong(hiLo(card));
    },
    [card, wrong, run],
  );

  // Avance automatique (plus longue après une erreur).
  useEffect(() => {
    if (run.results.length === 0) return;
    const t = window.setTimeout(
      () =>
        run.next(() => {
          setWrong(null);
        }),
      wrong !== null ? 1100 : 120,
    );
    return () => window.clearTimeout(t);
  }, [run.results.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const keys = useMemo(
    () => ({ arrowleft: () => answer(1), '1': () => answer(1), arrowdown: () => answer(0), '2': () => answer(0), arrowright: () => answer(-1), '3': () => answer(-1) }),
    [answer],
  );
  useKeys(keys);
  const secs = ((Date.now() - t0.current) / 1000 / Math.max(1, i)).toFixed(2);

  return (
    <div className="drill tag-drill" data-answer={import.meta.env.DEV ? hiLo(card) : undefined}>
      <RunStrip results={run.results} count={count} goal={goal} />
      <div className={`drill-stage${wrong !== null ? ' shake s0' : ''}`}>
        <Burst trigger={run.burst} count={6} />
        <div className="stream-cur" key={i}>
          <PlayingCard card={card} />
        </div>
        {wrong !== null && <p className="drill-correction pop">Cette carte vaut {fmtCount(wrong)}</p>}
        {i > 2 && <p className="muted small">{secs} s par carte</p>}
      </div>
      <div className="tag-buttons">
        <button className="action-btn tag-pos" onClick={() => answer(1)}>
          +1 <small>2 à 6</small>
          <kbd>1</kbd>
        </button>
        <button className="action-btn tag-zero" onClick={() => answer(0)}>
          0 <small>7 · 8 · 9</small>
          <kbd>2</kbd>
        </button>
        <button className="action-btn tag-neg" onClick={() => answer(-1)}>
          −1 <small>10 à As</small>
          <kbd>3</kbd>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function RunningDrill({
  count,
  goal,
  onDone,
  cards: perRound = 10,
  ms = 900,
  perStep = 1,
}: DrillProps & { cards?: number; ms?: number; perStep?: number }) {
  const rng = useRef(cryptoRng()).current;
  const run = useRun(count, goal, onDone);
  const [phase, setPhase] = useState<'ready' | 'deal' | 'ask' | 'right' | 'wrong'>('ready');
  const [cards, setCards] = useState<Card[]>(() => drawCards(perRound, rng));
  const [given, setGiven] = useState(0);
  const rc = runningCount(cards);

  const start = useCallback(() => setPhase('deal'), []);
  const onEnd = useCallback(() => setPhase('ask'), []);
  const submit = useCallback(
    (v: number) => {
      const ok = v === rc;
      setGiven(v);
      run.push(ok);
      setPhase(ok ? 'right' : 'wrong');
    },
    [rc, run],
  );
  const next = useCallback(
    () =>
      run.next(() => {
        setCards(drawCards(perRound, rng));
        setPhase('deal');
      }),
    [run, perRound, rng],
  );
  const keys = useMemo(
    (): Record<string, () => void> => (phase === 'ready' ? { enter: start } : phase === 'right' || phase === 'wrong' ? { enter: next } : {}),
    [phase, start, next],
  );
  useKeys(keys);

  return (
    <div className="drill running-drill" data-answer={import.meta.env.DEV ? rc : undefined}>
      <RunStrip results={run.results} count={count} goal={goal} />
      <div className={`drill-stage${phase === 'wrong' ? ' shake s0' : ''}`}>
        <Burst trigger={run.burst} count={10} />
        {phase === 'ready' && (
          <div className="drill-intro">
            <p>
              {perRound} cartes vont défiler{perStep > 1 ? ' deux par deux' : ''}. Compte dans ta tête : +1 pour 2 à 6, −1 pour 10 et As.
            </p>
          </div>
        )}
        {phase === 'deal' && <CardStream key={run.results.length} cards={cards} ms={ms} perStep={perStep} onEnd={onEnd} />}
        {(phase === 'right' || phase === 'wrong') && (
          <div className="drill-result pop">
            <p className={phase === 'right' ? 'ok' : 'ko'}>
              {phase === 'right' ? `✓ ${fmtCount(rc)}, c’est juste` : `Tu as dit ${fmtCount(given)}, le compte était ${fmtCount(rc)}`}
            </p>
            {phase === 'wrong' && <TagReplay cards={cards} />}
          </div>
        )}
      </div>
      <div className="panel">
        {phase === 'ready' && (
          <button className="btn primary big" onClick={start}>
            Distribuer <kbd>⏎</kbd>
          </button>
        )}
        {phase === 'ask' && <CountPad prompt="Quel est le running count ?" onSubmit={submit} />}
        {(phase === 'right' || phase === 'wrong') && (
          <button className="btn primary big" onClick={next}>
            {run.finished ? 'Terminer' : 'Série suivante'} <kbd>⏎</kbd>
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

interface TrueQ {
  decks: number;
  dealt: number;
  rc: number;
  est: number;
  tc: number;
  ok: number[];
}

function makeTrueQ(rng: () => number): TrueQ {
  const decks = 6;
  const dealt = between(rng, 26, 52 * 5 - 13);
  const est = estimateDecksRemaining(decks, dealt);
  // Running count réaliste : il s'éloigne de 0 à peu près comme √(cartes sorties).
  const max = Math.max(3, Math.round(Math.sqrt(dealt) * 1.3));
  const rc = between(rng, -Math.round(max * 0.6), max);
  // On accepte les estimations à ½ jeu près.
  const ok = new Set<number>();
  for (const d of [est - 0.5, est, est + 0.5]) if (d >= 0.5) ok.add(trueCount(rc, d));
  return { decks, dealt, rc, est, tc: trueCount(rc, est), ok: [...ok] };
}

export function TrueDrill({ count, goal, onDone, guides = false }: DrillProps & { guides?: boolean }) {
  const rng = useRef(cryptoRng()).current;
  const run = useRun(count, goal, onDone);
  const [q, setQ] = useState(() => makeTrueQ(rng));
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [given, setGiven] = useState(0);

  const submit = useCallback(
    (v: number) => {
      const ok = q.ok.includes(v);
      setGiven(v);
      run.push(ok);
      setPhase(ok ? 'right' : 'wrong');
    },
    [q, run],
  );
  const next = useCallback(
    () =>
      run.next(() => {
        setQ(makeTrueQ(rng));
        setPhase('ask');
      }),
    [run, rng],
  );
  const keys = useMemo((): Record<string, () => void> => (phase === 'ask' ? {} : { enter: next }), [phase, next]);
  useKeys(keys);
  const raw = trueCountRaw(q.rc, q.est);

  return (
    <div className="drill true-drill" data-answer={import.meta.env.DEV ? q.tc : undefined}>
      <RunStrip results={run.results} count={count} goal={goal} />
      <div className={`drill-stage tray-stage${phase === 'wrong' ? ' shake s0' : ''}`} key={run.results.length}>
        <Burst trigger={run.burst} count={10} />
        <DiscardTray decks={q.decks} dealt={q.dealt} guides={guides} />
        <div className="tray-side">
          <p className="muted small">Sabot de {q.decks} jeux</p>
          <CountBadge label="Running count" value={q.rc} tone="rc" />
          {phase !== 'ask' && (
            <div className="drill-result pop">
              <p className={phase === 'right' ? 'ok' : 'ko'}>{phase === 'right' ? '✓ Juste' : `Tu as dit ${fmtCount(given)}`}</p>
              <p className="small">
                Sortis : ≈ {(q.decks - q.est).toLocaleString('fr-FR')} jeux → il en reste ≈ {q.est.toLocaleString('fr-FR')}.
                <br />
                {fmtCount(q.rc)} ÷ {q.est.toLocaleString('fr-FR')} = {raw.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} → true count{' '}
                <b>{fmtCount(q.tc)}</b> (on arrondit vers zéro).
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="panel">
        {phase === 'ask' ? (
          <CountPad key={run.results.length} prompt="Quel est le true count ?" onSubmit={submit} />
        ) : (
          <button className="btn primary big" onClick={next}>
            {run.finished ? 'Terminer' : 'Suivant'} <kbd>⏎</kbd>
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function BetDrill({
  count,
  goal,
  onDone,
  ramp = DEFAULT_RAMP,
  unit = 10,
  fromRc = false,
  showRamp = true,
}: DrillProps & { ramp?: BetRamp; unit?: number; fromRc?: boolean; showRamp?: boolean }) {
  const rng = useRef(cryptoRng()).current;
  const run = useRun(count, goal, onDone);
  const make = useCallback(() => {
    if (fromRc) return makeTrueQ(rng);
    const tc = between(rng, -3, 6);
    return { decks: 6, dealt: 0, rc: tc, est: 1, tc, ok: [tc] } as TrueQ;
  }, [fromRc, rng]);
  const [q, setQ] = useState<TrueQ>(make);
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [given, setGiven] = useState(0);
  const options = [...new Set(ramp.units)].map((u) => u * unit);
  const correctBet = unitsFor(ramp, q.tc) * unit;
  // Avec le running count, on accepte toute mise cohérente avec un true count acceptable.
  const okBets = new Set(q.ok.map((tc) => unitsFor(ramp, tc) * unit));

  const choose = useCallback(
    (b: number) => {
      if (phase !== 'ask') return;
      const ok = okBets.has(b);
      setGiven(b);
      run.push(ok);
      setPhase(ok ? 'right' : 'wrong');
    },
    [phase, okBets, run],
  );
  const next = useCallback(
    () =>
      run.next(() => {
        setQ(make());
        setPhase('ask');
      }),
    [run, make],
  );
  const keys = useMemo((): Record<string, () => void> => (phase === 'ask' ? {} : { enter: next }), [phase, next]);
  useKeys(keys);

  return (
    <div className="drill bet-drill" data-answer={import.meta.env.DEV ? correctBet : undefined}>
      <RunStrip results={run.results} count={count} goal={goal} />
      <div className={`drill-stage tray-stage${phase === 'wrong' ? ' shake s0' : ''}`} key={run.results.length}>
        <Burst trigger={run.burst} count={10} />
        {fromRc && <DiscardTray decks={q.decks} dealt={q.dealt} />}
        <div className="tray-side">
          {fromRc ? <CountBadge label="Running count" value={q.rc} tone="rc" /> : <CountBadge label="True count" value={q.tc} />}
          <p className="muted small">Unité : {unit} €</p>
          {showRamp && (
            <table className="ramp-table">
              <tbody>
                <tr>
                  <th>TC</th>
                  {ramp.units.map((_, k) => (
                    <td key={k} className={phase !== 'ask' && (q.tc <= 0 ? k === 0 : Math.min(q.tc, ramp.units.length - 1) === k) ? 'hl' : ''}>
                      {k === 0 ? '≤ 0' : k === ramp.units.length - 1 ? `${k}+` : k}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th>mise</th>
                  {ramp.units.map((u, k) => (
                    <td key={k}>{u}u</td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
          {phase !== 'ask' && (
            <div className="drill-result pop">
              <p className={phase === 'right' ? 'ok' : 'ko'}>{phase === 'right' ? `✓ ${given} €` : `Tu as misé ${given} €`}</p>
              <p className="small">
                {fromRc && <>True count ≈ {fmtCount(q.tc)}. </>}
                Mise attendue : {unitsFor(ramp, q.tc)} unité{unitsFor(ramp, q.tc) > 1 ? 's' : ''} = <b>{correctBet} €</b>.
                {q.tc <= 0 && ' Compte neutre ou négatif : la maison a l’avantage, on mise le minimum.'}
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="panel">
        {phase === 'ask' ? (
          <div className="bet-box">
            <p className="count-prompt">Combien mises-tu sur la prochaine main ?</p>
            <div className="chips">
              {options.map((b) => (
                <button key={b} className="chip" onClick={() => choose(b)}>
                  {b}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <button className="btn primary big" onClick={next}>
            {run.finished ? 'Terminer' : 'Suivant'} <kbd>⏎</kbd>
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

const DEV_LABEL: Record<DevAction | 'no-insurance', string> = {
  ...ACTION_LABELS,
  insurance: 'Prendre l’assurance',
  'no-insurance': 'Refuser l’assurance',
};

/** Valeurs concrètes pour une main de l'écart (un 16 peut être 10-6 ou 9-7…). */
function handFor(d: Deviation, rng: () => number): CardValue[] {
  const [a, b] = d.values as [CardValue, CardValue];
  if (a === b || d.id === 'ins') return [a, b];
  const total = a + b;
  const combos: [number, number][] = [];
  for (let x = 2; x <= 10; x++) {
    const y = total - x;
    if (y > x && y <= 10) combos.push([x, y]);
  }
  const [x, y] = combos[randInt(rng, combos.length)]!;
  return rng() < 0.5 ? [x as CardValue, y as CardValue] : [y as CardValue, x as CardValue];
}

/** Les règles pour lesquelles nous avons des indices : celles du joueur, sinon françaises. */
export function deviationRules(rules: Rules): Rules {
  return deviationsFor(rules) ? rules : PRESETS.fr.rules;
}

export function DeviationDrill({ count, goal, onDone, design, rules: wanted, only }: DrillProps & { rules?: Rules; only?: string[] }) {
  const { rules: mine, progress, recordDecision } = useApp();
  const rules = deviationRules(wanted ?? mine);
  const rng = useRef(cryptoRng()).current;
  const devs = useMemo(() => {
    const all = deviationsFor(rules)!;
    return only ? all.filter((d) => only.includes(d.id)) : all;
  }, [rules, only]);
  const run = useRun(count, goal, onDone);
  const cardsRef = useRef(progress.cards);
  cardsRef.current = progress.cards;

  const make = useCallback(() => {
    // Les écarts mal connus reviennent plus souvent.
    const weights = devs.map((d) => {
      const c = cardsRef.current[`dev|${d.id}`];
      return c ? Math.max(0.5, 4 - c.box) : 3;
    });
    let r = rng() * weights.reduce((s, w) => s + w, 0);
    let k = 0;
    while (r > weights[k]! && k < devs.length - 1) r -= weights[k++]!;
    const d = devs[k]!;
    // Compte autour de l'indice, pour sentir la bascule.
    const tc = d.index + between(rng, -2, 2);
    const values = handFor(d, rng);
    const up = d.up;
    return { d, tc, cards: toCards(values, rng), upCard: toCards([(up === 11 ? 1 : up) as CardValue], rng)[0]!, correct: deviationAction(d, tc) };
  }, [devs, rng]);
  const [q, setQ] = useState(make);
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [given, setGiven] = useState<DevAction | 'no-insurance' | null>(null);

  const answer = useCallback(
    (a: DevAction | 'no-insurance') => {
      if (phase !== 'ask') return;
      const ok = a === q.correct;
      setGiven(a);
      recordDecision(`dev|${q.d.id}`, ok ? 'correct' : 'wrong', ok ? 10 : 0);
      run.push(ok);
      setPhase(ok ? 'right' : 'wrong');
    },
    [phase, q, recordDecision, run],
  );
  const next = useCallback(
    () =>
      run.next(() => {
        setQ(make());
        setPhase('ask');
      }),
    [run, make],
  );
  // Juste : on enchaîne tout seul. Faux : on laisse lire l'explication.
  useEffect(() => {
    if (phase !== 'right') return;
    const t = window.setTimeout(next, 1100);
    return () => window.clearTimeout(t);
  }, [phase, next]);
  const keys = useMemo((): Record<string, () => void> => (phase === 'wrong' ? { enter: next } : {}), [phase, next]);
  useKeys(keys);

  const isIns = q.d.id === 'ins';
  const allowed: Action[] = ['hit', 'stand'];
  if (q.d.alt === 'double' || q.d.basic === 'double') allowed.push('double');
  if (q.d.alt === 'split') allowed.push('split');
  const dir = q.d.dir === 'above' ? `à partir de ${fmtCount(q.d.index)}` : `sous ${fmtCount(q.d.index)}`;

  return (
    <div className="decision-run dev-drill" data-correct={import.meta.env.DEV ? q.correct : undefined}>
      <RunStrip results={run.results} count={count} goal={goal} />
      <div className="tc-overlay" key={`tc-${run.results.length}`}>
        <CountBadge label="True count" value={q.tc} />
      </div>
      <TableView
        key={`dev-${run.results.length}`}
        rules={rules}
        design={design}
        dealer={[q.upCard]}
        showSlot={!rules.holeCard}
        hands={[{ cards: q.cards }]}
        fx={phase === 'wrong' ? 'shake s0' : phase === 'right' ? 'glow' : ''}
      />
      <div className="panel">
        {phase === 'right' && (
          <div className="feedback-ok" role="status">
            <Burst trigger={run.burst} count={10} />✓ {DEV_LABEL[q.correct]}
          </div>
        )}
        {phase === 'wrong' && given && (
          <div className="coach pop">
            <p>
              <b>{q.d.label}</b> au compte {fmtCount(q.tc)} : <b>{DEV_LABEL[q.correct]}</b> (tu as choisi « {DEV_LABEL[given]} »).
            </p>
            <p>
              Écart : « {DEV_LABEL[q.d.alt]} » {dir}. Sinon : {DEV_LABEL[q.d.basic]}.
            </p>
            <p className="muted small">{q.d.memo}</p>
            <button className="btn primary" onClick={next}>
              Suivant <kbd>⏎</kbd>
            </button>
          </div>
        )}
        {phase === 'ask' &&
          (isIns ? (
            <InsuranceBar onAnswer={(t) => answer(t ? 'insurance' : 'no-insurance')} />
          ) : (
            <ActionBar allowed={allowed} onAction={answer} showSurrender={false} />
          ))}
      </div>
    </div>
  );
}


// ---------------------------------------------------------------------------

/** Une réplique d'épreuve « chatter », déjà résolue (nom et couleur du personnage). */
export interface ChatLine {
  name: string;
  color: string;
  text: string;
  replies?: [string, string];
}

/**
 * Compter pendant qu'on te parle : les cartes défilent SANS s'arrêter, des
 * personnages te parlent ; il faut répondre naturellement (sinon tu as l'air
 * absorbé… donc suspect), puis donner le running count quand on te le demande.
 * Une série est réussie si le compte est juste ET si tu as répondu à tout.
 */
export function ChatterDrill({
  count,
  goal,
  onDone,
  lines,
  cards: perRound = 12,
  ms = 1000,
  asker = 'Josiane',
}: DrillProps & { lines: ChatLine[]; cards?: number; ms?: number; asker?: string }) {
  const rng = useRef(cryptoRng()).current;
  const run = useRun(count, goal, onDone);
  const [phase, setPhase] = useState<'ready' | 'deal' | 'ask' | 'right' | 'wrong'>('ready');
  const [cards, setCards] = useState<Card[]>(() => drawCards(perRound, rng));
  const [bubble, setBubble] = useState<{ line: ChatLine; key: number } | null>(null);
  const [missed, setMissed] = useState(0);
  const [given, setGiven] = useState(0);
  const lineIdx = useRef(0);
  const pending = useRef(false);
  const rc = runningCount(cards);

  // Pendant le défilé : 2 répliques par série, au tiers et aux deux tiers.
  useEffect(() => {
    if (phase !== 'deal') return;
    const timers: number[] = [];
    const total = perRound * ms;
    for (const f of [0.28, 0.62]) {
      timers.push(
        window.setTimeout(() => {
          const line = lines[lineIdx.current++ % lines.length]!;
          pending.current = !!line.replies;
          setBubble({ line, key: Date.now() });
          // Sans réponse au bout de 3,5 s : silence suspect.
          timers.push(
            window.setTimeout(() => {
              if (pending.current) setMissed((m) => m + 1);
              pending.current = false;
              setBubble(null);
            }, Math.min(3500, total * 0.3)),
          );
        }, 350 + total * f),
      );
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [phase, lines, perRound, ms]);

  const reply = useCallback(() => {
    pending.current = false;
    setBubble(null);
  }, []);
  const start = useCallback(() => {
    setMissed(0);
    setPhase('deal');
  }, []);
  const onEnd = useCallback(() => {
    if (pending.current) setMissed((m) => m + 1);
    pending.current = false;
    setBubble(null);
    setPhase('ask');
  }, []);
  const submit = useCallback(
    (v: number) => {
      const ok = v === rc && missed === 0;
      setGiven(v);
      run.push(ok);
      setPhase(ok ? 'right' : 'wrong');
    },
    [rc, missed, run],
  );
  const next = useCallback(
    () =>
      run.next(() => {
        setCards(drawCards(perRound, rng));
        setMissed(0);
        setPhase('deal');
      }),
    [run, perRound, rng],
  );
  const keys = useMemo(
    (): Record<string, () => void> => (phase === 'ready' ? { enter: start } : phase === 'right' || phase === 'wrong' ? { enter: next } : {}),
    [phase, start, next],
  );
  useKeys(keys);

  return (
    <div className="drill chatter-drill" data-answer={import.meta.env.DEV ? rc : undefined}>
      <RunStrip results={run.results} count={count} goal={goal} />
      <div className={`drill-stage${phase === 'wrong' ? ' shake s0' : ''}`}>
        <Burst trigger={run.burst} count={10} />
        {phase === 'ready' && (
          <div className="drill-intro">
            <p>Les cartes vont défiler sans s’arrêter. On va te parler : réponds, sans perdre le compte.</p>
          </div>
        )}
        {phase === 'deal' && <CardStream key={run.results.length} cards={cards} ms={ms} onEnd={onEnd} />}
        {phase === 'deal' && bubble && (
          <div className="chat-bubble pop" key={bubble.key}>
            <b style={{ color: bubble.line.color }}>{bubble.line.name}</b>
            <p>{bubble.line.text}</p>
            {bubble.line.replies && (
              <div className="chat-replies">
                {bubble.line.replies.map((r, k) => (
                  <button key={k} className="pill" onClick={reply}>
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {(phase === 'right' || phase === 'wrong') && (
          <div className="drill-result pop">
            <p className={phase === 'right' ? 'ok' : 'ko'}>
              {phase === 'right'
                ? `✓ ${fmtCount(rc)}, et personne n’a rien remarqué`
                : given !== rc
                  ? `Tu as dit ${fmtCount(given)}, le compte était ${fmtCount(rc)}`
                  : `Compte juste (${fmtCount(rc)}), mais tu n’as pas répondu : tu avais l’air ailleurs`}
            </p>
            {given !== rc && <TagReplay cards={cards} />}
          </div>
        )}
      </div>
      <div className="panel">
        {phase === 'ready' && (
          <button className="btn primary big" onClick={start}>
            Moteur ! <kbd>⏎</kbd>
          </button>
        )}
        {phase === 'ask' && <CountPad prompt={`${asker} tapote deux fois : le running count ?`} onSubmit={submit} />}
        {(phase === 'right' || phase === 'wrong') && (
          <button className="btn primary big" onClick={next}>
            {run.finished ? 'Terminer' : 'Série suivante'} <kbd>⏎</kbd>
          </button>
        )}
      </div>
    </div>
  );
}
