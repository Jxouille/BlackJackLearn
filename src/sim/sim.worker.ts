/// <reference lib="webworker" />
/**
 * Web Worker : les calculs lourds tournent ici, hors du fil de l'interface,
 * pour que l'app reste fluide pendant qu'on calcule le « Pourquoi ? ».
 */
import { analyze, type AnalyzeOptions } from './exactEV.ts';
import type { CardValue, UpCard } from '../engine/cards.ts';
import type { Rules } from '../engine/rules.ts';

export type SimRequest = {
  id: number;
  type: 'analyze';
  player: CardValue[];
  up: UpCard;
  rules: Rules;
  opts?: AnalyzeOptions;
};

self.onmessage = (e: MessageEvent<SimRequest>) => {
  const req = e.data;
  try {
    const result = analyze(req.player, req.up, req.rules, req.opts);
    self.postMessage({ id: req.id, ok: true, result });
  } catch (err) {
    self.postMessage({ id: req.id, ok: false, error: String(err) });
  }
};
