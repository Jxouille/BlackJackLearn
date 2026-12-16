/**
 * Décors illustrés en SVG, légèrement animés (lumières, pluie, vagues…).
 * Format portrait (téléphone) ; s'étire en « slice » pour remplir l'écran.
 */
import type { LocationId, TimeOfDay } from '../../story/types.ts';

export function Backdrop({ loc, time = 'nuit' }: { loc: LocationId; time?: TimeOfDay }) {
  const night = time === 'nuit';
  return (
    <svg className={`backdrop loc-${loc}`} viewBox="0 0 400 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="bd-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff4c8" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#fff4c8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bd-vignette" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#000" stopOpacity="0.35" />
          <stop offset="40%" stopColor="#000" stopOpacity="0" />
          <stop offset="75%" stopColor="#000" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.7" />
        </linearGradient>
        <linearGradient id="bd-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff8dc" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#fff8dc" stopOpacity="0" />
        </linearGradient>
      </defs>
      <Scene loc={loc} night={night} />
      <rect width="400" height="700" fill="url(#bd-vignette)" />
    </svg>
  );
}

function Scene({ loc, night }: { loc: LocationId; night: boolean }) {
  switch (loc) {
    case 'noir':
      return <rect width="400" height="700" fill="#000" />;
    case 'casino':
      return <Casino night={night} />;
    case 'table':
      return <TableTop />;
    case 'bar':
      return <Bar />;
    case 'plateau':
      return <Plateau />;
    case 'loge':
      return <Loge />;
    case 'hotel':
      return <Hotel night={night} />;
    case 'terrasse':
      return <Terrasse night={night} />;
    case 'parking':
      return <Parking />;
    case 'projection':
      return <Projection />;
    case 'bureau':
      return <Bureau night={night} />;
    case 'salon':
      return <Salon />;
    case 'surveillance':
      return <Surveillance />;
    case 'salle-nuit':
      return <SalleNuit />;
  }
}

function Chandelier({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <line x1="0" y1="-80" x2="0" y2="0" stroke="#5a4320" strokeWidth="2" />
      <circle r="60" fill="url(#bd-glow)" className="flicker" />
      <path d="M-34 0 Q0 26 34 0 Q0 12 -34 0 Z" fill="#c9a24a" />
      {[-28, -14, 0, 14, 28].map((dx) => (
        <g key={dx}>
          <line x1={dx} y1="4" x2={dx * 0.9} y2="22" stroke="#e8d8a0" strokeWidth="1.5" />
          <circle cx={dx * 0.9} cy="24" r="3" fill="#fff2c2" />
        </g>
      ))}
    </g>
  );
}

function Casino({ night }: { night: boolean }) {
  return (
    <g>
      <rect width="400" height="700" fill="#3a0f14" />
      {/* Boiseries et tentures */}
      {[0, 100, 200, 300].map((x) => (
        <g key={x}>
          <rect x={x + 8} y="120" width="84" height="300" fill="#4a141b" />
          <rect x={x + 16} y="130" width="68" height="280" fill="none" stroke="#7a2a30" strokeWidth="2" />
        </g>
      ))}
      {/* Fenêtres hautes */}
      {[60, 300].map((x) => (
        <g key={x}>
          <rect x={x - 26} y="150" width="52" height="110" rx="26" fill={night ? '#0c1830' : '#8fb4d6'} />
          <path d={`M${x} 150 V260 M${x - 26} 205 H${x + 26}`} stroke="#2a0a0e" strokeWidth="3" />
        </g>
      ))}
      <Chandelier x={110} y={90} />
      <Chandelier x={290} y={110} s={0.8} />
      {/* Machines à sous au fond, lumières qui clignotent */}
      {[30, 95, 160, 225, 290, 355].map((x, i) => (
        <g key={x}>
          <rect x={x - 26} y="330" width="52" height="96" rx="8" fill="#1d1d2b" />
          <rect x={x - 20} y="340" width="40" height="26" rx="3" fill="#0a0a10" />
          <rect x={x - 20} y="340" width="40" height="26" rx="3" fill={['#ff5a7a', '#5ad1ff', '#ffd75a'][i % 3]} opacity="0.55" className={`blink b${i % 3}`} />
          <circle cx={x} cy="392" r="5" fill="#e3b955" className={`blink b${(i + 1) % 3}`} />
        </g>
      ))}
      {/* Moquette */}
      <rect y="426" width="400" height="274" fill="#5a1720" />
      {Array.from({ length: 8 }, (_, r) =>
        Array.from({ length: 6 }, (_, c) => (
          <path
            key={`${r}-${c}`}
            d={`M${c * 72 + (r % 2) * 36} ${440 + r * 34} l12 10 l-12 10 l-12 -10 Z`}
            fill="none"
            stroke="#8a2b34"
            strokeWidth="2"
          />
        )),
      )}
    </g>
  );
}

