/**
 * Petits composants partagés par les exercices de comptage :
 * pavé de saisie du compte, bac de défausse, défilé de cartes, pastille de compte.
 */
import { useEffect, useMemo, useState } from 'react';
import type { Card } from '../../engine/cards.ts';
import { cryptoRng, randInt, type Rng } from '../../engine/rng.ts';
import { Shoe } from '../../engine/shoe.ts';
import { fmtCount, hiLo } from '../../counting/hilo.ts';
import { PlayingCard } from '../components/PlayingCard.tsx';
import { useKeys } from '../components/common.tsx';

export { fmtCount };

/** N cartes tirées d'un sabot de 6 jeux fraîchement mélangé. */
export function drawCards(n: number, rng: Rng = cryptoRng()): Card[] {
  const shoe = new Shoe({ decks: 6, penetration: 1, mode: 'hand', rng });
  return Array.from({ length: n }, () => shoe.draw());
}

/** Entier au hasard entre a et b inclus. */
export function between(rng: Rng, a: number, b: number): number {
  return a + randInt(rng, b - a + 1);
}

/** Pastilles de progression d'une série (même look que les prises). */
export function RunStrip({ results, count, goal }: { results: boolean[]; count: number; goal: number }) {
  return (
    <div className="run-strip" aria-label={`${results.filter(Boolean).length} justes sur ${results.length}`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={`run-dot${i < results.length ? (results[i] ? ' ok' : ' ko') : i === results.length ? ' cur' : ''}`} />
      ))}
      <span className="run-goal">
        objectif {goal}/{count}
      </span>
    </div>
  );
}

/** Pastille « True count +3 » / « Running count −2 ». */
export function CountBadge({ label, value, tone }: { label: string; value: number; tone?: 'tc' | 'rc' }) {
  const cls = value > 0 ? 'pos' : value < 0 ? 'neg' : 'zero';
  return (
    <span className={`count-badge ${tone ?? 'tc'} ${cls}`}>
      <small>{label}</small>
      <b>{fmtCount(value)}</b>
    </span>
  );
}

/**
 * Pavé pour donner un compte (entier signé) : gros boutons − et +, puis Valider.
 * Clavier : ↑/+ et ↓/− pour changer, Entrée pour valider.
 */
export function CountPad({ onSubmit, prompt, disabled }: { onSubmit: (n: number) => void; prompt: string; disabled?: boolean }) {
  const [v, setV] = useState(0);
  const keys = useMemo(
    () => ({
      '+': () => setV((x) => x + 1),
      arrowup: () => setV((x) => x + 1),
      arrowright: () => setV((x) => x + 1),
      '-': () => setV((x) => x - 1),
      arrowdown: () => setV((x) => x - 1),
      arrowleft: () => setV((x) => x - 1),
      enter: () => onSubmit(v),
    }),
    [onSubmit, v],
  );
  useKeys(keys, !disabled);
  return (
    <div className="count-pad">
      <p className="count-prompt">{prompt}</p>
      <div className="count-pad-row">
        <button className="pad-btn" aria-label="moins un" onClick={() => setV((x) => x - 1)} disabled={disabled}>
          −
        </button>
        <output className={`pad-value ${v > 0 ? 'pos' : v < 0 ? 'neg' : ''}`} key={v}>
          {fmtCount(v)}
        </output>
        <button className="pad-btn" aria-label="plus un" onClick={() => setV((x) => x + 1)} disabled={disabled}>
          +
        </button>
      </div>
      <div className="pad-quick">
        {[-5, -1, 0, 1, 5].map((d) => (
          <button key={d} className="pill" disabled={disabled} onClick={() => setV((x) => (d === 0 ? 0 : x + d))}>
            {d === 0 ? 'zéro' : d > 0 ? `+${d}` : `−${-d}`}
          </button>
        ))}
      </div>
      <button className="btn primary big" disabled={disabled} onClick={() => onSubmit(v)}>
        Valider <kbd>⏎</kbd>
      </button>
    </div>
  );
}

/**
 * Bac de défausse vu de face : la hauteur de la pile indique combien de jeux
 * sont déjà sortis. `guides` affiche une graduation par jeu (aide de débutant ;
 * au casino, il n'y en a pas).
 */
