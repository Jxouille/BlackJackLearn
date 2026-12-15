/** Petite façade « promesse » autour du Web Worker de calcul. */
import type { CardValue, UpCard } from '../engine/cards.ts';
import type { Rules } from '../engine/rules.ts';
import type { Analysis, AnalyzeOptions } from './exactEV.ts';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, { resolve: (a: Analysis) => void; reject: (e: Error) => void }>();
const cache = new Map<string, Promise<Analysis>>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: Analysis; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.result!);
      else p.reject(new Error(e.data.error));
    };
  }
  return worker;
}

export function analyzeAsync(player: CardValue[], up: UpCard, rules: Rules, opts?: AnalyzeOptions): Promise<Analysis> {
  const key = JSON.stringify([player, up, rules, opts]);
  const hit = cache.get(key);
  if (hit) return hit;
  const promise = new Promise<Analysis>((resolve, reject) => {
    const id = nextId++;
    pending.set(id, { resolve, reject });
    getWorker().postMessage({ id, type: 'analyze', player, up, rules, opts });
  });
  cache.set(key, promise);
  return promise;
}
