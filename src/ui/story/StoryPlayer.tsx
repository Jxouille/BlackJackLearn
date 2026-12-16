/**
 * Lecteur de scènes : joue un chapitre plan par plan, comme un film.
 * Décor, personnages, bulles de dialogue (texte qui s'écrit), caméra,
 * coupures, clap, cartons, prises jouables, choix, mini-jeux.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cardFromValue, type Card, type CardValue, type Suit } from '../../engine/cards.ts';
import { PRESETS, type Rules } from '../../engine/rules.ts';
import { applyChoice, compileScene, isTrial, settle, type DisplayNode, type Instr, type StoryVars } from '../../story/compile.ts';
import { characterById, tableById } from '../../story/data/index.ts';
import type { Camera, Chapter, CutKind, Expression, LocationId, TableDesign, TimeOfDay } from '../../story/types.ts';
import { DecisionRun } from '../components/DecisionRun.tsx';
import { BetDrill, ChatterDrill, DeviationDrill, RunningDrill, TrueDrill } from '../counting/drills.tsx';
import { useKeys } from '../components/common.tsx';
import { Burst } from '../components/fx.tsx';
import { TableView } from '../components/TableView.tsx';
import { useApp } from '../state.tsx';
import { Backdrop } from './Backdrop.tsx';
import { Portrait } from './Portrait.tsx';

/** Ce qui est à l'écran (reconstruit en rejouant les plans « décor »). */
interface Stage {
  loc: LocationId;
  time: TimeOfDay;
  left: string | null;
  right: string | null;
  moods: Record<string, Expression>;
  cam: Camera;
  camOn: string | null;
  cinema: boolean;
  place: { text: string; key: number } | null;
}

const EMPTY_STAGE: Stage = {
  loc: 'noir',
  time: 'nuit',
  left: null,
  right: null,
  moods: {},
  cam: 'large',
  camOn: null,
  cinema: false,
  place: null,
};

/** Applique un plan « non bloquant » à la scène. */
function applyToStage(s: Stage, n: DisplayNode, key: number): Stage {
  switch (n.t) {
    case 'bg':
      return { ...s, loc: n.loc, time: n.time ?? s.time, cam: 'large', camOn: null };
    case 'cast':
      return { ...s, left: n.left === undefined ? s.left : n.left, right: n.right === undefined ? s.right : n.right };
    case 'mood':
      return { ...s, moods: { ...s.moods, [n.who]: n.mood } };
    case 'say': {
      const moods = n.mood ? { ...s.moods, [n.who]: n.mood } : s.moods;
      return { ...s, moods, cam: n.cam ?? (s.cam === 'tremble' || s.cam === 'zoom' ? 'large' : s.cam), camOn: n.cam ? n.who : s.camOn };
    }
    case 'cam':
      return { ...s, cam: n.move, camOn: n.on ?? s.camOn };
    case 'cinema':
      return { ...s, cinema: n.on };
    case 'place':
      return { ...s, place: { text: n.text, key } };
    default:
      return s;
  }
}

/** Plans qui attendent le joueur (on s'y arrête). */
const BLOCKING = new Set(['title', 'say', 'hand']);
/** Plans animés : on attend la fin de l'animation puis on continue tout seul. */
const TIMED: Partial<Record<DisplayNode['t'], number>> = { cut: 750, clap: 1500, wait: 0, bg: 0 };

/** « A♠ », « 10♥ », « ? » → carte. */
function parseCard(spec: string): Card | null {
  if (spec === '?') return null;
  const suitChar = spec.slice(-1);
  const suit: Suit = suitChar === '♥' ? 'H' : suitChar === '♦' ? 'D' : suitChar === '♣' ? 'C' : 'S';
  const r = spec.slice(0, -1).toUpperCase();
  if (r === 'A') return { rank: 'A', suit };
  if (['J', 'V'].includes(r)) return { rank: 'J', suit };
  if (r === 'Q' || r === 'D') return { rank: 'Q', suit };
  if (r === 'K' || r === 'R') return { rank: 'K', suit };
  return cardFromValue(Number(r) as CardValue, suit);
}

export interface StoryPos {
  scene: number;
  pc: number;
}

