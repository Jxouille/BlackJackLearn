/**
 * Générateur des statistiques par true count (src/counting/tcStats.ts).
 * Lancer : GEN=1 npx vitest run src/counting/tcStats.gen.test.ts
 * (plusieurs minutes : des millions de mains par type de table).
 */
import { it } from 'vitest';
import { seededRng } from '../engine/rng.ts';
import { simulateCounting } from '../sim/countSim.ts';
import { rampById } from './betting.ts';
import { TABLE_KINDS } from './tcStats.ts';

const GEN = process.env.GEN === '1';
const N = Number(process.env.HANDS ?? 6_000_000);

it.runIf(GEN)(
  'génère les statistiques par true count',
  () => {
    const out: Record<string, { hands: number; share: number[]; mean: number[]; m2: number[] }> = {};
    for (const t of TABLE_KINDS) {
      // Mise plate : on ne mesure que le jeu à chaque compte (la rampe s'applique ensuite).
      const r = simulateCounting(t.rules, { hands: N, ramp: rampById('plat'), deviations: true, rng: seededRng(4242) });
      out[t.id] = {
        hands: N,
        share: r.share.map((x) => +x.toFixed(6)),
        mean: r.byTC.map((b) => +b.edge.toFixed(6)),
        m2: r.byTC.map((b) => +(b.n ? b.stdErr * b.stdErr * b.n + b.edge * b.edge : 0).toFixed(5)),
      };
    }
    console.log('TCSTATS=' + JSON.stringify(out));
  },
  3_600_000,
);
