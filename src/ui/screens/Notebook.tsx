/**
 * Mon carnet : le tableau de stratégie, grisé au départ. Chaque case ne
 * révèle sa réponse que lorsqu'elle est maîtrisée (bonnes réponses espacées
 * dans le temps). Une case maîtrisée qui redevient fausse passe en orange.
 */
import { useState } from 'react';
import { UPCARDS, upCardLabel, type UpCard } from '../../engine/cards.ts';
import { masteryOf, type Mastery } from '../../learning/leitner.ts';
import {
  allSituations,
  cellAction,
  HARD_ROWS,
  PAIR_ROWS,
  rowLabel,
  rowLongLabel,
  situationKey,
  SOFT_ROWS,
  type RowId,
} from '../../learning/situations.ts';
import { familiesOf, familyById } from '../../strategy/principles.ts';
import { Header, Sheet } from '../components/common.tsx';
import { useApp } from '../state.tsx';

const SHORT: Record<string, string> = { hit: 'T', stand: 'R', double: 'D', split: 'S', surrender: 'Ab', 'no-insurance': 'Non' };
const TABS = [
  { id: 'hard', label: 'Mains dures', rows: HARD_ROWS },
  { id: 'soft', label: 'Souples', rows: SOFT_ROWS },
  { id: 'pair', label: 'Paires', rows: PAIR_ROWS },
] as const;

const MASTERY_LABEL: Record<Mastery, string> = {
  nouveau: 'Jamais vue',
  'en-cours': 'En cours d’apprentissage',
  maitrise: 'Maîtrisée',
  rechute: 'À retravailler (déjà maîtrisée une fois)',
};

export function Notebook() {
  const { rules, progress, go } = useApp();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('hard');
  const [sel, setSel] = useState<{ row: RowId; up: UpCard } | null>(null);
  const all = allSituations(rules);
  const mastered = all.filter((s) => masteryOf(progress.cards[s.key]) === 'maitrise').length;
  const rows = TABS.find((t) => t.id === tab)!.rows;

  const cell = (row: RowId, up: UpCard) => {
    const key = situationKey(rules, row, up);
    const m = masteryOf(progress.cards[key]);
    const c = progress.cards[key];
    const action = cellAction(row, up, rules);
    // Teinte « en cours » selon la boîte Leitner (1 à 3).
    const level = c && m === 'en-cours' ? Math.min(3, Math.max(1, c.box)) : 0;
    return (
      <button
        key={up}
        className={`nb-cell m-${m} lvl-${level}${m === 'maitrise' ? ` a-${action}` : ''}`}
        onClick={() => setSel({ row, up })}
        aria-label={`${rowLongLabel(row)} contre ${upCardLabel(up)} : ${MASTERY_LABEL[m]}`}
      >
        {m === 'maitrise' ? SHORT[action] : m === 'rechute' ? '!' : ''}
      </button>
    );
  };

  const selKey = sel ? situationKey(rules, sel.row, sel.up) : '';
  const selCard = sel ? progress.cards[selKey] : undefined;
  const selM = masteryOf(selCard);
  const selFams = sel ? familiesOf(sel.row, sel.up, rules) : [];

  return (
    <div className="screen">
      <Header title="Mon carnet" />
      <div className="content">
        <div className="nb-summary">
          <div className="progress-bar">
            <span style={{ width: `${(mastered / all.length) * 100}%` }} />
          </div>
          <span>
            <b>{mastered}</b> / {all.length} cases maîtrisées
          </span>
        </div>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="nb-grid" role="grid">
          <div className="nb-corner">Toi \ Dealer</div>
          {UPCARDS.map((u) => (
            <div key={u} className="nb-head">
              {u === 11 ? 'A' : u}
            </div>
          ))}
          {rows.map((r) => (
            <div key={r} className="nb-row" role="row">
              <div className="nb-label">{rowLabel(r)}</div>
              {UPCARDS.map((u) => cell(r, u))}
            </div>
          ))}
        </div>
        {rules.insurance && tab === 'hard' && (
          <div className="nb-ins">
            <span>Assurance (dealer montre un As)</span>
            {cell('INS', 11)}
          </div>
        )}
        <div className="legend">
          <span>
            <i className="nb-cell m-nouveau" /> jamais vue
          </span>
          <span>
            <i className="nb-cell m-en-cours lvl-2" /> en cours
          </span>
          <span>
            <i className="nb-cell m-maitrise a-stand" /> maîtrisée
          </span>
          <span>
            <i className="nb-cell m-rechute" /> à retravailler
          </span>
        </div>
        <p className="muted small">
          T = tirer, R = rester, D = doubler, S = séparer{rules.surrender === 'late' ? ', Ab = abandonner' : ''}. Chaque case a un niveau de 0 à 4. Une bonne réponse la fait monter, mais seulement si elle
          était due : niveaux 1 et 2 le jour même, niveau 3 après 10 minutes, niveau 4 (maîtrisée) le lendemain. Elle se révèle alors.
        </p>
        <p className="muted small">Le carnet est propre au jeu de règles actif : changer de règles affiche un autre carnet.</p>
      </div>

      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? `${rowLongLabel(sel.row)} contre ${upCardLabel(sel.up)}` : ''}>
        {sel && (
          <div>
            <p>
              <b>{MASTERY_LABEL[selM]}</b>
              {selCard && selCard.attempts > 0 && (
                <span className="muted">
                  {' '}
                  · {selCard.correct}/{selCard.attempts} justes
                </span>
              )}
            </p>
            {selM === 'maitrise' ? (
              <p>
                Ta réponse : <b>{SHORT[cellAction(sel.row, sel.up, rules)]}</b>
              </p>
            ) : (
              <p className="muted">La réponse se révélera quand tu l’auras maîtrisée.</p>
            )}
            {selFams.map((f) => (
              <p key={f} className="small">
                Famille : <b>{familyById(f).titre}</b>
              </p>
            ))}
            {selFams[0] && (
              <button className="btn primary" onClick={() => go({ name: 'train', filter: { kind: 'family', family: selFams[0]! } })}>
                M’entraîner sur cette famille
              </button>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
