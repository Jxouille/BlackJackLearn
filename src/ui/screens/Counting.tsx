/**
 * Écran « Comptage » : les exercices du niveau avancé, du plus simple au plus
 * complet, plus la fiche des écarts et le lien vers le simulateur de bankroll.
 */
import { useCallback, useState, type ReactNode } from 'react';
import { DEVIATION_SPECS, deviationsFor, FR_INDICES } from '../../strategy/deviations.ts';
import { PRESETS } from '../../engine/rules.ts';
import { rampById, RAMPS } from '../../counting/betting.ts';
import { Header, Sheet } from '../components/common.tsx';
import { Burst } from '../components/fx.tsx';
import { useApp } from '../state.tsx';
import { BetDrill, DeviationDrill, deviationRules, RunningDrill, TagDrill, TrueDrill } from '../counting/drills.tsx';
import { CountTable, type CountTableScore } from '../counting/CountTable.tsx';
import { fmtCount } from '../counting/kit.tsx';

type DrillId = 'tags' | 'running' | 'running-pairs' | 'true' | 'bet' | 'dev' | 'table';

interface DrillInfo {
  id: DrillId;
  title: string;
  desc: string;
  count: number;
  goal: number;
}

const DRILLS: DrillInfo[] = [
  { id: 'tags', title: '1. Les valeurs', desc: '+1, 0 ou −1 : le réflexe de base, en vitesse.', count: 30, goal: 27 },
  { id: 'running', title: '2. Le running count', desc: 'Des cartes défilent : donne le compte à la fin.', count: 5, goal: 4 },
  { id: 'running-pairs', title: '2 bis. Par paires', desc: 'Deux cartes à la fois : 10 et 5 s’annulent, on lit le résultat.', count: 5, goal: 4 },
  { id: 'true', title: '3. Le true count', desc: 'Running count ÷ jeux restants (lus sur la défausse).', count: 10, goal: 8 },
  { id: 'bet', title: '4. La mise', desc: 'Miser selon le compte, pas selon l’humeur.', count: 10, goal: 8 },
  { id: 'dev', title: '5. Les écarts', desc: 'Quand le compte change la bonne décision.', count: 12, goal: 10 },
  { id: 'table', title: '6. Table de comptage', desc: 'Tout ensemble : vraies mains, mises, contrôles du compte.', count: 20, goal: 0 },
];

const SPEEDS = [
  { ms: 1300, label: 'Lent' },
  { ms: 900, label: 'Moyen' },
  { ms: 600, label: 'Rapide' },
  { ms: 400, label: 'Casino' },
];