export function StoryPlayer({
  chapter,
  start,
  replay = false,
  onExit,
  onSave,
  onFinish,
}: {
  chapter: Chapter;
  start: StoryPos;
  /** Relecture depuis le journal : les épreuves sont passées automatiquement. */
  replay?: boolean;
  onExit: () => void;
  onSave: (pos: StoryPos, vars: StoryVars, seenScene: string) => void;
  onFinish: () => void;
}) {
  const { progress, rules, update } = useApp();
  const [sceneIdx, setSceneIdx] = useState(start.scene);
  const scene = chapter.scenes[sceneIdx];
  const instrs = useMemo<Instr[]>(() => (scene ? compileScene(scene.nodes) : []), [scene]);
  const [vars, setVars] = useState<StoryVars>({ flags: progress.story.flags, rel: progress.story.rel });
  const [pc, setPc] = useState(() => settle(instrs, start.pc, vars));
  const [stage, setStage] = useState<Stage>(() => rebuildStage(instrs, start.pc));
  const [overlay, setOverlay] = useState<{ kind: 'cut'; cut: CutKind; key: number } | { kind: 'clap'; label: string; key: number } | null>(null);
  const [result, setResult] = useState<{ ok: boolean; text: string; key: number } | null>(null);
  const keyRef = useRef(0);

  // Pendant l'histoire, la page derrière ne doit pas défiler.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Applique les plans non bloquants jusqu'au prochain plan qui attend le joueur.
  useEffect(() => {
    if (!scene) return;
    const ins = instrs[pc];
    if (!ins) {
      // Fin de scène → scène suivante, ou fin du chapitre.
      onSave({ scene: sceneIdx + 1, pc: 0 }, vars, scene.id);
      if (sceneIdx + 1 < chapter.scenes.length) {
        setSceneIdx(sceneIdx + 1);
        setPc(0);
        setStage((s) => ({ ...s, place: null }));
      } else onFinish();
      return;
    }
    if (ins.op === 'jump' || ins.op === 'if') {
      setPc(settle(instrs, pc, vars));
      return;
    }
    if (ins.op !== 'show') return;
    const n = ins.node;
    if (BLOCKING.has(n.t)) {
      setStage((s) => applyToStage(s, n, ++keyRef.current));
      return;
    }
    const next = () => {
      setOverlay(null);
      setPc((p) => settle(instrs, p + 1, vars));
    };
    if (n.t === 'cut') {
      setOverlay({ kind: 'cut', cut: n.kind, key: ++keyRef.current });
      const t = window.setTimeout(next, TIMED.cut);
      return () => window.clearTimeout(t);
    }
    if (n.t === 'clap') {
      const take = n.take ?? 1;
      setOverlay({ kind: 'clap', label: `SCÈNE ${n.scene} — PRISE ${take}`, key: ++keyRef.current });
      const t = window.setTimeout(next, TIMED.clap);
      return () => window.clearTimeout(t);
    }
    if (n.t === 'wait') {
      const t = window.setTimeout(next, n.ms);
      return () => window.clearTimeout(t);
    }
    if (n.t === 'set') {
      setVars((v) => ({ ...v, flags: [...new Set([...v.flags, n.flag])] }));
      next();
      return;
    }
    setStage((s) => applyToStage(s, n, ++keyRef.current));
    next();
  }, [pc, instrs, scene, sceneIdx, chapter.scenes.length, vars, onSave, onFinish]);

  // Sauvegarde régulière de la position (pour reprendre plus tard).
  useEffect(() => {
    if (!scene || replay) return;
    onSave({ scene: sceneIdx, pc }, vars, '');
  }, [pc]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = useCallback(() => {
    setPc((p) => settle(instrs, p + 1, vars));
  }, [instrs, vars]);

  const ins = instrs[pc];
  const node = ins?.op === 'show' ? ins.node : null;

  // Clé de l'épreuve (pour compter les prises : « PRISE 3 »).
  const trialKey = `${chapter.id}:${scene?.id}:${pc}`;
  const finishTrial = (ok: boolean, text: string) => {
    if (!isTrial(ins)) return;
    if (!ok) update((p) => ({ ...p, story: { ...p.story, takes: { ...p.story.takes, [trialKey]: (p.story.takes[trialKey] ?? 1) + 1 } } }));
    setResult({ ok, text, key: ++keyRef.current });
    const to = ok ? ins.successTo : ins.failTo;
    window.setTimeout(() => {
      setResult(null);
      setPc(settle(instrs, to, vars));
    }, 1500);
  };

  // En relecture, les épreuves sont considérées réussies.
  useEffect(() => {
    if (replay && isTrial(ins)) setPc(settle(instrs, ins.successTo, vars));
  }, [replay, ins, instrs, vars]);

  const keys = useMemo(() => ({ enter: () => node && advance(), ' ': () => node && advance() }), [node, advance]);
  useKeys(keys, !!node);

  if (!scene) return null;

  const speaker = node?.t === 'say' ? node.who : null;
  const camClass = `cam-${stage.cam}${stage.camOn ? ` cam-on-${stage.camOn === stage.left ? 'left' : stage.camOn === stage.right ? 'right' : 'none'}` : ''}`;
  const takeNo = progress.story.takes[trialKey] ?? 1;

  return (
    <div className={`story ${stage.cinema ? 'cinema' : ''}`}>
      {/* Plateau : décor + personnages, soumis à la caméra */}
      <div className={`stage ${camClass}`} key={stage.cam === 'tremble' ? `t${keyRef.current}` : 'stage'} onClick={() => node && advance()}>
        <div className="stage-bg" key={`${stage.loc}-${stage.time}`}>
          <Backdrop loc={stage.loc} time={stage.time} />
        </div>
        {(['left', 'right'] as const).map((side) => {
          const id = stage[side];
          const ch = id ? characterById(id) : undefined;
          if (!ch) return null;
          return (
            <div key={`${side}-${id}`} className={`actor ${side}${speaker === id ? ' speaking' : speaker ? ' dim' : ''}`}>
              <Portrait id={`${side}-${id}`} spec={ch.portrait} mood={stage.moods[id!] ?? 'neutre'} talking={speaker === id} />
            </div>
          );
        })}
      </div>

      {/* Barres cinéma */}
      <div className="letterbox top" />
      <div className="letterbox bottom" />

      {stage.place && (
        <div className="place-tag" key={`place-${stage.place.key}`}>
          {stage.place.text}
        </div>
      )}

      {/* Boutons */}
      <button className="story-exit icon-btn" onClick={onExit} aria-label="Quitter l’histoire">
        ✕
      </button>

      {/* Réplique */}
      {node?.t === 'say' && <DialogueBox key={`dlg-${pc}`} who={node.who} text={node.text} onDone={advance} />}

      {/* Carton plein écran */}
      {node?.t === 'title' && (
        <div className="title-card" onClick={advance} key={`title-${pc}`}>
          <h1>{node.text}</h1>
          {node.sub && <p>{node.sub}</p>}
          <span className="tap-hint">Touchez pour continuer</span>
        </div>
      )}

      {/* Main scénarisée en gros plan */}
      {node?.t === 'hand' && (
        <HandShot key={`hand-${pc}`} node={node} rules={rules} onDone={advance} />
      )}

      {/* Choix */}
      {ins?.op === 'choice' && (
        <div className="choice-box">
          {ins.prompt && <p className="choice-prompt">{ins.prompt}</p>}
          {ins.options.map((o, k) => (
            <button
              key={k}
              className="choice-btn"
              style={{ animationDelay: `${k * 70}ms` }}
              onClick={() => {
                const r = applyChoice(instrs, pc, k, vars);
                setVars(r.vars);
                setPc(r.pc);
              }}
            >
              {o.text}
            </button>
          ))}
        </div>
      )}

      {/* Prise jouable / épreuve */}
      {!replay && ins && (ins.op === 'take' || ins.op === 'exam' || ins.op === 'drill') && !result && (
        <TrialView
          key={`${trialKey}-${takeNo}`}
          trial={ins}
          takeNo={takeNo}
          rules={rules}
          onDone={(ok) => finishTrial(ok, ok ? 'C’est dans la boîte !' : 'COUPEZ !')}
        />
      )}
      {!replay && ins?.op === 'quiz' && !result && (
        <QuizView key={`${trialKey}-${takeNo}`} node={ins.node} onDone={(ok) => finishTrial(ok, ok ? 'Oui.' : 'Non…')} />
      )}
      {!replay && ins?.op === 'pick' && !result && (
        <PickView key={`${trialKey}-${takeNo}`} node={ins.node} rules={rules} onDone={(ok) => finishTrial(ok, ok ? 'Bon choix !' : 'Mauvaise table…')} />
      )}

      {result && (
        <div className={`take-result ${result.ok ? 'ok' : 'ko'}`} key={`res-${result.key}`}>
          {result.ok && <Burst trigger={result.key} big />}
          <span>{result.text}</span>
        </div>
      )}

      {/* Coupures et clap */}
      {overlay?.kind === 'cut' && <div className={`cut cut-${overlay.cut}`} key={`cut-${overlay.key}`} />}
      {overlay?.kind === 'clap' && <Clap key={`clap-${overlay.key}`} label={overlay.label} />}
    </div>
  );
}

/** Reconstitue la scène (décor, personnages…) en rejouant les plans jusqu'à `pc`. */
function rebuildStage(instrs: Instr[], pc: number): Stage {
  let s = EMPTY_STAGE;
  for (let i = 0; i < Math.min(pc, instrs.length); i++) {
    const ins = instrs[i]!;
    if (ins.op === 'show' && ins.node.t !== 'say' && ins.node.t !== 'place') s = applyToStage(s, ins.node, i);
  }
  return s;
}

/** Bulle de dialogue : le texte s'écrit lettre par lettre ; toucher = tout afficher, puis continuer. */
function DialogueBox({ who, text, onDone }: { who: string; text: string; onDone: () => void }) {
  const [n, setN] = useState(0);
  const done = n >= text.length;
  useEffect(() => {
    if (done) return;
    const t = window.setTimeout(() => setN((x) => Math.min(text.length, x + 2)), 22);
    return () => window.clearTimeout(t);
  }, [n, done, text.length]);
  const ch = characterById(who);
  const name = who === 'narr' ? null : (ch?.name ?? (who === 'moi' ? 'Toi' : who));
  return (
    <div
      className={`dialogue ${who === 'narr' ? 'narr' : who === 'moi' ? 'me' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        if (done) onDone();
        else setN(text.length);
      }}
    >
      {name && (
        <span className="speaker" style={ch ? { background: ch.color } : undefined}>
          {name}
        </span>
      )}
      <p>
        {text.slice(0, n)}
        <span className="ghost">{text.slice(n)}</span>
      </p>
      {done && <span className="next-arrow">▼</span>}
    </div>
  );
}

function Clap({ label }: { label: string }) {
  return (
    <div className="clap-overlay">
      <div className="clapboard">
        <div className="clap-stick" />
        <div className="clap-body">
          <div className="clap-title">SILENCE, ON COMPTE !</div>
          <div className="clap-label">{label}</div>
        </div>
      </div>
    </div>
  );
}

/**
 * Règles d'une table de l'histoire. L'histoire se passe en France : on part
 * toujours des règles françaises (quel que soit le réglage de la table libre),
 * puis on applique les particularités de la table (6:5, mélangeur…).
 */
function tableRules(_base: Rules, t?: TableDesign): Rules {
  return { ...PRESETS.fr.rules, ...t?.rules };
}

function HandShot({ node, rules, onDone }: { node: Extract<DisplayNode, { t: 'hand' }>; rules: Rules; onDone: () => void }) {
  const t = tableById(node.table);
  const dealer = node.dealer.map(parseCard);
  const hidden = dealer.filter((c) => c === null).length;
  const dealerCards = dealer.map((c) => c ?? { rank: '2', suit: 'S' } as Card);
  const who = node.croupier === undefined ? t?.dealer : node.croupier;
  const dealerName = who === null ? 'Banque' : who === 'moi' ? 'Toi' : who ? characterById(who)?.name : undefined;
  return (
    <div className="hand-shot" onClick={onDone}>
      <TableView
        rules={tableRules(rules, t)}
        design={t}
        dealerLabel={dealerName}
        dealer={dealerCards}
        dealerHidden={hidden}
        showSlot={!rules.holeCard && dealerCards.length === 1}
        hands={[{ cards: node.player.map(parseCard).filter((c): c is Card => c !== null) }]}
      />
      {node.caption && <p className="hand-caption">{node.caption}</p>}
      <span className="tap-hint">Touchez pour continuer</span>
    </div>
  );
}

type TrialIns = Extract<Instr, { op: 'take' | 'exam' | 'drill' }>;

function TrialView({ trial, takeNo, rules, onDone }: { trial: TrialIns; takeNo: number; rules: Rules; onDone: (ok: boolean) => void }) {
  const node = trial.node;
  const t = tableById(node.table);
  const withClap = node.t === 'exam' || node.clap !== false;
  const [clapped, setClapped] = useState(!withClap);
  useEffect(() => {
    if (clapped) return;
    const id = window.setTimeout(() => setClapped(true), 1400);
    return () => window.clearTimeout(id);
  }, [clapped]);
  const sceneNo = node.t === 'exam' ? undefined : node.scene;
  const label =
    node.t === 'exam' ? `ESSAIS CAMÉRA — PRISE ${takeNo}` : sceneNo !== undefined ? `SCÈNE ${sceneNo} — PRISE ${takeNo}` : `RÉPÉTITION — PRISE ${takeNo}`;
  if (!clapped) return <Clap label={label} />;
  const tRules = tableRules(rules, t);
  const done = (_s: number, ok: boolean) => onDone(ok);
  let body: ReactNode;
  if (node.t === 'drill') {
    const common = { count: node.count, goal: node.goal, onDone: done, design: t };
    switch (node.kind) {
      case 'count':
        body = <RunningDrill {...common} cards={node.cards ?? 10} ms={node.ms ?? 900} perStep={node.pairs ? 2 : 1} />;
        break;
      case 'truecount':
        body = <TrueDrill {...common} guides={node.guides} />;
        break;
      case 'bet':
        body = <BetDrill {...common} fromRc={node.fromRc} showRamp={!node.fromRc} />;
        break;
      case 'deviation':
        body = <DeviationDrill {...common} rules={tRules} only={node.only} />;
        break;
      case 'chatter': {
        const lines = (node.lines ?? []).map((l) => {
          const ch = characterById(l.who);
          return { name: ch?.name ?? (l.who === 'moi' ? 'Toi' : l.who), color: ch?.color ?? '#fff', text: l.text, replies: l.replies };
        });
        const asker = characterById(node.asker ?? 'josiane')?.name ?? 'Josiane';
        body = <ChatterDrill {...common} lines={lines} cards={node.cards ?? 12} ms={node.ms ?? 1000} asker={asker} />;
        break;
      }
    }
  } else {
    body = (
      <DecisionRun
        rules={tRules}
        design={t}
        dealerName={t?.dealer ? characterById(t.dealer)?.name : undefined}
        families={node.t === 'take' ? node.families : undefined}
        count={node.count}
        goal={node.goal}
        mode={node.t}
        seconds={node.t === 'exam' ? node.seconds : undefined}
        onDone={done}
      />
    );
  }
  return (
    <div className="trial">
      <div className="trial-head">
        <span className="rec">● REC</span>
        <span>{t?.casino ?? 'Table'}</span>
        <span>{withClap ? `PRISE ${takeNo}` : 'SANS COUPE'}</span>
      </div>
      {body}
    </div>
  );
}

/** Question à choix : une mauvaise réponse montre pourquoi, puis l'épreuve recommence (branche fail). */
function QuizView({ node, onDone }: { node: Extract<Instr, { op: 'quiz' }>['node']; onDone: (ok: boolean) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const pick = chosen !== null ? node.options[chosen] : null;
  return (
    <div className="quiz">
      <p className="quiz-prompt">{node.prompt}</p>
      {node.options.map((o, i) => (
        <button
          key={i}
          className={`choice-btn${chosen === i ? (o.good ? ' good' : ' bad') : ''}`}
          data-good={import.meta.env.DEV ? String(o.good) : undefined}
          disabled={chosen !== null}
          style={{ animationDelay: `${i * 70}ms` }}
          onClick={() => setChosen(i)}
        >
          {o.text}
        </button>
      ))}
      {pick && (
        <div className={`pick-why ${pick.good ? 'good' : 'bad'}`}>
          <p>{pick.why}</p>
          <button className="btn primary" onClick={() => onDone(pick.good)}>
            Continuer
          </button>
        </div>
      )}
    </div>
  );
}

function PickView({ node, rules, onDone }: { node: Extract<Instr, { op: 'pick' }>['node']; rules: Rules; onDone: (ok: boolean) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const pick = chosen !== null ? node.tables[chosen] : null;
  return (
    <div className="pick">
      <p className="pick-prompt">{node.prompt}</p>
      <div className="pick-list">
        {node.tables.map((o, i) => {
          const t = tableById(o.table);
          return (
            <button
              key={i}
              className={`pick-item${chosen === i ? (o.good ? ' good' : ' bad') : ''}`}
              data-good={import.meta.env.DEV ? String(o.good) : undefined}
              disabled={chosen !== null}
              onClick={() => setChosen(i)}
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="pick-felt">
                <TableView rules={tableRules(rules, t)} design={t} dealer={[]} hands={[]} />
              </div>
              <span>{o.desc}</span>
            </button>
          );
        })}
      </div>
      {pick && (
        <div className={`pick-why ${pick.good ? 'good' : 'bad'}`}>
          <p>{pick.why}</p>
          <button className="btn primary" onClick={() => onDone(pick.good)}>
            Continuer
          </button>
        </div>
      )}
    </div>
  );
}