export function DiscardTray({ decks, dealt, guides = false }: { decks: number; dealt: number; guides?: boolean }) {
  const H = 170;
  const top = 18;
  const perDeck = H / decks;
  const h = Math.min(H, (dealt / 52) * perDeck);
  // Tranches de cartes : une ligne toutes les ~6 cartes.
  const lines = Math.floor(dealt / 6);
  return (
    <svg className="tray" viewBox="0 0 120 200" role="img" aria-label="bac de défausse">
      <defs>
        <linearGradient id="trayGlass" x1="0" x2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0.05" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.14" />
        </linearGradient>
      </defs>
      <rect x="22" y={top} width="76" height={H} rx="4" fill="url(#trayGlass)" stroke="rgba(255,255,255,.35)" />
      <g className="tray-stack">
        <rect x="26" y={top + H - h} width="68" height={h} fill="#f6f1e4" />
        {Array.from({ length: lines }, (_, i) => {
          const y = top + H - (i * 6 * perDeck) / 52 - 1;
          return <line key={i} x1="26" x2="94" y1={y} y2={y} stroke={i % 2 ? '#c9c2b0' : '#a33b3b'} strokeWidth="0.7" />;
        })}
      </g>
      {guides &&
        Array.from({ length: decks - 1 }, (_, i) => {
          const y = top + H - (i + 1) * perDeck;
          return (
            <g key={i}>
              <line x1="16" x2="104" y1={y} y2={y} stroke="var(--gold)" strokeDasharray="3 3" strokeWidth="0.8" />
              <text x="110" y={y + 3} fontSize="9" fill="var(--gold)">
                {i + 1}
              </text>
            </g>
          );
        })}
      <text x="60" y="198" fontSize="10" textAnchor="middle" fill="var(--muted)">
        défausse
      </text>
    </svg>
  );
}

/**
 * Défilé de cartes : montre `cards` une par une (ou deux par deux) toutes les
 * `ms` millisecondes, puis appelle `onEnd`. Les cartes déjà vues s'empilent
 * en éventail derrière (seules les 3 dernières restent visibles).
 */
export function CardStream({ cards, ms, perStep = 1, onEnd }: { cards: Card[]; ms: number; perStep?: number; onEnd: () => void }) {
  const [i, setI] = useState(0);
  const steps = Math.ceil(cards.length / perStep);
  useEffect(() => {
    if (i >= steps) {
      const t = window.setTimeout(onEnd, Math.min(ms, 600));
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setI((x) => x + 1), i === 0 ? 350 : ms);
    return () => window.clearTimeout(t);
  }, [i, steps, ms, onEnd]);
  const shown = Math.min(i, steps);
  const cur = shown > 0 ? cards.slice((shown - 1) * perStep, shown * perStep) : [];
  const prev = shown > 1 ? cards.slice(Math.max(0, (shown - 1) * perStep - 3), (shown - 1) * perStep) : [];
  return (
    <div className="card-stream" aria-live="off">
      <div className="stream-prev">
        {prev.map((c, k) => (
          <div key={`p${shown}-${k}`} className="stream-old" style={{ transform: `translateX(${(k - prev.length) * 14}px) rotate(${(k - prev.length) * 4}deg)` }}>
            <PlayingCard card={c} />
          </div>
        ))}
      </div>
      <div className="stream-cur" key={`c${shown}`}>
        {cur.map((c, k) => (
          <PlayingCard key={k} card={c} index={k} />
        ))}
      </div>
      <div className="stream-count">
        {Math.min(shown * perStep, cards.length)} / {cards.length}
      </div>
    </div>
  );
}

/** Rappel des étiquettes d'une série (affiché après une erreur). */
export function TagReplay({ cards }: { cards: Card[] }) {
  let rc = 0;
  return (
    <div className="tag-replay">
      {cards.map((c, k) => {
        const t = hiLo(c);
        rc += t;
        const rank = c.rank;
        const red = c.suit === 'H' || c.suit === 'D';
        return (
          <span key={k} className={`tag-card${red ? ' red' : ''}`} title={`compte après cette carte : ${fmtCount(rc)}`}>
            {rank}
            <i className={t > 0 ? 'pos' : t < 0 ? 'neg' : ''}>{t > 0 ? '+1' : t < 0 ? '−1' : '0'}</i>
          </span>
        );
      })}
    </div>
  );
}
