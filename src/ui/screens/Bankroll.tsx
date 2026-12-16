/**
 * Bankroll et risque de ruine : ce que le comptage donne vraiment, en euros,
 * sur la durée choisie. Les statistiques par true count viennent de millions
 * de mains simulées (src/counting/tcStats.ts) ; tout se recalcule
 * instantanément quand on change un réglage. Sans enjoliver.
 */
import { useMemo, useState } from 'react';
import { RAMPS, rampById } from '../../counting/betting.ts';
import { combine, horizon, TABLE_KINDS, TC_MAX, TC_MIN, TC_STATS } from '../../counting/tcStats.ts';
import { Header } from '../components/common.tsx';
import { useApp } from '../state.tsx';
import { fmtCount } from '../counting/kit.tsx';

const HANDS_PER_HOUR = 60;
const eur = (x: number) => `${x < 0 ? '−' : x > 0 ? '+' : ''}${Math.abs(Math.round(x)).toLocaleString('fr-FR')} €`;
const pct = (x: number, d = 2) => `${x < 0 ? '−' : '+'}${Math.abs(x * 100).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d })} %`;
const prob = (p: number) => (p < 0.005 ? 'moins de 1 %' : p > 0.995 ? 'presque 100 %' : `${Math.round(p * 100)} %`);

function Pills<T extends string | number>({ value, set, opts, fmt }: { value: T; set: (v: T) => void; opts: readonly T[]; fmt: (v: T) => string }) {
  return (
    <div className="pills">
      {opts.map((o) => (
        <button key={String(o)} className={`pill${value === o ? ' selected' : ''}`} onClick={() => set(o)}>
          {fmt(o)}
        </button>
      ))}
    </div>
  );
}

export function Bankroll() {
  const { go, progress } = useApp();
  const [table, setTable] = useState('bonne');
  const [rampId, setRampId] = useState(progress.counting.ramp);
  const [unit, setUnit] = useState(10);
  const [bank, setBank] = useState(2000);
  const [hours, setHours] = useState(100);

  const stats = TC_STATS[table];
  const res = useMemo(() => {
    if (!stats) return null;
    const o = combine(stats, rampById(rampId));
    return { o, h: horizon(o, hours * HANDS_PER_HOUR, bank / unit) };
  }, [stats, rampId, hours, bank, unit]);

  return (
    <div className="screen bankroll">
      <Header title="Bankroll et risque" onBack={() => go({ name: 'counting' })} />
      <div className="content">
        <p className="muted small">
          Un compteur parfait (Hi-Lo, écarts, mises selon le true count) joue {HANDS_PER_HOUR} mains par heure. Les chiffres viennent de
          millions de mains simulées avec le moteur de l’app.
        </p>
        <div className="form">
          <div className="form-row column">
            <span>Table</span>
            <div className="radio-list">
              {TABLE_KINDS.map((t) => (
                <label key={t.id}>
                  <input type="radio" name="table" checked={table === t.id} onChange={() => setTable(t.id)} /> {t.label}
                </label>
              ))}
            </div>
          </div>
          <div className="form-row column">
            <span>Rampe de mise</span>
            <Pills value={rampId} set={setRampId} opts={RAMPS.map((r) => r.id)} fmt={(id) => rampById(id).label} />
          </div>
          <div className="form-row column">
            <span>Unité de mise</span>
            <Pills value={unit} set={setUnit} opts={[5, 10, 25]} fmt={(v) => `${v} €`} />
          </div>
          <div className="form-row column">
            <span>Bankroll (argent réservé au jeu)</span>
            <Pills value={bank} set={setBank} opts={[500, 1000, 2000, 5000, 10000]} fmt={(v) => `${v.toLocaleString('fr-FR')} €`} />
          </div>
          <div className="form-row column">
            <span>Durée de jeu</span>
            <Pills value={hours} set={setHours} opts={[10, 50, 100, 500]} fmt={(v) => `${v} h`} />
          </div>
        </div>

        {res && stats && (
          <div className="bank-results" key={`${table}-${rampId}-${unit}-${bank}-${hours}`}>
            <h2 className="list-title">Résultats</h2>
            <div className="home-stats">
              <div>
                <b className={res.o.edge > 0 ? 'ok' : 'ko'}>{pct(res.o.edge)}</b>
                <span>avantage (gain ÷ mises)</span>
              </div>
              <div>
                <b>{eur(res.o.mean * unit * HANDS_PER_HOUR)}</b>
                <span>gain moyen / heure</span>
              </div>
              <div>
                <b>±{Math.round(res.o.sd * unit * Math.sqrt(HANDS_PER_HOUR)).toLocaleString('fr-FR')} €</b>
                <span>écart-type / heure</span>
              </div>
            </div>
            <ul className="list small">
              <li>
                Après {hours} h : gain espéré <b>{eur(res.h.expected * unit)}</b>, avec des écarts de ±
                {Math.round(res.h.sd * unit).toLocaleString('fr-FR')} € (un écart-type).
              </li>
              <li>
                Chance de finir en perte : <b>{prob(res.h.pLoss)}</b>.
              </li>
              <li>
                Un mauvais jour (1 fois sur 20), le résultat est pire que <b>{eur(Math.max(-bank, res.h.bad5 * unit))}</b>.
              </li>
              <li>
                Risque de perdre toute la bankroll ({bank.toLocaleString('fr-FR')} €) avant la fin : <b>{prob(res.h.pRuin)}</b>
                {res.o.mean <= 0 && ' ; et à la longue, la ruine est certaine (avantage négatif)'}.
              </li>
              <li>Mise moyenne : {(res.o.avgBet * unit).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} €.</li>
            </ul>
            {table === 'csm' && (
              <p className="notice ko">Avec un mélangeur continu, le compte reste à 0 : on mise toujours le minimum et la maison garde son avantage.</p>
            )}
            {table === '65' && <p className="notice ko">Le 6:5 coûte environ 1,4 % : bien plus que ce que le comptage rapporte.</p>}
            {table === 'coupe' && <p className="notice ko">Coupe à la moitié : les comptes élevés deviennent rares, l’avantage fond.</p>}
            <details className="small">
              <summary>Avantage selon le true count</summary>
              <table className="dev-table">
                <thead>
                  <tr>
                    <th>True count</th>
                    <th>Avantage</th>
                    <th>Part des mains</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.share.map((s, i) =>
                    s > 0 ? (
                      <tr key={i}>
                        <td>{i + TC_MIN === TC_MIN ? `≤ ${fmtCount(TC_MIN)}` : i + TC_MIN === TC_MAX ? `≥ ${fmtCount(TC_MAX)}` : fmtCount(i + TC_MIN)}</td>
                        <td className={stats.mean[i]! > 0 ? 'ok' : 'ko'}>{pct(stats.mean[i]!, 1)}</td>
                        <td>{Math.round(s * 100)} %</td>
                      </tr>
                    ) : null,
                  )}
                </tbody>
              </table>
              <p className="muted">D’après {(stats.hands / 1e6).toLocaleString('fr-FR')} millions de mains simulées.</p>
            </details>
          </div>
        )}

        <div className="notice">
          <b>À garder en tête.</b> Ces chiffres supposent un compteur sans aucune erreur, jamais repéré, qui ne joue que de bonnes tables.
          Chaque erreur de compte ou de décision mange une partie d’un avantage déjà minuscule. La bankroll, c’est de l’argent dont tu peux te
          passer entièrement. Si le jeu n’est plus un jeu : Joueurs Info Service, 09 74 75 13 13 (appel non surtaxé).
        </div>
      </div>
    </div>
  );
}
