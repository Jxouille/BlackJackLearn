/** Le tapis : main du dealer en haut, main(s) du joueur en bas. */
import { handTotal, isBlackjack, type Card } from '../../engine/cards.ts';
import type { Rules } from '../../engine/rules.ts';
import type { TableDesign } from '../../story/types.ts';
import { shade } from '../story/Portrait.tsx';
import type { CSSProperties } from 'react';
import { CardSlot, PlayingCard } from './PlayingCard.tsx';

/** Textes imprimés en arc sur le tapis, comme sur une vraie table. */
function PrintedFelt({ design }: { design: TableDesign }) {
  const id = `arc-${design.id}`;
  // La taille du texte s'adapte à sa longueur pour tenir sur l'arc.
  // (longueur de l'arc ÷ nb de caractères, moins l'espacement, ÷ largeur moyenne d'une lettre)
  const casinoSize = Math.min(22, (400 / design.casino.length - 4) / 0.72);
  const ruleSize = Math.min(13, (330 / design.printed.length - 2.5) / 0.74);
  return (
    <svg className="felt-print" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <path id={`${id}-a`} d="M30 40 Q200 170 370 40" />
        <path id={`${id}-b`} d="M60 80 Q200 190 340 80" />
      </defs>
      <text className="print-casino" style={{ fontSize: casinoSize }}>
        <textPath href={`#${id}-a`} startOffset="50%" textAnchor="middle">
          {design.casino.toUpperCase()}
        </textPath>
      </text>
      <text className="print-rule" style={{ fontSize: ruleSize }}>
        <textPath href={`#${id}-b`} startOffset="50%" textAnchor="middle">
          {design.printed.toUpperCase()}
        </textPath>
      </text>
      {design.limits && (
        <text x="200" y="196" textAnchor="middle" className="print-limits">
          {design.limits}
        </text>
      )}
    </svg>
  );
}

export interface HandView {
  cards: Card[];
  label?: string;
  active?: boolean;
  result?: string;
  resultKind?: 'win' | 'lose' | 'push';
}

function totalLabel(cards: Card[]): string {
  if (cards.length === 0) return '';
  if (isBlackjack(cards)) return 'Blackjack';
  const { total, soft } = handTotal(cards);
  if (total > 21) return `${total} — sauté`;
  return soft && total < 21 ? `${total - 10} / ${total}` : String(total);
}

export function TableView({
  dealer,
  dealerHidden,
  showSlot,
  hands,
  rules,
  fx = '',
  design,
  dealerLabel = 'Dealer',
}: {
  /** Look d'une table de l'histoire (couleur du tapis, textes imprimés). */
  design?: TableDesign;
  /** Nom affiché pour le croupier. */
  dealerLabel?: string;
  /** Classe d'effet sur le tapis : 'shake' (erreur), 'glow' (bonne réponse / gain). */
  fx?: string;
  dealer: Card[];
  /** Nombre de cartes du dealer face cachée (à la fin de sa main). */
  dealerHidden?: number;
  /** ENHC : montrer l'emplacement vide de la 2e carte. */
  showSlot?: boolean;
  hands: HandView[];
  rules: Rules;
}) {
  const hidden = dealerHidden ?? 0;
  const visibleDealer = dealer.slice(0, dealer.length - hidden);
  return (
    <div
      className={`felt ${fx}${design ? ' designed' : ''}`}
      style={
        design
          ? ({
              '--felt-a': shade(design.felt, 0.18),
              '--felt-b': design.felt,
              '--felt-c': shade(design.felt, -0.25),
              '--rail': design.rail ?? '#5a3a22',
            } as CSSProperties)
          : undefined
      }
    >
      {design ? (
        <PrintedFelt design={design} />
      ) : (
        <div className="felt-rules">
          {rules.holeCard ? 'Carte cachée' : 'Pas de carte cachée'} · BJ {rules.blackjackPays === 1.5 ? '3:2' : '6:5'} ·{' '}
          {rules.dealerHitsSoft17 ? 'tire' : 'reste'} sur 17 souple
        </div>
      )}
      <div className="zone dealer-zone">
        <div className="zone-label">
          {dealerLabel}{visibleDealer.length > 1 && hidden === 0 ? ` · ${totalLabel(dealer)}` : ''}
        </div>
        <div className="cards">
          {dealer.map((c, i) => (
            <PlayingCard key={i} card={c} faceDown={i >= dealer.length - hidden} index={i} />
          ))}
          {showSlot && dealer.length === 1 && <CardSlot />}
        </div>
      </div>
      <div className={`zone player-zone${hands.length > 1 ? ' multi' : ''}`}>
        {hands.map((h, k) => (
          <div key={k} className={`hand${h.active ? ' active' : ''}`}>
            <div className="cards">
              {h.cards.map((c, i) => (
                <PlayingCard key={i} card={c} index={i} />
              ))}
            </div>
            <div className="zone-label">
              {h.label ? `${h.label} · ` : ''}
              {totalLabel(h.cards)}
              {h.result && <span className={`result ${h.resultKind ?? ''}`}> {h.result}</span>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
