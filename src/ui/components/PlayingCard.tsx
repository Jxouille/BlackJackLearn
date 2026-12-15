/** Carte à jouer dessinée en SVG (aucune image externe). */
import type { Card, Suit } from '../../engine/cards.ts';

const RED: Record<Suit, boolean> = { S: false, H: true, D: true, C: false };

/** Symboles de couleur dessinés à la main (cadre 20 × 20) : évite les emojis d'iOS. */
export function SuitShape({ suit, x, y, size, flip = false }: { suit: Suit; x: number; y: number; size: number; flip?: boolean }) {
  const s = size / 20;
  const t = `translate(${x} ${y}) scale(${s})${flip ? ' rotate(180 10 10)' : ''}`;
  switch (suit) {
    case 'H':
      return <path transform={t} d="M10 18C3 12 0 9 0 5.5 0 2.5 2.3.5 5 .5c2 0 3.8 1.2 5 3 1.2-1.8 3-3 5-3 2.7 0 5 2 5 5 0 3.5-3 6.5-10 12.5z" />;
    case 'D':
      return <path transform={t} d="M10 0l8 10-8 10-8-10z" />;
    case 'S':
      return (
        <path
          transform={t}
          d="M10 0c3 5 10 8 10 12.5 0 3-2.5 4.5-5 4.5-1.7 0-3-.7-4-2 .3 2 1 3.5 3 5H6c2-1.5 2.7-3 3-5-1 1.3-2.3 2-4 2-2.5 0-5-1.5-5-4.5C0 8 7 5 10 0z"
        />
      );
    case 'C':
      return (
        <g transform={t}>
          <circle cx="10" cy="5" r="4.6" />
          <circle cx="4.8" cy="11.2" r="4.6" />
          <circle cx="15.2" cy="11.2" r="4.6" />
          <circle cx="10" cy="9.5" r="3.2" />
          <path d="M9 10h2l1.6 10H7.4z" />
        </g>
      );
  }
}

function Face({ card }: { card: Card }) {
  const color = RED[card.suit] ? '#c0262d' : '#1a1a1a';
  const label = card.rank;
  const fs = label === '10' ? 19 : 22;
  return (
    <svg viewBox="0 0 100 140" className="card-svg" aria-hidden="true">
      <rect x="1" y="1" width="98" height="138" rx="9" fill="#fdfdfb" stroke="#c9c6bd" strokeWidth="1.5" />
      <g fill={color}>
        <text x="8" y="25" fontSize={fs} fontWeight="700" fontFamily="-apple-system, system-ui, sans-serif" letterSpacing="-1">
          {label}
        </text>
        <SuitShape suit={card.suit} x={8} y={31} size={13} />
        <g transform="rotate(180 50 70)">
          <text x="8" y="25" fontSize={fs} fontWeight="700" fontFamily="-apple-system, system-ui, sans-serif" letterSpacing="-1">
            {label}
          </text>
          <SuitShape suit={card.suit} x={8} y={31} size={13} />
        </g>
        {['J', 'Q', 'K'].includes(label) ? (
          <>
            <rect x="24" y="34" width="52" height="72" rx="5" fill="none" stroke={color} strokeWidth="2" />
            <text x="50" y="82" fontSize="38" fontWeight="700" textAnchor="middle" fontFamily="Georgia, serif">
              {label === 'J' ? 'V' : label === 'Q' ? 'D' : 'R'}
            </text>
          </>
        ) : (
          <SuitShape suit={card.suit} x={28} y={48} size={44} />
        )}
      </g>
    </svg>
  );
}

function Back() {
  return (
    <svg viewBox="0 0 100 140" className="card-svg" aria-hidden="true">
      <defs>
        <pattern id="bj-back" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="10" height="10" fill="#8e1f2b" />
          <rect width="5" height="10" fill="#a32734" />
        </pattern>
      </defs>
      <rect x="1" y="1" width="98" height="138" rx="9" fill="#fdfdfb" stroke="#c9c6bd" strokeWidth="1.5" />
      <rect x="7" y="7" width="86" height="126" rx="6" fill="url(#bj-back)" />
    </svg>
  );
}

const SUIT_NAMES: Record<Suit, string> = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };
const RANK_NAMES: Record<string, string> = { A: 'As', J: 'Valet', Q: 'Dame', K: 'Roi' };

/**
 * Carte avec animation de distribution et de retournement.
 * `faceDown` : face cachée (carte cachée du dealer en règle américaine).
 */
export function PlayingCard({ card, faceDown = false, index = 0 }: { card?: Card; faceDown?: boolean; index?: number }) {
  const label = card && !faceDown ? `${RANK_NAMES[card.rank] ?? card.rank} de ${SUIT_NAMES[card.suit]}` : 'carte face cachée';
  return (
    <div className="card deal" style={{ animationDelay: `${index * 90}ms` }} role="img" aria-label={label}>
      <div className={`card-inner${faceDown || !card ? ' flipped' : ''}`}>
        <div className="card-face front">{card && <Face card={card} />}</div>
        <div className="card-face back">
          <Back />
        </div>
      </div>
    </div>
  );
}

/** Emplacement vide (2e carte du dealer pas encore distribuée en ENHC). */
export function CardSlot() {
  return <div className="card slot" aria-label="pas encore de 2e carte" />;
}
