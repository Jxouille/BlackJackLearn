// Génère les icônes PNG de l'app (iOS, Android, PWA) sans aucune dépendance :
// dessin par formules mathématiques + encodeur PNG minimal (zlib de Node).
// Usage : npm run icons   → écrit dans public/
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const OUT = new URL('../public/', import.meta.url);
mkdirSync(OUT, { recursive: true });

// --- Encodeur PNG ---
const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 bits
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // pas de filtre
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- Formes (coordonnées normalisées : le carré fait [-1, 1] × [-1, 1], y vers le bas) ---
const rot = (x, y, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];
function roundRect(x, y, w, h, r) {
  const dx = Math.max(Math.abs(x) - w + r, 0);
  const dy = Math.max(Math.abs(y) - h + r, 0);
  return dx * dx + dy * dy <= r * r;
}
// Cœur classique : (x² + y² − 1)³ − x² y³ ≤ 0 (y vers le haut)
function heart(x, y) {
  const a = x * x + y * y - 1;
  return a * a * a - x * x * y * y * y <= 0;
}
function spade(x, y) {
  // Cœur à l'envers (pointe en haut) + pied évasé
  if (heart(x, y + 0.3)) return true;
  return y > 0.4 && y < 1.35 && Math.abs(x) < 0.08 + (y - 0.4) * 0.45;
}

const GREEN = [11, 61, 46];
const WHITE = [253, 253, 251];
const BLACK = [26, 26, 26];
const RED = [192, 38, 45];
const GOLD = [227, 185, 85];

/** Couleur d'un point de l'icône. `pad` réduit le dessin (zone sûre des icônes « maskable »). */
function colorAt(px, py, pad) {
  const x = px / pad;
  const y = py / pad;
  // Carte avant (penchée à gauche), avec un pique noir
  {
    const [cx, cy] = rot(x + 0.16, y + 0.06, 0.16);
    if (roundRect(cx, cy, 0.42, 0.6, 0.08)) {
      if (spade(cx / 0.22, (cy + 0.02) / 0.22)) return BLACK;
      return roundRect(cx, cy, 0.4, 0.58, 0.07) ? WHITE : [200, 198, 190];
    }
  }
  // Carte arrière (penchée à droite), avec un cœur rouge
  {
    const [cx, cy] = rot(x - 0.18, y + 0.02, -0.28);
    if (roundRect(cx, cy, 0.42, 0.6, 0.08)) {
      if (heart((cx - 0.25) / 0.1, -(cy + 0.42) / 0.1)) return RED;
      return roundRect(cx, cy, 0.4, 0.58, 0.07) ? WHITE : [200, 198, 190];
    }
  }
  // Liseré doré discret
  const r = Math.hypot(px, py);
  if (r > 0.93 && r < 0.95 && pad < 0.8) return GOLD;
  return GREEN;
}

function render(size, pad) {
  const buf = Buffer.alloc(size * size * 4);
  const S = 4; // suréchantillonnage 4×4 pour l'anticrénelage
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0, g = 0, b = 0;
      for (let sj = 0; sj < S; sj++) {
        for (let si = 0; si < S; si++) {
          const x = ((i + (si + 0.5) / S) / size) * 2 - 1;
          const y = ((j + (sj + 0.5) / S) / size) * 2 - 1;
          const c = colorAt(x, y, pad);
          r += c[0]; g += c[1]; b += c[2];
        }
      }
      const k = (j * size + i) * 4;
      buf[k] = r / (S * S);
      buf[k + 1] = g / (S * S);
      buf[k + 2] = b / (S * S);
      buf[k + 3] = 255;
    }
  }
  return png(size, buf);
}

const files = [
  ['apple-touch-icon.png', 180, 0.92],
  ['icon-192.png', 192, 0.92],
  ['icon-512.png', 512, 0.92],
  ['icon-maskable-512.png', 512, 0.72],
];
for (const [name, size, pad] of files) {
  writeFileSync(new URL(name, OUT), render(size, pad));
  console.log('écrit', name);
}
