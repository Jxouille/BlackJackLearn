/**
 * Table de comptage : de vraies mains avec un sabot, comme au casino.
 * Tu suis le compte, tu mises selon le true count, tu joues les écarts.
 * De temps en temps, on te demande le running count (contrôle).
 *
 * Bilan en fin de séance : contrôles de compte justes, mises cohérentes,
 * décisions justes. L'argent est fictif et ne compte pas dans la note.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cardValue, upCardOf, type Card } from '../../engine/cards.ts';
import { cryptoRng } from '../../engine/rng.ts';
import type { Rules } from '../../engine/rules.ts';
import { act, decideInsurance, legalActions, startRound, ACTION_LABELS, type Action, type Round } from '../../engine/round.ts';
import { Shoe } from '../../engine/shoe.ts';
import { estimateDecksRemaining, hiLo, trueCount } from '../../counting/hilo.ts';
import { DEFAULT_RAMP, unitsFor, type BetRamp } from '../../counting/betting.ts';
import { basicStrategy } from '../../strategy/basicStrategy.ts';
import { deviationAction, deviationsFor, matchDeviation } from '../../strategy/deviations.ts';
import type { TableDesign } from '../../story/types.ts';
import { ActionBar, InsuranceBar } from '../components/ActionBar.tsx';
import { TableView, type HandView } from '../components/TableView.tsx';
import { useKeys } from '../components/common.tsx';
import { Burst } from '../components/fx.tsx';
import { CountBadge, CountPad, DiscardTray, fmtCount } from './kit.tsx';

export interface CountTableScore {
  checks: number;
  checksOk: number;
  bets: number;
  betsOk: number;
  decisions: number;
  decisionsOk: number;
}

const seen = (r: Round): Card[] => [...r.dealer, ...r.hands.flatMap((h) => h.cards)];

export function CountTable({
  rules: baseRules,
  ramp = DEFAULT_RAMP,
  unit = 10,
  hands: handGoal,
  design,
  onDone,
  checkEvery = 4,
}: {
  rules: Rules;
  ramp?: BetRamp;
  unit?: number;
  /** Nombre de mains de la séance (infini si absent). */
  hands?: number;
  design?: TableDesign;
  onDone?: (s: CountTableScore) => void;
  /** Un contrôle du compte toutes les ~N mains. */
  checkEvery?: number;
}) {
  // Le comptage n'a de sens qu'avec un sabot distribué à la main.
  const rules = useMemo<Rules>(() => ({ ...baseRules, shuffle: 'hand' }), [baseRules]);
  const devs = useMemo(() => deviationsFor(rules), [rules]);
  const rng = useRef(cryptoRng()).current;
  const shoe = useMemo(() => new Shoe({ decks: rules.decks, penetration: rules.penetration, mode: 'hand', rng }), [rules, rng]);

  const [rc, setRc] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [tcAtDeal, setTcAtDeal] = useState(0);
  const [bet, setBet] = useState(unit);
  const [phase, setPhase] = useState<'bet' | 'play' | 'check'>('bet');
  const [note, setNote] = useState<{ kind: 'ok' | 'ko' | 'info'; text: string } | null>(null);
  const [score, setScore] = useState<CountTableScore>({ checks: 0, checksOk: 0, bets: 0, betsOk: 0, decisions: 0, decisionsOk: 0 });
  const [bank, setBank] = useState(1000);
  const [peek, setPeek] = useState(false);
  const [handsDone, setHandsDone] = useState(0);
  const [dealerShown, setDealerShown] = useState(1);
  const [burst, setBurst] = useState(0);
  const sinceCheck = useRef(0);

  const dealt = shoe.dealt;
  const decksLeft = estimateDecksRemaining(rules.decks, dealt);
  const tcNow = trueCount(rc, decksLeft);
  const done = round?.phase === 'done';
  const revealing = done && dealerShown < round.dealer.length;

  useEffect(() => {
    if (!round) return;
    if (round.phase !== 'done') {
      setDealerShown(round.dealer.length);
      return;
    }
    if (dealerShown >= round.dealer.length) return;
    const t = window.setTimeout(() => setDealerShown((n) => n + 1), 500);
    return () => window.clearTimeout(t);
  }, [round, dealerShown]);

  /** Fin de main : on ajoute toutes les cartes vues au compte. */
  const finish = useCallback(
    (r: Round) => {
      if (r.phase !== 'done') return;
      let add = 0;
      for (const c of seen(r)) add += hiLo(c);
      setRc((x) => x + add);
      setBank((b) => b + r.outcome!.net);
      setHandsDone((n) => n + 1);
      sinceCheck.current++;
      if (r.outcome!.net > 0) setBurst((b) => b + 1);
    },
    [],
  );

  const deal = useCallback(() => {
    const tc = tcNow;
    const expected = unitsFor(ramp, tc) * unit;
    const okBet = bet === expected;
    setScore((s) => ({ ...s, bets: s.bets + 1, betsOk: s.betsOk + (okBet ? 1 : 0) }));
    if (!okBet) setNote({ kind: 'ko', text: `Mise : au true count ${fmtCount(tc)}, la rampe dit ${expected} € (tu as mis ${bet} €).` });
    else if (tc >= 2) setNote({ kind: 'ok', text: `Bien vu : true count ${fmtCount(tc)}, tu montes à ${bet} €.` });
    else setNote(null);
    setTcAtDeal(tc);
    const r = startRound(rules, shoe, bet);
    setRound(r);
    setPhase('play');
    finish(r);
  }, [tcNow, shoe, ramp, unit, bet, rules, finish]);

  const allowed = useMemo(() => (round ? legalActions(round) : []), [round]);

  const onAction = useCallback(
    (a: Action) => {
      if (!round || round.phase !== 'player') return;
      const h = round.hands[round.active]!;
      const values = h.cards.map(cardValue);
      const up = upCardOf(round.dealer[0]!);
      const ctx = { canDouble: allowed.includes('double'), canSplit: allowed.includes('split'), canSurrender: allowed.includes('surrender') };
      let correct = basicStrategy(values, up, rules, ctx);
      let why = '';
      const d = devs ? matchDeviation(devs, values, up, ctx) : null;
      if (d) {
        const da = deviationAction(d, tcAtDeal);
        if (da !== 'insurance' && da !== 'no-insurance' && allowed.includes(da)) {
          if (da !== correct) why = ` (écart : ${d.label} ${d.dir === 'above' ? 'à partir de' : 'sous'} ${fmtCount(d.index)})`;
          correct = da;
        }
      }
      const ok = a === correct;
      setScore((s) => ({ ...s, decisions: s.decisions + 1, decisionsOk: s.decisionsOk + (ok ? 1 : 0) }));
      if (!ok) setNote({ kind: 'ko', text: `${ACTION_LABELS[correct]} était mieux ici${why}.` });
      const r = act(round, shoe, a);
      setRound(r);
      finish(r);
    },
    [round, allowed, rules, devs, tcAtDeal, shoe, finish],
  );

  const onInsurance = useCallback(
    (take: boolean) => {
      if (!round) return;
      // Le compte au moment de la décision inclut les cartes visibles.
      let visible = rc;
      for (const c of [...round.hands[0]!.cards, round.dealer[0]!]) visible += hiLo(c);
      const tc = trueCount(visible, decksLeft);
      const ins = devs?.find((x) => x.id === 'ins');
      const should = !!ins && deviationAction(ins, tc) === 'insurance';
      const ok = take === should;
      setScore((s) => ({ ...s, decisions: s.decisions + 1, decisionsOk: s.decisionsOk + (ok ? 1 : 0) }));
      if (!ok) setNote({ kind: 'ko', text: `Assurance : true count ${fmtCount(tc)} → ${should ? 'oui (à partir de +3)' : 'non (seulement à partir de +3)'}.` });
      const r = decideInsurance(round, shoe, take);
      setRound(r);
      finish(r);
    },
    [round, rc, decksLeft, devs, shoe, finish],
  );

  const sessionOver = handGoal !== undefined && handsDone >= handGoal && done && !revealing;

  const nextHand = useCallback(() => {
    // Carte de coupe sortie : remélange, le compte repart de zéro (on le voit AVANT de miser).
    if (shoe.prepareRound()) {
      setRc(0);
      sinceCheck.current = 0;
      setNote({ kind: 'info', text: 'Carte de coupe : le sabot est remélangé, le compte repart à 0.' });
      setPhase('bet');
      return;
    }
    // Contrôle du compte de temps en temps (pas à chaque main, pour garder le rythme).
    if (sinceCheck.current >= checkEvery || (sinceCheck.current >= 2 && rng() < 0.2)) {
      sinceCheck.current = 0;
      setPhase('check');
      return;
    }
    setPhase('bet');
  }, [checkEvery, rng, shoe]);

  const onCheck = useCallback(
    (v: number) => {
      const ok = v === rc;
      setScore((s) => ({ ...s, checks: s.checks + 1, checksOk: s.checksOk + (ok ? 1 : 0) }));
      setNote(ok ? { kind: 'ok', text: `✓ Running count ${fmtCount(rc)}.` } : { kind: 'ko', text: `Le running count était ${fmtCount(rc)} (tu as dit ${fmtCount(v)}).` });
      if (ok) setBurst((b) => b + 1);
      setPhase('bet');
    },
    [rc],
  );

  useEffect(() => {
    if (sessionOver) onDone?.(score);
  }, [sessionOver]); // eslint-disable-line react-hooks/exhaustive-deps

  const canDeal = phase === 'bet' && (!round || (done && !revealing));
  const keys = useMemo((): Record<string, () => void> => {
    if (done && !revealing && phase === 'play' && !sessionOver) return { enter: nextHand };
    if (canDeal && !sessionOver) return { enter: deal };
    return {};
  }, [done, revealing, phase, canDeal, sessionOver, nextHand, deal]);
  useKeys(keys, phase !== 'check');

  const views: HandView[] = round
    ? round.hands.map((h, i) => {
        const o = done && !revealing ? round.outcome!.hands[i] : undefined;
        return {
          cards: h.cards,
          label: round.hands.length > 1 ? `Main ${i + 1}` : undefined,
          active: round.phase === 'player' && i === round.active && round.hands.length > 1,
          result: o ? (o.net > 0 ? `+${o.net} €` : o.net < 0 ? `−${-o.net} €` : 'égalité') : undefined,
          resultKind: o ? (o.net > 0 ? 'win' : o.net < 0 ? 'lose' : 'push') : undefined,
        };
      })
    : [];
  const chipValues = [...new Set(ramp.units)].map((u) => u * unit);

  return (
    <div className="count-table">
      <div className="ct-hud">
        <span className="muted small">
          {handGoal ? `Main ${Math.min(handsDone + (phase === 'play' && !done ? 1 : 0), handGoal)}/${handGoal}` : `${handsDone} mains`} · {bank} € fictifs
        </span>
        <button className="pill" onClick={() => setPeek((p) => !p)} aria-pressed={peek}>
          {peek ? `RC ${fmtCount(rc)} · TC ${fmtCount(tcNow)}` : 'Voir le compte'}
        </button>
      </div>
      <div className="ct-main">
        {round ? (
          <TableView
            rules={rules}
            design={design}
            dealer={round.dealer.slice(0, Math.max(1, dealerShown))}
            showSlot={!done}
            hands={views}
            fx={note?.kind === 'ko' ? 'shake s0' : ''}
          />
        ) : (
          <div className="felt felt-empty">
            <p>Le sabot est neuf : compte à 0.</p>
            <p className="muted small">Mise selon le true count, joue, et garde le compte en tête.</p>
          </div>
        )}
        <div className="ct-tray">
          <DiscardTray decks={rules.decks} dealt={dealt} />
        </div>
      </div>
      <div className="panel">
        <Burst trigger={burst} count={8} />
        {note && <p className={`notice ${note.kind}`}>{note.text}</p>}
        {phase === 'check' && <CountPad prompt="Contrôle ! Quel est le running count ?" onSubmit={onCheck} />}
        {round?.phase === 'insurance' && <InsuranceBar onAnswer={onInsurance} />}
        {round?.phase === 'player' && <ActionBar allowed={allowed} onAction={onAction} showSurrender={rules.surrender === 'late'} />}
        {done && !revealing && phase === 'play' && !sessionOver && (
          <button className="btn primary big" onClick={nextHand}>
            Main suivante <kbd>⏎</kbd>
          </button>
        )}
        {canDeal && !sessionOver && (
          <div className="bet-box">
            <div className="chips">
              {chipValues.map((c) => (
                <button key={c} className={`chip${bet === c ? ' selected' : ''}`} onClick={() => setBet(c)}>
                  {c}
                </button>
              ))}
            </div>
            <button className="btn primary big" onClick={deal}>
              Distribuer · {bet} € <kbd>⏎</kbd>
            </button>
          </div>
        )}
        {sessionOver && <CountBadge label="Running count final" value={rc} tone="rc" />}
      </div>
    </div>
  );
}
