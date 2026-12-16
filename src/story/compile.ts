/**
 * « Compile » une scène en une liste plate d'instructions avec des sauts.
 *
 * Pourquoi : une scène contient des branches imbriquées (choix, si…, prise
 * réussie/ratée). En les aplatissant, la position du joueur dans la scène se
 * résume à UN nombre (l'index), facile à sauvegarder et à reprendre.
 */
import type { Node } from './types.ts';

/** Instruction d'affichage : un nœud « simple » tel quel. */
export type DisplayNode = Exclude<Node, { t: 'choice' } | { t: 'if' } | { t: 'take' } | { t: 'pick' } | { t: 'exam' } | { t: 'drill' } | { t: 'quiz' }>;

/** Les nœuds « épreuve » : réussite → suite, échec → branche fail puis on recommence. */
export type TrialNode = Extract<Node, { t: 'take' | 'pick' | 'exam' | 'drill' | 'quiz' }>;
export const TRIAL_OPS = ['take', 'pick', 'exam', 'drill', 'quiz'] as const;
export type TrialOp = (typeof TRIAL_OPS)[number];

export type Instr =
  | { op: 'show'; node: DisplayNode }
  | { op: 'jump'; to: number }
  | { op: 'choice'; prompt?: string; options: { text: string; rel?: Record<string, number>; set?: string[]; to: number }[] }
  | { op: 'if'; flag?: string; rel?: { who: string; min: number }; elseTo: number }
  | { op: 'take'; node: Extract<Node, { t: 'take' }>; successTo: number; failTo: number }
  | { op: 'pick'; node: Extract<Node, { t: 'pick' }>; successTo: number; failTo: number }
  | { op: 'exam'; node: Extract<Node, { t: 'exam' }>; successTo: number; failTo: number }
  | { op: 'drill'; node: Extract<Node, { t: 'drill' }>; successTo: number; failTo: number }
  | { op: 'quiz'; node: Extract<Node, { t: 'quiz' }>; successTo: number; failTo: number };

/** Vrai pour une instruction d'épreuve. */
export function isTrial(ins: Instr | undefined): ins is Extract<Instr, { op: TrialOp }> {
  return !!ins && (TRIAL_OPS as readonly string[]).includes(ins.op);
}

export function compileScene(nodes: Node[]): Instr[] {
  const out: Instr[] = [];

  const emit = (list: Node[]) => {
    for (const n of list) {
      switch (n.t) {
        case 'choice': {
          const at = out.length;
          const instr: Extract<Instr, { op: 'choice' }> = {
            op: 'choice',
            prompt: n.prompt,
            options: n.options.map((o) => ({ text: o.text, rel: o.rel, set: o.set, to: -1 })),
          };
          out.push(instr);
          const ends: number[] = [];
          n.options.forEach((o, k) => {
            instr.options[k]!.to = out.length;
            emit(o.then ?? []);
            ends.push(out.length);
            out.push({ op: 'jump', to: -1 });
          });
          for (const e of ends) (out[e] as { to: number }).to = out.length;
          void at;
          break;
        }
        case 'if': {
          const instr: Extract<Instr, { op: 'if' }> = { op: 'if', flag: n.flag, rel: n.rel, elseTo: -1 };
          out.push(instr);
          emit(n.then);
          const j = out.length;
          out.push({ op: 'jump', to: -1 });
          instr.elseTo = out.length;
          emit(n.else ?? []);
          (out[j] as { to: number }).to = out.length;
          break;
        }
        case 'take':
        case 'pick':
        case 'exam':
        case 'drill':
        case 'quiz': {
          // Réussite → branche success puis suite. Échec → branche fail puis on REJOUE l'épreuve.
          const at = out.length;
          const instr = { op: n.t, node: n, successTo: -1, failTo: -1 } as Extract<Instr, { op: TrialOp }>;
          out.push(instr);
          instr.successTo = out.length;
          emit(n.success ?? []);
          const j = out.length;
          out.push({ op: 'jump', to: -1 });
          instr.failTo = out.length;
          emit(n.fail ?? []);
          out.push({ op: 'jump', to: at });
          (out[j] as { to: number }).to = out.length;
          break;
        }
        default:
          out.push({ op: 'show', node: n });
      }
    }
  };

  emit(nodes);
  return out;
}

export interface StoryVars {
  flags: string[];
  rel: Record<string, number>;
}

/**
 * Avance depuis `pc` jusqu'à la prochaine instruction qui attend le joueur
 * (affichage, choix, épreuve), en résolvant les sauts et les conditions.
 * Renvoie l'index trouvé, ou `instrs.length` si la scène est finie.
 */
export function settle(instrs: Instr[], pc: number, vars: StoryVars): number {
  let guard = 0;
  while (pc < instrs.length) {
    if (++guard > 10_000) throw new Error('Boucle infinie dans la scène');
    const ins = instrs[pc]!;
    if (ins.op === 'jump') {
      pc = ins.to;
      continue;
    }
    if (ins.op === 'if') {
      const okFlag = ins.flag === undefined || vars.flags.includes(ins.flag);
      const okRel = ins.rel === undefined || (vars.rel[ins.rel.who] ?? 0) >= ins.rel.min;
      pc = okFlag && okRel ? pc + 1 : ins.elseTo;
      continue;
    }
    return pc;
  }
  return instrs.length;
}

/** Applique un choix : met à jour relations et drapeaux, renvoie la nouvelle position. */
export function applyChoice(instrs: Instr[], pc: number, k: number, vars: StoryVars): { pc: number; vars: StoryVars } {
  const ins = instrs[pc];
  if (!ins || ins.op !== 'choice') throw new Error('Pas de choix ici');
  const o = ins.options[k]!;
  const rel = { ...vars.rel };
  for (const [who, d] of Object.entries(o.rel ?? {})) rel[who] = (rel[who] ?? 0) + d;
  const flags = [...new Set([...vars.flags, ...(o.set ?? [])])];
  const next = { flags, rel };
  return { pc: settle(instrs, o.to, next), vars: next };
}