function TableTop() {
  return (
    <g>
      <rect width="400" height="700" fill="#0b2a20" />
      <ellipse cx="200" cy="-60" rx="420" ry="560" fill="#7a4a24" />
      <ellipse cx="200" cy="-60" rx="400" ry="540" fill="#126a49" />
      <ellipse cx="200" cy="-60" rx="320" ry="460" fill="none" stroke="#e3b955" strokeOpacity="0.4" strokeWidth="2" />
      {/* Jetons */}
      {[
        [70, 380, '#8b2f2a'],
        [330, 360, '#2a5c8f'],
        [300, 420, '#1f1f1f'],
      ].map(([x, y, c], i) => (
        <g key={i}>
          {[0, 1, 2, 3].map((k) => (
            <ellipse key={k} cx={x as number} cy={(y as number) - k * 6} rx="22" ry="9" fill={c as string} stroke="#f3efe4" strokeDasharray="5 5" strokeWidth="2" />
          ))}
        </g>
      ))}
      <circle cx="200" cy="120" r="140" fill="url(#bd-glow)" opacity="0.25" className="flicker" />
    </g>
  );
}

function Bar() {
  return (
    <g>
      <rect width="400" height="700" fill="#1a1012" />
      {/* Étagères rétro-éclairées */}
      <rect x="20" y="120" width="360" height="240" fill="#2b1a12" />
      <rect x="20" y="120" width="360" height="240" fill="#e3a24a" opacity="0.18" />
      {[180, 260, 340].map((y) => (
        <g key={y}>
          <rect x="20" y={y} width="360" height="6" fill="#4a2d1c" />
          {Array.from({ length: 11 }, (_, i) => (
            <rect key={i} x={34 + i * 31} y={y - 44 + (i % 3) * 6} width="14" height={44 - (i % 3) * 6} rx="4" fill={['#3f7a4a', '#8a3a2a', '#c9a24a', '#2a4a7a'][i % 4]} opacity="0.85" />
          ))}
        </g>
      ))}
      {/* Enseigne néon */}
      <text x="200" y="90" textAnchor="middle" fontSize="54" fontFamily="Georgia, serif" fontStyle="italic" fill="none" stroke="#ff6fa0" strokeWidth="3" className="neon">
        Le Bar
      </text>
      {/* Comptoir */}
      <rect y="430" width="400" height="40" fill="#5a3420" />
      <rect y="470" width="400" height="230" fill="#2a1810" />
      <rect y="430" width="400" height="6" fill="#c9a24a" opacity="0.6" />
      {/* Verre */}
      <path d="M300 430 l-10 -40 h30 l-10 40 Z" fill="#f3efe4" opacity="0.35" />
      <rect x="290" y="402" width="30" height="10" fill="#e3a24a" opacity="0.6" />
    </g>
  );
}

function Plateau() {
  return (
    <g>
      <rect width="400" height="700" fill="#0d0d12" />
      {/* Faisceaux de projecteurs qui balaient */}
      <g className="sway">
        <path d="M40 0 L-60 700 L200 700 Z" fill="url(#bd-beam)" />
      </g>
      <g className="sway rev">
        <path d="M360 0 L200 700 L460 700 Z" fill="url(#bd-beam)" />
      </g>
      {/* Projecteurs */}
      {[40, 360].map((x) => (
        <g key={x}>
          <rect x={x - 22} y="10" width="44" height="34" rx="6" fill="#2a2a30" />
          <circle cx={x} cy="44" r="14" fill="#fff8dc" className="flicker" />
        </g>
      ))}
      {/* Perche micro */}
      <path d="M400 90 L230 150" stroke="#555" strokeWidth="5" />
      <rect x="206" y="140" width="30" height="16" rx="8" fill="#444" transform="rotate(-20 221 148)" />
      {/* Caméra sur trépied */}
      <g transform="translate(70 380)">
        <rect x="-30" y="-30" width="70" height="44" rx="6" fill="#1b1b20" />
        <circle cx="-34" cy="-8" r="16" fill="#111" stroke="#444" strokeWidth="3" />
        <circle cx="0" cy="-46" r="16" fill="#1b1b20" />
        <circle cx="34" cy="-46" r="16" fill="#1b1b20" />
        <circle cx="-34" cy="-8" r="5" fill="#ff3b3b" className="blink b0" />
        <path d="M5 14 L-30 170 M5 14 L40 170 M5 14 L5 170" stroke="#2a2a30" strokeWidth="5" />
      </g>
      {/* Sol avec marques */}
      <rect y="560" width="400" height="140" fill="#16161c" />
      <path d="M190 600 h20 M200 590 v20" stroke="#e3b955" strokeWidth="3" />
      <path d="M100 640 h20 M110 630 v20" stroke="#5ad1ff" strokeWidth="3" />
    </g>
  );
}

