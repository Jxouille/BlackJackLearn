/** Écran « Histoire » : liste des chapitres, reprise, journal des scènes vues. */
import { useCallback, useState } from 'react';
import { STORY } from '../../story/data/index.ts';
import type { StoryVars } from '../../story/compile.ts';
import type { Chapter } from '../../story/types.ts';
import { Header } from '../components/common.tsx';
import { useApp } from '../state.tsx';
import { StoryPlayer, type StoryPos } from './StoryPlayer.tsx';

type View = { kind: 'list' } | { kind: 'play'; chapter: Chapter; start: StoryPos; replay: boolean } | { kind: 'end'; chapter: Chapter };

export function StoryScreen() {
  const { progress, update } = useApp();
  const story = progress.story;
  const [view, setView] = useState<View>({ kind: 'list' });
  const chapters = STORY.chapters;

  // Un chapitre est ouvert si c'est le premier, ou si le précédent est terminé.
  const unlocked = (c: Chapter, i: number) => i === 0 || story.done.includes(chapters[i - 1]!.id) || story.done.includes(c.id);

  const onSave = useCallback(
    (pos: StoryPos, vars: StoryVars, seenScene: string) => {
      if (view.kind !== 'play' || view.replay) return;
      const chapter = view.chapter.id;
      update((p) => ({
        ...p,
        story: {
          ...p.story,
          current: { chapter, scene: pos.scene, pc: pos.pc },
          flags: vars.flags,
          rel: vars.rel,
          seen: seenScene && !p.story.seen.includes(seenScene) ? [...p.story.seen, seenScene] : p.story.seen,
        },
      }));
    },
    [view, update],
  );

  const onFinish = useCallback(() => {
    if (view.kind !== 'play') return;
    const ch = view.chapter;
    if (!view.replay) {
      update((p) => ({
        ...p,
        story: { ...p.story, current: null, done: p.story.done.includes(ch.id) ? p.story.done : [...p.story.done, ch.id] },
      }));
    }
    setView({ kind: 'end', chapter: ch });
  }, [view, update]);

  if (view.kind === 'play') {
    return (
      <StoryPlayer
        key={`${view.chapter.id}-${view.start.scene}-${view.replay}`}
        chapter={view.chapter}
        start={view.start}
        replay={view.replay}
        onExit={() => setView({ kind: 'list' })}
        onSave={onSave}
        onFinish={onFinish}
      />
    );
  }

  if (view.kind === 'end') {
    const idx = chapters.findIndex((c) => c.id === view.chapter.id);
    const next = chapters[idx + 1];
    return (
      <div className="story-end">
        <p className="muted">Fin du chapitre {view.chapter.id}</p>
        <h1>{view.chapter.title}</h1>
        {next ? (
          <>
            <p className="teaser">Prochainement : « {next.title} »</p>
            {next.teaser && <p className="muted">{next.teaser}</p>}
            <button className="btn primary big" onClick={() => setView({ kind: 'play', chapter: next, start: { scene: 0, pc: 0 }, replay: false })}>
              Chapitre suivant
            </button>
          </>
        ) : (
          <p className="teaser">La suite arrive bientôt.</p>
        )}
        <button className="btn ghost" onClick={() => setView({ kind: 'list' })}>
          Retour aux chapitres
        </button>
      </div>
    );
  }

  const cur = story.current;
  const curChapter = cur ? chapters.find((c) => c.id === cur.chapter) : undefined;

  return (
    <div className="screen">
      <Header title="Histoire" />
      <div className="content">
        <div className="story-hero">
          <span className="clap-mini">🎬</span>
          <h2>Silence, on compte !</h2>
          <p className="muted">Un tournage, une troupe, et une seule règle : pas de fausse note à la table.</p>
        </div>

        {chapters.length === 0 && <p className="empty">Les chapitres sont en cours d’écriture. Revenez bientôt !</p>}

        {curChapter && cur && (
          <button className="menu-item primary resume" onClick={() => setView({ kind: 'play', chapter: curChapter, start: { scene: cur.scene, pc: cur.pc }, replay: false })}>
            <b>Reprendre</b>
            <span>
              Chapitre {curChapter.id} · {curChapter.title}
            </span>
          </button>
        )}

        <div className="chapter-list">
          {chapters.map((c, i) => {
            const open = unlocked(c, i);
            const done = story.done.includes(c.id);
            return (
              <button
                key={c.id}
                className={`chapter-card${done ? ' done' : ''}${open ? '' : ' locked'}`}
                disabled={!open}
                onClick={() => setView({ kind: 'play', chapter: c, start: { scene: 0, pc: 0 }, replay: done })}
              >
                <span className="chapter-no">{open ? c.id : '🔒'}</span>
                <span className="chapter-txt">
                  <b>{c.title}</b>
                  <span className="muted small">{c.lesson}</span>
                </span>
                {done && <span className="chapter-done">✓</span>}
              </button>
            );
          })}
        </div>

        {story.seen.length > 0 && (
          <>
            <h3 className="list-title">Journal</h3>
            <p className="muted small">Revoir une scène déjà jouée (les prises sont passées automatiquement).</p>
            <div className="list">
              {chapters.flatMap((c) =>
                c.scenes
                  .map((s, si) => ({ s, si }))
                  .filter(({ s }) => story.seen.includes(s.id))
                  .map(({ s, si }) => (
                    <button key={s.id} className="list-item" onClick={() => setView({ kind: 'play', chapter: c, start: { scene: si, pc: 0 }, replay: true })}>
                      <b>{s.title}</b>
                      <span className="muted small">Chapitre {c.id}</span>
                    </button>
                  )),
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
