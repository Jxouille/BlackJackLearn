/**
 * Petits effets visuels (« micro-feeling ») : gerbe de symboles quand on a
 * juste, nombres qui défilent, etc. Tout est désactivé si l'utilisateur a
 * demandé « réduire les animations » dans son système.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Suit } from '../../engine/cards.ts';
import { SuitShape } from './PlayingCard.tsx';

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];

/**
 * Gerbe de petits symboles qui jaillissent puis retombent.
 * Change `trigger` (un nombre) pour relancer l'effet.
 */
export function Burst({ trigger, count = 14, big = false }: { trigger: number; count?: number; big?: boolean }) {
  const [parts, setParts] = useState<{ id: number; dx: number; dy: number; rot: number; suit: Suit; size: number; delay: number }[]>([]);
  useEffect(() => {
    if (trigger === 0 || reduced()) return;
    const n = big ? count * 2 : count;
    const list = Array.from({ length: n }, (_, i) => {
      const angle = (Math.PI * 2 * i) / n + Math.random() * 0.5;
      const dist = (big ? 110 : 70) + Math.random() * (big ? 90 : 50);
      return {
        id: trigger * 1000 + i,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist - 30,
        rot: (Math.random() - 0.5) * 540,
        suit: SUITS[i % 4]!,
        size: 10 + Math.random() * (big ? 14 : 8),
        delay: Math.random() * 60,
      };
    });
    setParts(list);
    const t = window.setTimeout(() => setParts([]), 1100);
    return () => window.clearTimeout(t);
  }, [trigger, count, big]);

  if (parts.length === 0) return null;
  return (
    <div className="burst" aria-hidden="true">
      {parts.map((p) => (
        <svg
          key={p.id}
          className={`burst-part ${p.suit === 'H' || p.suit === 'D' ? 'red' : 'gold'}`}
          width={p.size}
          height={p.size}
          viewBox="0 0 20 20"
          style={
            {
              '--dx': `${p.dx}px`,
              '--dy': `${p.dy}px`,
              '--rot': `${p.rot}deg`,
              animationDelay: `${p.delay}ms`,
            } as CSSProperties
          }
        >
          <SuitShape suit={p.suit} x={0} y={0} size={20} />
        </svg>
      ))}
    </div>
  );
}

/** Nombre qui défile en douceur vers sa nouvelle valeur. */
export function useCountUp(value: number, ms = 600): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduced() || from.current === value) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3); // ralentit à la fin
      setShown(Math.round(a + (value - a) * e));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, ms]);
  return shown;
}

/** Affiche un nombre qui défile et « saute » légèrement quand il change. */
export function CountUp({ value, format = (n) => String(n), className = '' }: { value: number; format?: (n: number) => string; className?: string }) {
  const shown = useCountUp(value);
  return (
    <span key={value} className={`countup ${className}`}>
      {format(shown)}
    </span>
  );
}

/** Petite bannière qui apparaît puis disparaît (ex. « Série de 5 ! »). */
export function Flash({ text, trigger }: { text: string; trigger: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (trigger === 0) return;
    setShow(true);
    const t = window.setTimeout(() => setShow(false), 1400);
    return () => window.clearTimeout(t);
  }, [trigger]);
  if (!show) return null;
  return (
    <div className="flash" role="status" key={trigger}>
      {text}
    </div>
  );
}