export function Counting() {
  const { progress, update, rules, go } = useApp();
  const [drill, setDrill] = useState<DrillId | null>(null);
  const [run, setRun] = useState(0);
  const [result, setResult] = useState<{ score: number; count: number; passed: boolean; detail?: ReactNode } | null>(null);
  const [devSheet, setDevSheet] = useState(false);
  const [guides, setGuides] = useState(true);
  const c = progress.counting;
  const ramp = rampById(c.ramp);
  const devRules = deviationRules(rules);
  const csm = rules.shuffle === 'csm';

  const saveBest = useCallback(
    (id: DrillId, ratio: number) =>
      update((p) => ({ ...p, counting: { ...p.counting, best: { ...p.counting.best, [id]: Math.max(p.counting.best[id] ?? 0, ratio) } } })),
    [update],
  );

  const onDone = useCallback(
    (score: number, passed: boolean) => {
      const info = DRILLS.find((d) => d.id === drill)!;
      saveBest(info.id, score / info.count);
      setResult({ score, count: info.count, passed });
    },
    [drill, saveBest],
  );

  const onTableDone = useCallback(
    (s: CountTableScore) => {
      const total = s.checks + s.bets + s.decisions;
      const ok = s.checksOk + s.betsOk + s.decisionsOk;
      saveBest('table', total ? ok / total : 0);
      setResult({
        score: ok,
        count: total,
        passed: total > 0 && ok / total >= 0.85,
        detail: (
          <ul className="list small">
            <li>
              Contrôles du compte : {s.checksOk}/{s.checks}
            </li>
            <li>
              Mises cohérentes : {s.betsOk}/{s.bets}
            </li>
            <li>
              Décisions justes : {s.decisionsOk}/{s.decisions}
            </li>
          </ul>
        ),
      });
    },
    [saveBest],
  );

  const start = (id: DrillId) => {
    setDrill(id);
    setResult(null);
    setRun((r) => r + 1);
  };

  if (drill) {
    const info = DRILLS.find((d) => d.id === drill)!;
    const back = () => {
      setDrill(null);
      setResult(null);
    };
    return (
      <div className="screen play counting-run">
        <Header title={info.title.replace(/^[\d ]+(bis)?\.\s*/, '')} onBack={back} />
        {result ? (
          <div className="drill-end pop">
            <Burst trigger={result.passed ? 1 : 0} big />
            <p className="exam-score">
              {result.score}/{result.count}
            </p>
            <p>{result.passed ? 'Objectif atteint. 👏' : drill === 'table' ? 'Séance terminée.' : `Objectif : ${info.goal}/${info.count}. On remet ça ?`}</p>
            {result.detail}
            <div className="btn-row">
              <button className="btn ghost" onClick={back}>
                Retour
              </button>
              <button className="btn primary" onClick={() => start(drill)}>
                Recommencer
              </button>
            </div>
          </div>
        ) : (
          <div key={run} className="drill-host">
            {drill === 'tags' && <TagDrill count={info.count} goal={info.goal} onDone={onDone} />}
            {drill === 'running' && <RunningDrill count={info.count} goal={info.goal} onDone={onDone} cards={12} ms={c.speedMs} />}
            {drill === 'running-pairs' && <RunningDrill count={info.count} goal={info.goal} onDone={onDone} cards={16} ms={c.speedMs} perStep={2} />}
            {drill === 'true' && <TrueDrill count={info.count} goal={info.goal} onDone={onDone} guides={guides} />}
            {drill === 'bet' && <BetDrill count={info.count} goal={info.goal} onDone={onDone} ramp={ramp} fromRc />}
            {drill === 'dev' && <DeviationDrill count={info.count} goal={info.goal} onDone={onDone} rules={devRules} />}
            {drill === 'table' && <CountTable rules={devRules} ramp={ramp} hands={info.count} onDone={onTableDone} />}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="screen counting">
      <Header title="Comptage" />
      <div className="content">
        <div className="notice info">
          <b>Avant de compter, lis la table.</b> Le comptage ne sert à rien si : le blackjack paie 6:5, les cartes passent dans une
          machine à mélange continu (fréquent en France), ou la carte de coupe est placée trop tôt (moins de ¾ du sabot). Compter n’est
          pas illégal, mais le casino peut te demander de partir.
          {csm && <p className="ko">Tes réglages utilisent une machine à mélange continu : les exercices passent en sabot à la main.</p>}
        </div>

        <div className="list">
          {DRILLS.map((d) => {
            const best = c.best[d.id];
            return (
              <button key={d.id} className="list-item drill-item" onClick={() => start(d.id)}>
                <span>
                  <b>{d.title}</b>
                  <span className="muted small">{d.desc}</span>
                </span>
                {best !== undefined && <span className={`best ${best >= (d.goal || 0.85 * d.count) / d.count ? 'ok' : ''}`}>{Math.round(best * 100)} %</span>}
              </button>
            );
          })}
          <button className="list-item drill-item" onClick={() => go({ name: 'bankroll' })}>
            <span>
              <b>7. Bankroll et risque de ruine</b>
              <span className="muted small">Simule des centaines de milliers de mains : ce que le comptage rapporte vraiment.</span>
            </span>
          </button>
        </div>

        <h2 className="list-title">Réglages</h2>
        <div className="form">
          <div className="form-row">
            <span>Vitesse des cartes</span>
            <div className="pills">
              {SPEEDS.map((s) => (
                <button
                  key={s.ms}
                  className={`pill${c.speedMs === s.ms ? ' selected' : ''}`}
                  onClick={() => update((p) => ({ ...p, counting: { ...p.counting, speedMs: s.ms } }))}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <div className="form-row">
            <span>Rampe de mise</span>
            <div className="pills">
              {RAMPS.filter((r) => r.id !== 'plat').map((r) => (
                <button key={r.id} className={`pill${c.ramp === r.id ? ' selected' : ''}`} onClick={() => update((p) => ({ ...p, counting: { ...p.counting, ramp: r.id } }))}>
                  {r.label.replace(/^\S+ /, '')}
                </button>
              ))}
            </div>
          </div>
          <label className="form-row toggle">
            <span>Graduations sur la défausse (débutant)</span>
            <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />
          </label>
        </div>
        <button className="btn ghost" onClick={() => setDevSheet(true)}>
          📋 La fiche des écarts
        </button>
      </div>

      <Sheet open={devSheet} onClose={() => setDevSheet(false)} title="Les écarts (true count)">
        <DeviationSheet />
      </Sheet>
    </div>
  );
}

function DeviationSheet() {
  const fr = deviationsFor(PRESETS.fr.rules)!;
  const lbl = { hit: 'Tirer', stand: 'Rester', double: 'Doubler', split: 'Séparer', surrender: 'Abandonner', insurance: 'Assurance' } as const;
  return (
    <div className="prose">
      <p>
        Règles françaises (pas de carte cachée). « Rester à partir de +1 » veut dire : au true count +1 ou plus, on reste ; en dessous, on
        suit la stratégie de base.
      </p>
      <table className="dev-table">
        <thead>
          <tr>
            <th>Main</th>
            <th>Écart</th>
            <th>Indice</th>
          </tr>
        </thead>
        <tbody>
          {fr.map((d) => (
            <tr key={d.id}>
              <td>{d.label}</td>
              <td>{lbl[d.alt]}</td>
              <td>
                {d.dir === 'above' ? '≥ ' : '< '}
                {fmtCount(d.index)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small">
        <b>Différence avec les tables américaines :</b>{' '}
        {DEVIATION_SPECS.filter((s) => FR_INDICES[s.id] === null)
          .map((s) => s.label)
          .join(', ')}{' '}
        : en France, on ne double jamais, quel que soit le compte. Sans carte cachée, un blackjack du croupier emporte aussi la mise
        doublée. En échange, 11 contre 10 se double à partir de +4.
      </p>
      <p className="small muted">
        Indices recalculés par l’app avec son calculateur exact (la même méthode retrouve les indices américains publiés à ±1 près).
      </p>
    </div>
  );
}
