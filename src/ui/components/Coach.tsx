/** Le coach : feedback après la décision, panneau « Pourquoi ? », indices. */
import { useEffect, useState } from 'react';
import { upCardLabel, type CardValue, type UpCard } from '../../engine/cards.ts';
import type { Rules } from '../../engine/rules.ts';
import { ACTION_LABELS, type Action } from '../../engine/round.ts';
import { analyzeAsync } from '../../sim/client.ts';
import { fullShoe, insuranceEV, removeCards, type Analysis } from '../../sim/exactEV.ts';
import { fmtPct, Sheet } from './common.tsx';

export type Choice = Action | 'insurance-yes' | 'insurance-no';

export const choiceLabel = (c: Choice) =>
  c === 'insurance-yes' ? 'Prendre l’assurance' : c === 'insurance-no' ? 'Refuser l’assurance' : ACTION_LABELS[c];

/** Bulle du coach après une erreur. */
export function CoachBubble({
  chosen,
  correct,
  explication,
  onWhy,
  onNext,
  nextLabel = 'Continuer',
}: {
  chosen: Choice;
  correct: Choice;
  explication: string;
  onWhy: () => void;
  onNext: () => void;
  nextLabel?: string;
}) {
  return (
    <div className="coach bubble-wrong" role="status">
      <div className="coach-head">
        <span className="coach-avatar" aria-hidden="true">
          ♠
        </span>
        <span>
          Tu as choisi <b>{choiceLabel(chosen)}</b>. Ici : <b>{choiceLabel(correct)}</b>.
        </span>
      </div>
      <p>{explication}</p>
      <div className="coach-actions">
        <button className="btn ghost" onClick={onWhy}>
          Pourquoi ? <kbd>P</kbd>
        </button>
        <button className="btn primary" onClick={onNext}>
          {nextLabel} <kbd>⏎</kbd>
        </button>
      </div>
    </div>
  );
}

/** Indices en 3 niveaux : question → principe → réponse. */
export function HintBox({ level, indices }: { level: number; indices: [string, string, string] }) {
  if (level === 0) return null;
  const titles = ['Pose-toi la question', 'Le principe', 'La réponse'];
  return (
    <div className="hint-box">
      {indices.slice(0, level).map((t, i) => (
        <p key={i}>
          <b>{titles[i]} :</b> {t}
        </p>
      ))}
    </div>
  );
}

/**
 * Panneau « Pourquoi ? » : EV de chaque action (calcul exact), chance de bust
 * du dealer, et coût de l'erreur sur 1 000 mains.
 */
export function WhyPanel({
  open,
  onClose,
  values,
  up,
  rules,
  chosen,
  correct,
  canSplit = true,
  firstDecision = true,
}: {
  open: boolean;
  onClose: () => void;
  values: CardValue[];
  up: UpCard;
  rules: Rules;
  chosen?: Choice;
  correct: Choice;
  canSplit?: boolean;
  firstDecision?: boolean;
}) {
  const [a, setA] = useState<Analysis | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const insurance = correct === 'insurance-no' || correct === 'insurance-yes';

  useEffect(() => {
    if (!open || insurance) return;
    setA(null);
    analyzeAsync(values, up, rules, { canSplit, firstDecision })
      .then(setA)
      .catch((e: Error) => setErr(e.message));
  }, [open, insurance, values, up, rules, canSplit, firstDecision]);

  return (
    <Sheet open={open} onClose={onClose} title="Pourquoi ?">
      {insurance ? (
        <InsuranceWhy values={values} />
      ) : err ? (
        <p>Calcul impossible : {err}</p>
      ) : !a ? (
        <p className="muted">Calcul en cours…</p>
      ) : (
        <WhyContent a={a} up={up} rules={rules} chosen={chosen as Action | undefined} correct={correct as Action} />
      )}
    </Sheet>
  );
}

function WhyContent({ a, up, rules, chosen, correct }: { a: Analysis; up: UpCard; rules: Rules; chosen?: Action; correct: Action }) {
  const entries = (Object.entries(a.ev) as [Action, number][]).sort((x, y) => y[1] - x[1]);
  const max = Math.max(...entries.map(([, v]) => Math.abs(v)), 0.01);
  const cost = chosen && chosen !== correct && a.ev[chosen] !== undefined && a.ev[correct] !== undefined ? a.ev[correct]! - a.ev[chosen]! : null;
  const compositionNote = a.best !== correct && Math.abs((a.ev[a.best] ?? 0) - (a.ev[correct] ?? 0)) < 0.01;

  return (
    <div className="why">
      <p>
        Gain moyen de chaque action, <b>en % de ta mise</b> (calcul exact sur un sabot de {rules.decks} jeux) :
      </p>
      <div className="ev-list">
        {entries.map(([act, ev]) => (
          <div key={act} className={`ev-row${act === correct ? ' best' : ''}${act === chosen && act !== correct ? ' chosen' : ''}`}>
            <span className="ev-name">{ACTION_LABELS[act]}</span>
            <span className="ev-bar">
              <span className={`ev-fill ${ev >= 0 ? 'pos' : 'neg'}`} style={{ width: `${(Math.abs(ev) / max) * 100}%` }} />
            </span>
            <span className="ev-val">{fmtPct(ev)}</span>
          </div>
        ))}
      </div>
      <p>
        Le dealer montre {up === 11 ? 'un As' : `un ${upCardLabel(up)}`} : il saute dans <b>{Math.round(a.dealerBust * 100)} %</b> des cas
        {!rules.holeCard && (up === 10 || up === 11) ? `, et fait blackjack dans ${Math.round(a.dealerBlackjack * 100)} % des cas` : ''}.
      </p>
      {cost !== null && cost > 0 && (
        <p className="cost">
          Sur 1 000 mains comme celle-ci, jouer « {ACTION_LABELS[chosen!]} » te coûte environ <b>{Math.round(cost * 1000)} mises</b> de plus que «{' '}
          {ACTION_LABELS[correct]} ».
        </p>
      )}
      {compositionNote && (
        <p className="muted small">
          Avec ces cartes précises, l’écart entre les deux meilleures actions est infime (effet de composition). Retiens la règle
          générale : elle est la meilleure en moyenne sur toutes les façons de faire ce total.
        </p>
      )}
      <p className="muted small">
        Rappel : même bien joué, une main négative reste négative. La stratégie de base ne fait pas gagner : elle perd le moins possible.
      </p>
    </div>
  );
}

function InsuranceWhy({ values }: { values: CardValue[] }) {
  const comp = removeCards(fullShoe(6), [...values, 1]);
  const ev = insuranceEV(comp);
  const tens = comp[10]!;
  const total = comp.reduce((s, x) => s + x, 0);
  return (
    <div className="why">
      <p>
        Il reste {tens} cartes valant 10 sur {total} : la 2e carte du dealer vaut 10 dans <b>{Math.round((tens / total) * 100)} %</b> des cas.
      </p>
      <p>
        L’assurance paie 2 contre 1 : il faudrait plus de 33,3 % pour qu’elle soit rentable. Gain moyen de l’assurance :{' '}
        <b>{fmtPct(ev)}</b> de la somme assurée.
      </p>
      <p className="muted small">Plus tard, le comptage de cartes te dira quand il reste assez de 10 pour qu’elle devienne rentable.</p>
    </div>
  );
}
