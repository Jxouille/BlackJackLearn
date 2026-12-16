import { isDueReview, masteryOf } from '../../learning/leitner.ts';
import { todayKey } from '../../storage/progress.ts';
import { allSituations } from '../../learning/situations.ts';
import { presetOf, PRESETS } from '../../engine/rules.ts';
import { useApp } from '../state.tsx';
import { CountUp } from '../components/fx.tsx';

export function Home() {
  const { go, progress, rules } = useApp();
  const all = allSituations(rules);
  const mastered = all.filter((s) => masteryOf(progress.cards[s.key]) === 'maitrise').length;
  const now = Date.now();
  const due = all.filter((s) => isDueReview(progress.cards[s.key], now)).length;
  const learning = all.filter((s) => {
    const m = masteryOf(progress.cards[s.key]);
    return m === 'en-cours' || m === 'rechute';
  }).length;
  const preset = presetOf(rules);
  const today = progress.stats.day === todayKey() ? progress.stats.dayCount : 0;

  return (
    <div className="screen home">
      <div className="home-hero">
        <div className="logo" aria-hidden="true">
          <span>♠</span>
          <span className="red">♥</span>
        </div>
        <h1>BlackJackLearn</h1>
        <p className="muted">Comprendre chaque décision, jusqu’au réflexe.</p>
      </div>

      <div className="home-stats">
        <div>
          <b>
            <CountUp value={mastered} />
          </b>
          <span>/ {all.length} maîtrisées</span>
        </div>
        <div>
          <b>
            <CountUp value={learning} />
          </b>
          <span>en cours</span>
        </div>
        <div>
          <b>
            <CountUp value={today} />
          </b>
          <span>révisions aujourd’hui</span>
        </div>
      </div>

      <nav className="menu">
        <button className="menu-item film" onClick={() => go({ name: 'story' })}>
          <b>🎬 Histoire</b>
          <span>
            {progress.story.current
              ? `Reprendre le chapitre ${progress.story.current.chapter}`
              : progress.story.done.length > 0
                ? `${progress.story.done.length} chapitre(s) tourné(s)`
                : 'Silence, on compte !'}
          </span>
        </button>
        <button className="menu-item primary" onClick={() => go({ name: 'train' })}>
          <b>Entraînement</b>
          <span>{due > 0 ? `${due} révision(s) programmée(s) à faire` : 'Par famille ou mes erreurs'}</span>
        </button>
        <button className="menu-item" onClick={() => go({ name: 'free' })}>
          <b>Table libre</b>
          <span>{progress.bankroll.toLocaleString('fr-FR')} € fictifs</span>
        </button>
        <button className="menu-item" onClick={() => go({ name: 'exam' })}>
          <b>Examen</b>
          <span>{progress.stats.bestExam !== null ? `Meilleur : ${Math.round(progress.stats.bestExam * 100)} %` : 'Sans aide, chronométré'}</span>
        </button>
        <button className="menu-item count" onClick={() => go({ name: 'counting' })}>
          <b>🧮 Comptage</b>
          <span>Niveau avancé : Hi-Lo, true count, mises, écarts</span>
        </button>
        <button className="menu-item" onClick={() => go({ name: 'notebook' })}>
          <b>Mon carnet</b>
          <span>Le tableau que tu construis</span>
        </button>
        <div className="menu-row">
          <button className="menu-item small" onClick={() => go({ name: 'principles' })}>
            <b>Principes</b>
          </button>
          <button className="menu-item small" onClick={() => go({ name: 'about' })}>
            <b>À savoir</b>
          </button>
          <button className="menu-item small" onClick={() => go({ name: 'settings' })}>
            <b>Réglages</b>
          </button>
        </div>
      </nav>
      <p className="muted small center">Règles : {preset === 'custom' ? 'personnalisées' : PRESETS[preset].label}</p>
    </div>
  );
}
