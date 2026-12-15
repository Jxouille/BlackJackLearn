/** Mémo des principes : règles générales + exceptions, en mots (pas de tableau). */
import { masteryOf } from '../../learning/leitner.ts';
import { candidates } from '../../learning/picker.ts';
import { familiesFor } from '../../strategy/principles.ts';
import { Header } from '../components/common.tsx';
import { useApp } from '../state.tsx';

export function Principles() {
  const { rules, progress, go } = useApp();
  return (
    <div className="screen">
      <Header title="Les principes" />
      <div className="content">
        <p className="muted">
          À relire après avoir joué. L’idée n’est pas d’apprendre des cases par cœur, mais de retrouver la décision en raisonnant :
          « qui prend le risque ? ».
        </p>
        {familiesFor(rules).map((f, i) => {
          const list = candidates(rules, { kind: 'family', family: f.id }, progress.cards);
          const m = list.filter((s) => masteryOf(progress.cards[s.key]) === 'maitrise').length;
          return (
            <section key={f.id} className="principle">
              <h3>
                {i + 1}. {f.titre}
              </h3>
              <p>{f.regle}</p>
              {f.exceptions.length > 0 && (
                <>
                  <p className="small">
                    <b>Exceptions à retenir :</b>
                  </p>
                  <ul>
                    {f.exceptions.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                </>
              )}
              <div className="principle-foot">
                <span className="muted small">
                  {m}/{list.length} maîtrisées
                </span>
                <button className="btn ghost small" onClick={() => go({ name: 'train', filter: { kind: 'family', family: f.id } })}>
                  S’entraîner
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
