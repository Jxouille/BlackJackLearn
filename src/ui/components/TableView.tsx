/** Le tapis : main du dealer en haut, main(s) du joueur en bas. */
import { handTotal, isBlackjack, type Card } from '../../engine/cards.ts';
import type { Rules } from '../../engine/rules.ts';
import { CardSlot, PlayingCard } from './PlayingCard.tsx';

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
}: {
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
    <div className={`felt ${fx}`}>
      <div className="felt-rules">
        {rules.holeCard ? 'Carte cachée' : 'Pas de carte cachée'} · BJ {rules.blackjackPays === 1.5 ? '3:2' : '6:5'} ·{' '}
        {rules.dealerHitsSoft17 ? 'tire' : 'reste'} sur 17 souple
      </div>
      <div className="zone dealer-zone">
        <div className="zone-label">
          Dealer{visibleDealer.length > 1 && hidden === 0 ? ` · ${totalLabel(dealer)}` : ''}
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