function Loge() {
  return (
    <g>
      <rect width="400" height="700" fill="#2a2230" />
      {/* Miroir à ampoules */}
      <rect x="70" y="110" width="260" height="300" rx="10" fill="#3d3446" />
      <rect x="92" y="132" width="216" height="256" rx="6" fill="#55607a" opacity="0.6" />
      <path d="M110 150 L200 300" stroke="#fff" strokeOpacity="0.12" strokeWidth="18" />
      {Array.from({ length: 7 }, (_, i) => (
        <g key={i}>
          <circle cx={92 + i * 36} cy="118" r="9" fill="#fff2c2" className={`flicker d${i % 3}`} />
          <circle cx={92 + i * 36} cy="402" r="9" fill="#fff2c2" className={`flicker d${(i + 1) % 3}`} />
        </g>
      ))}
      {/* Table de maquillage */}
      <rect y="440" width="400" height="24" fill="#6a5040" />
      <rect y="464" width="400" height="236" fill="#3a2c24" />
      <rect x="120" y="412" width="14" height="28" rx="3" fill="#c94a5a" />
      <rect x="150" y="418" width="30" height="22" rx="5" fill="#f3efe4" />
      <circle cx="260" cy="430" r="12" fill="#e3b955" opacity="0.8" />
    </g>
  );
}

