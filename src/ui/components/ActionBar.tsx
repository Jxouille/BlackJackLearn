/** Gros boutons d'action, utilisables d'une main (et au clavier sur PC). */
import { useMemo } from 'react';
import { ACTION_LABELS, type Action } from '../../engine/round.ts';
import { useKeys } from './common.tsx';

const ORDER: Action[] = ['hit', 'stand', 'double', 'split', 'surrender'];
export const ACTION_KEYS: Record<Action, string> = { hit: 't', stand: 'r', double: 'd', split: 's', surrender: 'a' };

export function ActionBar({
  allowed,
  onAction,
  disabled,
  showSurrender,
}: {
  allowed: Action[];
  onAction: (a: Action) => void;
  disabled?: boolean;
  /** Afficher le bouton « Abandonner » (seulement si la règle existe). */
  showSurrender: boolean;
}) {
  const shown = ORDER.filter((a) => a !== 'surrender' || showSurrender);
  const keys = useMemo(() => {
    const m: Record<string, () => void> = {};
    for (const a of shown) if (allowed.includes(a)) m[ACTION_KEYS[a]] = () => onAction(a);
    return m;
  }, [shown, allowed, onAction]);
  useKeys(keys, !disabled);

  return (
    <div className={`action-bar n${shown.length}`}>
      {shown.map((a) => (
        <button
          key={a}
          className={`action-btn act-${a}`}
          disabled={disabled || !allowed.includes(a)}
          onClick={() => onAction(a)}
        >
          {ACTION_LABELS[a]}
          <kbd>{ACTION_KEYS[a].toUpperCase()}</kbd>
        </button>
      ))}
    </div>
  );
}

/** Question d'assurance : Oui / Non. */
export function InsuranceBar({ onAnswer, disabled }: { onAnswer: (take: boolean) => void; disabled?: boolean }) {
  const keys = useMemo(() => ({ o: () => onAnswer(true), n: () => onAnswer(false) }), [onAnswer]);
  useKeys(keys, !disabled);
  return (
    <div className="insurance-bar">
      <p>Le dealer montre un As. Assurance ?</p>
      <div className="action-bar n2">
        <button className="action-btn" disabled={disabled} onClick={() => onAnswer(true)}>
          Oui, je m’assure <kbd>O</kbd>
        </button>
        <button className="action-btn" disabled={disabled} onClick={() => onAnswer(false)}>
          Non merci <kbd>N</kbd>
        </button>
      </div>
    </div>
  );
}
