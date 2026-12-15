/**
 * Table libre : vraies mains complètes avec un sabot, bankroll fictive,
 * coach activable. Le coach réagit APRÈS ta décision.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cardValue, upCardOf, type CardValue, type UpCard } from '../../engine/cards.ts';
import { cryptoRng } from '../../engine/rng.ts';
import { act, decideInsurance, legalActions, startRound, type Action, type HandResult, type Round } from '../../engine/round.ts';
import { Shoe } from '../../engine/shoe.ts';
import { rowOf, situationKey } from '../../learning/situations.ts';
import { basicStrategy } from '../../strategy/basicStrategy.ts';
import { explain, explainInsurance } from '../../strategy/explain.ts';
import { START_BANKROLL } from '../../storage/progress.ts';
import { ActionBar, InsuranceBar } from '../components/ActionBar.tsx';
import { CoachBubble, WhyPanel, type Choice } from '../components/Coach.tsx';
import { Header, useKeys } from '../components/common.tsx';
import { TableView, type HandView } from '../components/TableView.tsx';
import { Burst, CountUp } from '../components/fx.tsx';
import { useApp } from '../state.tsx';

const CHIPS = [5, 10, 25, 50, 100];

interface Feedback {
  chosen: Choice;
  correct: Choice;
  explication: string;
  values: CardValue[];
  up: UpCard;
  canSplit: boolean;
  firstDecision: boolean;
}

const RESULT_TEXT: Record<HandResult, string> = {
  blackjack: 'Blackjack !',
  win: 'Gagné',
  push: 'Égalité',
  lose: 'Perdu',
  bust: 'Sauté',
  surrender: 'Abandon',
};

const euros = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toLocaleString('fr-FR')} €`;

export function FreeTable() {
  const { rules, progress, update, recordDecision } = useApp();
  const shoeRef = useRef<Shoe | null>(null);
  const rulesKey = JSON.stringify(rules);
  // Un nouveau sabot si les règles changent.
  const shoe = useMemo(() => {
    shoeRef.current = new Shoe({ decks: rules.decks, penetration: rules.penetration, mode: rules.shuffle, rng: cryptoRng() });
    return shoeRef.current;
  }, [rulesKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const [round, setRound] = useState<Round | null>(null);
  const [bet, setBet] = useState(10);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [why, setWhy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [dealerShown, setDealerShown] = useState(1);
  const coach = progress.settings.coachFreePlay;
  const bankroll = progress.bankroll;
  const handsPlayed = progress.stats.handsPlayed;

  // Révélation progressive des cartes du dealer à la fin de la main.
  const done = round?.phase === 'done';
  const revealing = done && dealerShown < round.dealer.length;
  useEffect(() => {
    if (!round) return;
    if (round.phase !== 'done') {
      setDealerShown(round.dealer.length);
      return;
    }
    if (dealerShown >= round.dealer.length) return;
    const t = window.setTimeout(() => setDealerShown((n) => n + 1), 550);
    return () => window.clearTimeout(t);
  }, [round, dealerShown]);

  const settleIfDone = useCallback(
    (r: Round) => {
      if (r.phase !== 'done') return;
      update((p) => ({ ...p, bankroll: p.bankroll + r.outcome!.net, stats: { ...p.stats, handsPlayed: p.stats.handsPlayed + 1 } }));
    },
    [update],
  );

  const deal = useCallback(() => {
    if (bet > bankroll) return;
    const reshuffled = shoe.prepareRound();
    setNotice(reshuffled && rules.shuffle === 'hand' && round ? 'La carte de coupe est sortie : le sabot est remélangé.' : null);
    const r = startRound(rules, shoe, bet);
    setFeedback(null);
    // En règle américaine, la carte cachée reste cachée : on montre 2 cartes dont 1 retournée.
    setDealerShown(r.phase === 'done' ? (rules.holeCard ? 2 : 1) : r.dealer.length);
    setRound(r);
    settleIfDone(r);
  }, [bet, bankroll, shoe, rules, round, settleIfDone]);

  /** Argent encore disponible pour doubler / séparer. */
  const free = round ? bankroll - round.hands.reduce((s, h) => s + h.bet, 0) - round.insuranceBet : bankroll;

  const allowed = useMemo(() => {
    if (!round) return [];
    const h = round.hands[round.active];
    return legalActions(round).filter((a) => !((a === 'double' || a === 'split') && h && free < h.bet));
  }, [round, free]);

  const onAction = useCallback(
    (a: Action) => {
      if (!round || feedback) return;
      const h = round.hands[round.active]!;
      const values = h.cards.map(cardValue);
      const up = upCardOf(round.dealer[0]!);
      const ctx = { canDouble: allowed.includes('double'), canSplit: allowed.includes('split'), canSurrender: allowed.includes('surrender') };
      const correct = basicStrategy(values, up, rules, ctx);
      const ok = a === correct;
      const firstDecision = round.hands.length === 1 && h.cards.length === 2;
      // Seule la 1re décision d'une main correspond à une case du carnet.
      if (firstDecision) recordDecision(situationKey(rules, rowOf(values), up), ok ? 'correct' : 'wrong', 0);
      if (coach && !ok) {
        setFeedback({
          chosen: a,
          correct,
          explication: explain(values, up, rules, correct, ctx.canDouble).explication,
          values,
          up,
          canSplit: ctx.canSplit,
          firstDecision: h.cards.length === 2,
        });
      }
      const r = act(round, shoe, a);
      setRound(r);
      settleIfDone(r);
    },
    [round, feedback, allowed, rules, coach, recordDecision, shoe, settleIfDone],
  );

  const onInsurance = useCallback(
    (take: boolean) => {
      if (!round) return;
      const values = round.hands[0]!.cards.map(cardValue);
      recordDecision(situationKey(rules, 'INS', 11), take ? 'wrong' : 'correct', 0);
      if (coach && take) {
        setFeedback({
          chosen: 'insurance-yes',
          correct: 'insurance-no',
          explication: explainInsurance().explication,
          values,
          up: 11,
          canSplit: false,
          firstDecision: true,
        });
      }
      const r = decideInsurance(round, shoe, take);
      setRound(r);
      settleIfDone(r);
    },
    [round, rules, coach, recordDecision, shoe, settleIfDone],
  );

  const canDeal = !round || (done && !revealing);
  const keys = useMemo(
    () => ({
      enter: () => {
        if (feedback) setFeedback(null);
        else if (canDeal) deal();
      },
      p: () => feedback && setWhy(true),
    }),
    [feedback, canDeal, deal],
  );
  useKeys(keys, !why);

  const hands: HandView[] = round
    ? round.hands.map((h, i) => {
        const o = done && !revealing ? round.outcome!.hands[i] : undefined;
        return {
          cards: h.cards,
          label: round.hands.length > 1 ? `Main ${i + 1}` : undefined,
          active: round.phase === 'player' && i === round.active && round.hands.length > 1,
          result: o ? `${RESULT_TEXT[o.result]} ${o.net !== 0 ? euros(o.net) : ''}` : h.doubled ? '(doublé)' : undefined,
          resultKind: o ? (o.net > 0 ? 'win' : o.net < 0 ? 'lose' : 'push') : undefined,
        };
      })
    : [];

  return (
    <div className="screen play">
      <Header
        title="Table libre"
        right={
          <span className="score" title="Bankroll fictive">
            <CountUp value={bankroll} format={(n) => `${n.toLocaleString('fr-FR')} €`} />
          </span>
        }
      />
      {round ? (
        <TableView
          rules={rules}
          dealer={round.dealer.slice(0, Math.max(1, dealerShown))}
          dealerHidden={rules.holeCard && !done ? 1 : 0}
          showSlot={!rules.holeCard && !done}
          hands={hands}
          fx={feedback ? 'shake s0' : done && !revealing && round.outcome!.net > 0 ? 'glow' : ''}
        />
      ) : (
        <div className="felt felt-empty">
          <p>Choisis ta mise puis distribue.</p>
          <p className="muted small">Euros fictifs. Coach {coach ? 'activé' : 'désactivé'} (modifiable dans Réglages).</p>
        </div>
      )}

      <div className="panel">
        {notice && <p className="notice">{notice}</p>}
        {feedback && (
          <CoachBubble
            chosen={feedback.chosen}
            correct={feedback.correct}
            explication={feedback.explication}
            onWhy={() => setWhy(true)}
            onNext={() => setFeedback(null)}
          />
        )}
        {round && done && !revealing && !feedback && (
          <p className={`round-net pop ${round.outcome!.net > 0 ? 'win' : round.outcome!.net < 0 ? 'lose' : ''}`}>
            {round.outcome!.net > 0 && (
              <Burst trigger={handsPlayed} big={round.outcome!.hands.some((h) => h.result === 'blackjack')} />
            )}
            {round.outcome!.dealerBlackjack ? 'Blackjack du dealer. ' : round.outcome!.dealerBust ? 'Le dealer saute ! ' : ''}
            {round.outcome!.insuranceNet !== 0 ? `Assurance ${euros(round.outcome!.insuranceNet)}. ` : ''}
            Bilan : {euros(round.outcome!.net)}
          </p>
        )}
        {round?.phase === 'insurance' && !feedback && <InsuranceBar onAnswer={onInsurance} />}
        {round?.phase === 'player' && !feedback && (
          <ActionBar allowed={allowed} onAction={onAction} showSurrender={rules.surrender === 'late'} />
        )}
        {canDeal && !feedback && (
          <div className="bet-box">
            <div className="chips">
              {CHIPS.map((c) => (
                <button key={c} className={`chip${bet === c ? ' selected' : ''}`} disabled={c > bankroll} onClick={() => setBet(c)}>
                  {c}
                </button>
              ))}
            </div>
            {bankroll < CHIPS[0]! ? (
              <button className="btn primary big" onClick={() => update((p) => ({ ...p, bankroll: START_BANKROLL }))}>
                Recharger {START_BANKROLL} € fictifs
              </button>
            ) : (
              <button className="btn primary big" disabled={bet > bankroll} onClick={deal}>
                Distribuer · {bet} € <kbd>⏎</kbd>
              </button>
            )}
          </div>
        )}
      </div>

      {feedback && (
        <WhyPanel
          open={why}
          onClose={() => setWhy(false)}
          values={feedback.values}
          up={feedback.up}
          rules={rules}
          chosen={feedback.chosen}
          correct={feedback.correct}
          canSplit={feedback.canSplit}
          firstDecision={feedback.firstDecision}
        />
      )}
    </div>
  );
}