function Hotel({ night }: { night: boolean }) {
  return (
    <g>
      <rect width="400" height="700" fill="#5a5148" />
      {Array.from({ length: 14 }, (_, i) => (
        <rect key={i} x={i * 30} y="0" width="12" height="460" fill="#625849" />
      ))}
      {/* Fenêtre */}
      <rect x="220" y="110" width="140" height="190" fill={night ? '#0a1424' : '#a8c6e0'} />
      {night && [[250, 150], [300, 140], [330, 200], [270, 230]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.6" fill="#fff" className={`blink b${i % 3}`} />)}
      <path d="M290 110 V300 M220 205 H360" stroke="#d8d0c0" strokeWidth="6" />
      <path d="M210 100 Q230 200 214 310 L200 310 L200 100 Z M370 100 Q350 200 366 310 L380 310 L380 100 Z" fill="#7a3a3a" />
      {/* Lampe de chevet */}
      <circle cx="80" cy="330" r="90" fill="url(#bd-glow)" opacity={night ? 0.6 : 0.2} className="flicker" />
      <path d="M58 300 h44 l-10 -40 h-24 Z" fill="#e8d8a0" />
      <rect x="76" y="300" width="8" height="60" fill="#3a2c24" />
      {/* Lit */}
      <rect y="460" width="400" height="240" fill="#3a2c24" />
      <rect x="40" y="420" width="360" height="120" rx="14" fill="#d8d0c0" />
      <rect x="40" y="480" width="360" height="80" rx="10" fill="#8a4a3a" />
    </g>
  );
}

function Terrasse({ night }: { night: boolean }) {
  return (
    <g>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={night ? '#06101f' : '#7fb2d8'} />
          <stop offset="100%" stopColor={night ? '#2a2a4a' : '#f3d6a8'} />
        </linearGradient>
      </defs>
      <rect width="400" height="360" fill="url(#sky)" />
      {night ? <circle cx="300" cy="110" r="26" fill="#f3efe4" opacity="0.9" /> : <circle cx="300" cy="300" r="40" fill="#ffd27a" opacity="0.9" />}
      {/* Mer avec vagues animées */}
      <rect y="320" width="400" height="200" fill={night ? '#0b1e34' : '#3a7aa8'} />
      {[340, 370, 405, 445].map((y, i) => (
        <path key={y} className={`wave w${i % 2}`} d={`M-40 ${y} q20 -6 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0`} stroke="#fff" strokeOpacity={0.15 + i * 0.05} strokeWidth="2" fill="none" />
      ))}
      {/* Reflet de lune / soleil */}
      <rect x="290" y="330" width="20" height="160" fill="#fff" opacity="0.12" className="flicker" />
      {/* Rambarde et terrasse */}
      <rect y="520" width="400" height="180" fill={night ? '#2a2420' : '#b89a7a'} />
      <rect y="500" width="400" height="8" fill="#e8e0d0" />
      {Array.from({ length: 17 }, (_, i) => (
        <rect key={i} x={i * 25 + 4} y="508" width="5" height="40" fill="#e8e0d0" />
      ))}
      {/* Guirlande lumineuse */}
      <path d="M0 40 Q100 90 200 50 Q300 10 400 60" stroke="#333" fill="none" />
      {[30, 80, 130, 180, 230, 280, 330, 380].map((x, i) => (
        <circle key={x} cx={x} cy={52 + Math.sin(i) * 14} r="5" fill="#ffd27a" className={`flicker d${i % 3}`} />
      ))}
    </g>
  );
}

function Parking() {
  return (
    <g>
      <rect width="400" height="700" fill="#0b0f18" />
      {/* Lampadaire */}
      <rect x="300" y="120" width="8" height="460" fill="#2a2e38" />
      <path d="M304 120 Q304 100 280 100 L250 100" stroke="#2a2e38" strokeWidth="8" fill="none" />
      <path d="M232 100 h40 l-6 10 h-28 Z" fill="#ffd27a" />
      <path d="M240 110 L140 600 L400 600 L264 110 Z" fill="#ffd27a" opacity="0.12" className="flicker" />
      {/* Voiture */}
      <path d="M40 520 q10 -50 70 -56 h90 q50 4 70 56 Z" fill="#1d2432" />
      <rect x="30" y="516" width="260" height="40" rx="12" fill="#232b3c" />
      <circle cx="80" cy="560" r="20" fill="#0a0a0a" />
      <circle cx="240" cy="560" r="20" fill="#0a0a0a" />
      <rect x="30" y="524" width="14" height="8" fill="#ff4a4a" opacity="0.7" />
      {/* Sol mouillé + reflets */}
      <rect y="580" width="400" height="120" fill="#11161f" />
      <rect x="290" y="590" width="30" height="100" fill="#ffd27a" opacity="0.15" />
      {/* Pluie */}
      <g className="rain">
        {Array.from({ length: 70 }, (_, i) => (
          <line key={i} x1={(i * 53) % 420} y1={(i * 97) % 700} x2={((i * 53) % 420) - 6} y2={((i * 97) % 700) + 22} stroke="#a8c0e0" strokeOpacity="0.35" strokeWidth="1.4" />
        ))}
      </g>
    </g>
  );
}

function Projection() {
  return (
    <g>
      <rect width="400" height="700" fill="#07070a" />
      {/* Écran */}
      <rect x="30" y="80" width="340" height="200" fill="#d8dce8" className="screen-flicker" />
      <rect x="30" y="80" width="340" height="200" fill="#5ad1ff" opacity="0.08" />
      {/* Faisceau du projecteur avec poussière */}
      <path d="M200 690 L30 280 L370 280 Z" fill="url(#bd-beam)" opacity="0.35" />
      {Array.from({ length: 16 }, (_, i) => (
        <circle key={i} cx={130 + ((i * 37) % 150)} cy={330 + ((i * 61) % 300)} r="1.4" fill="#fff" opacity="0.5" className={`dust d${i % 3}`} />
      ))}
      {/* Rangées de sièges */}
      {[480, 560, 640].map((y, r) => (
        <g key={y}>
          {Array.from({ length: 7 }, (_, i) => (
            <rect key={i} x={i * 60 - 10 + (r % 2) * 20} y={y} width="50" height="60" rx="14" fill="#2a0f14" />
          ))}
        </g>
      ))}
    </g>
  );
}

function Salon() {
  return (
    <g>
      <rect width="400" height="700" fill="#14101e" />
      {/* Boiseries sombres et dorures */}
      {[0, 80, 160, 240, 320].map((x) => (
        <g key={x}>
          <rect x={x + 6} y="90" width="68" height="360" fill="#1e1830" />
          <rect x={x + 12} y="98" width="56" height="344" fill="none" stroke="#c9a24a" strokeOpacity="0.45" strokeWidth="1.5" />
        </g>
      ))}
      {/* Grand lustre */}
      <Chandelier x={200} y={80} s={1.4} />
      {/* Tableau encadré */}
      <rect x="140" y="170" width="120" height="90" fill="#2a2140" stroke="#c9a24a" strokeWidth="5" />
      <path d="M150 250 Q180 200 210 230 T250 210 L250 250 Z" fill="#3a5a6a" />
      {/* Cordon de velours */}
      {[60, 340].map((x) => (
        <g key={x}>
          <rect x={x - 4} y="430" width="8" height="70" fill="#c9a24a" />
          <circle cx={x} cy="428" r="8" fill="#e3b955" />
        </g>
      ))}
      <path d="M64 440 Q200 500 336 440" stroke="#7a1f2b" strokeWidth="9" fill="none" />
      {/* Tapis épais */}
      <rect y="470" width="400" height="230" fill="#3a1424" />
      <rect x="20" y="500" width="360" height="190" fill="none" stroke="#c9a24a" strokeOpacity="0.35" strokeWidth="3" />
    </g>
  );
}

function Surveillance() {
  const screens = Array.from({ length: 12 }, (_, i) => i);
  return (
    <g>
      <rect width="400" height="700" fill="#05080c" />
      {/* Mur d'écrans */}
      {screens.map((i) => {
        const x = 14 + (i % 4) * 94;
        const y = 70 + Math.floor(i / 4) * 92;
        return (
          <g key={i}>
            <rect x={x} y={y} width="86" height="80" fill="#0e1a14" stroke="#2a3a34" strokeWidth="3" />
            {/* Vue plongeante d'une table */}
            <ellipse cx={x + 43} cy={y + 64} rx="34" ry="22" fill="#1d5a40" opacity="0.8" />
            <rect x={x + 30} y={y + 50} width="8" height="11" fill="#e8e8e8" opacity="0.7" />
            <rect x={x + 42} y={y + 52} width="8" height="11" fill="#e8e8e8" opacity="0.7" />
            <rect x={x} y={y} width="86" height="80" fill="#5affb0" opacity="0.06" className={`screen-flicker`} />
            <text x={x + 4} y={y + 11} fontSize="8" fill="#5affb0" fontFamily="monospace">
              CAM {String(i + 1).padStart(2, '0')}
            </text>
            {i % 5 === 2 && <circle cx={x + 78} cy={y + 8} r="3" fill="#ff3b3b" className="blink b0" />}
          </g>
        );
      })}
      {/* Pupitre */}
      <path d="M0 470 L400 440 L400 700 L0 700 Z" fill="#11161c" />
      <path d="M0 470 L400 440" stroke="#2a3440" strokeWidth="4" />
      {[60, 140, 220, 300].map((x, i) => (
        <circle key={x} cx={x} cy={480 - i * 7} r="4" fill={['#ff3b3b', '#5affb0', '#ffd27a', '#5ad1ff'][i]} className={`blink b${i % 3}`} />
      ))}
      {/* Lueur verte des écrans */}
      <rect width="400" height="700" fill="#5affb0" opacity="0.04" />
    </g>
  );
}

function Bureau({ night }: { night: boolean }) {
  return (
    <g>
      <rect width="400" height="700" fill="#2e3440" />
      {/* Fenêtre à stores */}
      <rect x="230" y="90" width="140" height="220" fill={night ? '#0a1424' : '#cfe0f0'} />
      {Array.from({ length: 11 }, (_, i) => (
        <rect key={i} x="230" y={92 + i * 20} width="140" height="9" fill="#9aa4b4" opacity="0.85" />
      ))}
      {/* Affiches de films */}
      <rect x="30" y="100" width="90" height="130" fill="#7a1f2b" />
      <text x="75" y="160" textAnchor="middle" fill="#e3b955" fontSize="14" fontFamily="Georgia, serif">
        SILENCE,
      </text>
      <text x="75" y="180" textAnchor="middle" fill="#e3b955" fontSize="14" fontFamily="Georgia, serif">
        ON COMPTE
      </text>
      <rect x="130" y="120" width="70" height="100" fill="#22304f" />
      {/* Bureau */}
      <rect y="440" width="400" height="30" fill="#5a4030" />
      <rect y="470" width="400" height="230" fill="#3a2a20" />
      {/* Lampe */}
      <circle cx="320" cy="420" r="70" fill="url(#bd-glow)" opacity="0.35" className="flicker" />
      <path d="M300 410 l20 -40 l30 10 l-10 30 Z" fill="#2a5c8f" />
      {/* Pile de scénarios */}
      {[0, 1, 2, 3].map((k) => (
        <rect key={k} x={60 + k * 2} y={426 - k * 8} width="110" height="8" fill={k % 2 ? '#f3efe4' : '#e8e0d0'} />
      ))}
    </g>
  );
}

/** Silhouette de joueur anonyme assis, de dos. */
function Gambler({ x, y, s = 1, hat = false }: { x: number; y: number; s?: number; hat?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill="#07060a">
      <path d="M-30 60 Q-32 18 -12 10 L12 10 Q32 18 30 60 Z" />
      <circle cx="0" cy="-4" r="15" />
      {hat && <path d="M-22 -10 H22 L16 -16 H-16 Z M-12 -16 V-28 H12 V-16 Z" />}
    </g>
  );
}

/** Salle de jeu à 3 h du matin : néons, fumée, joueurs anonymes, une table qui brille. */
function SalleNuit() {
  return (
    <g>
      <rect width="400" height="700" fill="#0a0710" />
      {/* Mur sombre, plafond bas */}
      <rect y="0" width="400" height="300" fill="#120c18" />
      <rect y="292" width="400" height="8" fill="#1d1424" />
      {/* Enseignes néon */}
      <g className="neon">
        <text x="200" y="120" textAnchor="middle" fontSize="44" fontWeight="800" fill="none" stroke="#ff4fa3" strokeWidth="3" letterSpacing="4">
          BLACKJACK
        </text>
        <text x="200" y="120" textAnchor="middle" fontSize="44" fontWeight="800" fill="#ff4fa3" opacity="0.25" letterSpacing="4">
          BLACKJACK
        </text>
      </g>
      <g className="flicker d2">
        <text x="200" y="170" textAnchor="middle" fontSize="20" fill="none" stroke="#3fe0e8" strokeWidth="1.6" letterSpacing="6">
          OUVERT 24 / 24
        </text>
      </g>
      <circle cx="200" cy="120" r="170" fill="#ff4fa3" opacity="0.06" />
      {/* Machines à sous au fond */}
      {[30, 90, 310, 370].map((x, i) => (
        <g key={x}>
          <rect x={x - 22} y="210" width="44" height="90" rx="6" fill="#1b1226" stroke="#3b2a4a" />
          <rect x={x - 15} y="222" width="30" height="22" fill={i % 2 ? '#3fe0e8' : '#ffcf4a'} opacity="0.55" className={`blink b${(i % 2) + 1}`} />
        </g>
      ))}
      {/* Sol moquette */}
      <rect y="300" width="400" height="400" fill="#1a0f1a" />
      {Array.from({ length: 9 }, (_, i) => (
        <circle key={i} cx={(i * 53) % 400} cy={340 + ((i * 97) % 300)} r="9" fill="none" stroke="#2c1a2c" strokeWidth="3" />
      ))}
      {/* Lampe basse au-dessus de la table */}
      <path d="M200 0 V300" stroke="#2a2030" strokeWidth="2" />
      <path d="M150 300 L250 300 L232 278 L168 278 Z" fill="#2b2433" />
      <path d="M168 300 L232 300 L320 560 L80 560 Z" fill="url(#bd-beam)" opacity="0.55" className="flicker" />
      {/* Table et joueurs */}
      <ellipse cx="200" cy="560" rx="170" ry="60" fill="#0b4a35" stroke="#4a2c18" strokeWidth="10" />
      <ellipse cx="200" cy="556" rx="120" ry="34" fill="none" stroke="#e3b955" strokeOpacity="0.35" strokeWidth="1.5" />
      <Gambler x={60} y={560} s={1.25} hat />
      <Gambler x={340} y={565} s={1.3} />
      <Gambler x={130} y={610} s={1.5} />
      {/* Fumée */}
      <g className="sway" opacity="0.18">
        <path d="M40 260 Q120 220 200 250 T380 240" stroke="#cbb8d8" strokeWidth="18" fill="none" strokeLinecap="round" />
      </g>
      <g className="sway rev" opacity="0.12">
        <path d="M0 330 Q90 300 180 320 T400 310" stroke="#cbb8d8" strokeWidth="24" fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
}
