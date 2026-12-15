/**
 * Générateurs de nombres aléatoires.
 *
 * Le moteur ne fait jamais appel directement à Math.random : on lui passe une
 * fonction `Rng` (renvoie un nombre dans [0, 1[). En jeu on utilise le hasard
 * cryptographique du navigateur ; dans les tests, un générateur « à graine »
 * pour obtenir exactement les mêmes donnes à chaque exécution.
 */
export type Rng = () => number;

/** Mulberry32 : petit générateur rapide et reproductible (pour tests et simulations). */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hasard « vrai » pour le jeu (crypto.getRandomValues, dispo dans Safari). */
export function cryptoRng(): Rng {
  const buf = new Uint32Array(256);
  let i = buf.length;
  return () => {
    if (i >= buf.length) {
      crypto.getRandomValues(buf);
      i = 0;
    }
    return buf[i++]! / 4294967296;
  };
}

/** Entier uniforme dans [0, n[. */
export function randInt(rng: Rng, n: number): number {
  return Math.floor(rng() * n);
}
