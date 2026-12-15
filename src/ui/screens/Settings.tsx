/** Réglages : règles de la table, coach, examen, sauvegarde (export / import). */
import { useRef, useState, type ReactNode } from 'react';
import { describeRules, presetOf, PRESETS, type DoubleRule, type PresetId, type Rules } from '../../engine/rules.ts';
import { defaultProgress, exportJSON, importJSON, mergeProgress, resetProgress } from '../../storage/progress.ts';
import { tableFor } from '../../strategy/basicStrategy.ts';
import { Header } from '../components/common.tsx';
import { useApp } from '../state.tsx';

export function Settings() {
  const { progress, update, rules } = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const preset = presetOf(rules);

  const setRules = (patch: Partial<Rules>) =>
    update((p) => {
      const r = { ...p.settings.rules, ...patch };
      return { ...p, settings: { ...p.settings, rules: r, preset: presetOf(r) } };
    });
  const choosePreset = (id: PresetId) => {
    if (id === 'custom') return;
    update((p) => ({ ...p, settings: { ...p.settings, preset: id, rules: PRESETS[id].rules } }));
  };

  const doExport = async () => {
    const json = exportJSON(progress);
    const name = `blackjacklearn-${new Date().toISOString().slice(0, 10)}.json`;
    const file = new File([json], name, { type: 'application/json' });
    // iPhone : feuille de partage (AirDrop, Fichiers, Mail…). Sinon : téléchargement classique.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Sauvegarde BlackJackLearn' });
        setMsg('Sauvegarde partagée.');
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    setMsg('Fichier de sauvegarde téléchargé.');
  };

  const doImport = async (f: File) => {
    try {
      const incoming = importJSON(await f.text());
      update((p) => mergeProgress(p, incoming));
      setMsg('Progression importée et fusionnée avec celle de cet appareil.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  const doReset = async () => {
    if (!confirm('Effacer toute la progression de cet appareil ? (Pense à exporter avant.)')) return;
    await resetProgress();
    update(() => defaultProgress());
    setMsg('Progression effacée.');
  };

  return (
    <div className="screen">
      <Header title="Réglages" />
      <div className="content settings">
        <section>
          <h3>Règles de la table</h3>
          <div className="radio-list">
            {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((id) => (
              <label key={id} className={preset === id ? 'on' : ''}>
                <input type="radio" name="preset" checked={preset === id} onChange={() => choosePreset(id)} />
                {PRESETS[id].label}
              </label>
            ))}
            <label className={preset === 'custom' ? 'on' : ''}>
              <input type="radio" name="preset" checked={preset === 'custom'} readOnly disabled />
              Personnalisées (modifie un réglage ci-dessous)
            </label>
          </div>

          <details>
            <summary>Détail des règles</summary>
            <div className="form">
              <Row label="Nombre de jeux">
                <select value={rules.decks} onChange={(e) => setRules({ decks: Number(e.target.value) })}>
                  {[1, 2, 4, 6, 8].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </Row>
              <Toggle label="Carte cachée (règle américaine)" value={rules.holeCard} onChange={(v) => setRules({ holeCard: v })} />
              {!rules.holeCard && (
                <Row label="Blackjack du dealer">
                  <select value={rules.enhcLoseAll ? 'all' : 'obo'} onChange={(e) => setRules({ enhcLoseAll: e.target.value === 'all' })}>
                    <option value="all">toutes les mises perdues</option>
                    <option value="obo">mise initiale seulement</option>
                  </select>
                </Row>
              )}
              <Toggle label="Le dealer tire sur 17 souple (H17)" value={rules.dealerHitsSoft17} onChange={(v) => setRules({ dealerHitsSoft17: v })} />
              <Row label="Blackjack payé">
                <select value={rules.blackjackPays} onChange={(e) => setRules({ blackjackPays: Number(e.target.value) })}>
                  <option value={1.5}>3:2</option>
                  <option value={1.2}>6:5 (à éviter)</option>
                </select>
              </Row>
              <Row label="Double autorisé sur">
                <select value={rules.doubleOn} onChange={(e) => setRules({ doubleOn: e.target.value as DoubleRule })}>
                  <option value="any">toute main de 2 cartes</option>
                  <option value="9-11">9, 10, 11</option>
                  <option value="10-11">10, 11</option>
                </select>
              </Row>
              <Toggle label="Double après séparation" value={rules.doubleAfterSplit} onChange={(v) => setRules({ doubleAfterSplit: v })} />
              <Toggle label="Abandon (surrender)" value={rules.surrender === 'late'} onChange={(v) => setRules({ surrender: v ? 'late' : 'none' })} />
              <Toggle label="Assurance proposée" value={rules.insurance} onChange={(v) => setRules({ insurance: v })} />
              <Row label="Mélange">
                <select value={rules.shuffle} onChange={(e) => setRules({ shuffle: e.target.value as 'hand' | 'csm' })}>
                  <option value="hand">sabot à la main</option>
                  <option value="csm">machine à mélange continu</option>
                </select>
              </Row>
            </div>
            <p className="muted small">
              {tableFor(rules)
                ? `Stratégie : tableau de référence « ${tableFor(rules)!.label} ».`
                : 'Pas de tableau publié pour ces règles : la stratégie est calculée par l’app (calcul exact).'}
            </p>
          </details>
          <p className="muted small">{describeRules(rules).join(' · ')}</p>
        </section>

        <section>
          <h3>Jeu</h3>
          <Toggle
            label="Coach à la table libre"
            value={progress.settings.coachFreePlay}
            onChange={(v) => update((p) => ({ ...p, settings: { ...p.settings, coachFreePlay: v } }))}
          />
          <Row label="Temps par décision (examen)">
            <select
              value={progress.settings.examSeconds}
              onChange={(e) => update((p) => ({ ...p, settings: { ...p.settings, examSeconds: Number(e.target.value) } }))}
            >
              {[5, 8, 10, 15, 30].map((s) => (
                <option key={s} value={s}>
                  {s} s
                </option>
              ))}
            </select>
          </Row>
          <p className="muted small">Sons : désactivés (à venir).</p>
        </section>

        <section>
          <h3>Sauvegarde</h3>
          <p className="small">
            Ta progression est enregistrée automatiquement sur cet appareil. Pour la transférer (iPhone ⇄ PC) ou la mettre à l’abri :
            exporte-la, puis importe le fichier sur l’autre appareil. L’import <b>fusionne</b> les deux progressions, rien n’est perdu.
          </p>
          <div className="btn-row">
            <button className="btn primary" onClick={() => void doExport()}>
              Exporter
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>
              Importer
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void doImport(f);
                e.target.value = '';
              }}
            />
          </div>
          {msg && <p className="notice">{msg}</p>}
          <button className="btn danger small" onClick={() => void doReset()}>
            Effacer la progression
          </button>
        </section>
        <p className="muted small center">BlackJackLearn v{__APP_VERSION__}</p>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="form-row">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="form-row toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}
