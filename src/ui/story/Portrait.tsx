/**
 * Portraits stylisés des personnages, dessinés en SVG à partir d'une
 * description (coiffure, tenue, accessoires…) et d'une expression.
 * Les yeux clignent, la bouche bouge quand le personnage parle.
 */
import type { Expression, PortraitSpec } from '../../story/types.ts';

/** Assombrit / éclaircit une couleur hex. */
export function shade(hex: string, k: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

const INK = '#2a1d17';

export function Portrait({ spec, mood = 'neutre', talking = false, id }: { spec: PortraitSpec; mood?: Expression; talking?: boolean; id: string }) {
  const acc = new Set(spec.accessories ?? []);
  const skin = spec.skin;
  const skinShade = shade(skin, -0.18);
  const hair = spec.hair.color;
  const hairDark = shade(hair, -0.3);
  const face = spec.face ?? 'fin';
  const rx = face === 'rond' ? 44 : face === 'carre' ? 42 : 39;
  const old = spec.age === 'age';

  return (
    <svg viewBox="0 0 200 250" className={`portrait mood-${mood}${talking ? ' talking' : ''}`} aria-hidden="true">
      <defs>
        <radialGradient id={`sk-${id}`} cx="45%" cy="38%" r="70%">
          <stop offset="0%" stopColor={shade(skin, 0.12)} />
          <stop offset="100%" stopColor={skin} />
        </radialGradient>
      </defs>

      {/* Cheveux, couche arrière */}
      <HairBack style={spec.hair.style} color={hair} dark={hairDark} rx={rx} />

      {/* Cou */}
      <path d="M84 135 L84 168 Q100 176 116 168 L116 135 Z" fill={skinShade} />

      {/* Tenue */}
      <OutfitShape spec={spec} />
      {acc.has('echarpe') && (
        <path d="M74 166 Q100 186 126 166 L130 178 Q100 198 70 178 Z M108 182 L116 236 L104 236 L100 186 Z" fill="#b8402f" />
      )}
      {acc.has('collier') && <path d="M84 172 Q100 188 116 172" stroke="#e3b955" strokeWidth="2.2" fill="none" />}

      {/* Tête */}
      {face === 'carre' ? (
        <path d={`M${100 - rx} 70 Q${100 - rx} 40 100 40 Q${100 + rx} 40 ${100 + rx} 70 L${100 + rx - 4} 118 Q${100 + rx - 10} 148 100 150 Q${100 - rx + 10} 148 ${100 - rx + 4} 118 Z`} fill={`url(#sk-${id})`} />
      ) : (
        <ellipse cx="100" cy="95" rx={rx} ry="54" fill={`url(#sk-${id})`} />
      )}
      {/* Oreilles */}
      <ellipse cx={100 - rx + 1} cy="100" rx="6" ry="10" fill={skin} />
      <ellipse cx={100 + rx - 1} cy="100" rx="6" ry="10" fill={skin} />
      {acc.has('boucles-oreilles') && (
        <>
          <circle cx={100 - rx + 1} cy="113" r="3.5" fill="#e3b955" />
          <circle cx={100 + rx - 1} cy="113" r="3.5" fill="#e3b955" />
        </>
      )}

      {/* Rides */}
      {old && (
        <g stroke={skinShade} strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M82 62 Q100 58 118 62" />
          <path d="M86 68 Q100 65 114 68" />
          <path d="M66 96 l-5 -2 M66 100 l-5 1 M134 96 l5 -2 M134 100 l5 1" />
          <path d="M80 118 Q78 126 82 132 M120 118 Q122 126 118 132" />
        </g>
      )}
      {acc.has('grain-de-beaute') && <circle cx="117" cy="121" r="1.8" fill={INK} />}

      {/* Visage */}
      <Face mood={mood} skin={skin} old={old} lips={acc.has('rouge-levres')} />

      {/* Pilosité */}
      {acc.has('barbe') && (
        <path d={`M${100 - rx + 4} 104 Q${100 - rx + 8} 150 100 156 Q${100 + rx - 8} 150 ${100 + rx - 4} 104 Q${100 + rx - 14} 132 100 134 Q${100 - rx + 14} 132 ${100 - rx + 4} 104 Z`} fill={hairDark} opacity="0.92" />
      )}
      {acc.has('barbe-courte') && (
        <path d={`M${100 - rx + 6} 110 Q${100 - rx + 10} 146 100 150 Q${100 + rx - 10} 146 ${100 + rx - 6} 110 Q${100 + rx - 16} 136 100 138 Q${100 - rx + 16} 136 ${100 - rx + 6} 110 Z`} fill={hairDark} opacity="0.55" />
      )}
      {(acc.has('moustache') || acc.has('barbe')) && <path d="M86 122 Q93 116 100 120 Q107 116 114 122 Q107 124 100 123 Q93 124 86 122 Z" fill={hairDark} />}

      {/* Cheveux, couche avant */}
      <HairFront style={spec.hair.style} color={hair} dark={hairDark} rx={rx} />

      {/* Accessoires de tête */}
      {(acc.has('lunettes') || acc.has('lunettes-rondes')) && (
        <g fill="rgba(255,255,255,0.12)" stroke={INK} strokeWidth="2.4">
          {acc.has('lunettes-rondes') ? (
            <>
              <circle cx="84" cy="96" r="11" />
              <circle cx="116" cy="96" r="11" />
            </>
          ) : (
            <>
              <rect x="71" y="88" width="25" height="17" rx="5" />
              <rect x="104" y="88" width="25" height="17" rx="5" />
            </>
          )}
          <path d="M95 95 Q100 92 105 95" fill="none" />
        </g>
      )}
      {acc.has('lunettes-soleil') && (
        <g>
          <path d="M70 90 h28 v8 q-2 10 -14 10 q-12 0 -14 -10 z M102 90 h28 v8 q-2 10 -14 10 q-12 0 -14 -10 z" fill="#111" />
          <path d="M98 93 h4" stroke="#111" strokeWidth="3" />
          <path d="M75 93 l8 0" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
        </g>
      )}
      {acc.has('beret') && (
        <g>
          <ellipse cx="96" cy="50" rx="48" ry="15" fill="#1d1d24" transform="rotate(-8 96 50)" />
          <circle cx="92" cy="36" r="3" fill="#1d1d24" />
        </g>
      )}
      {acc.has('casquette') && (
        <g>
          <path d="M58 64 Q60 30 100 28 Q140 30 142 64 Z" fill="#2c3e66" />
          <path d="M58 62 Q100 54 150 66 Q156 70 146 72 Q100 64 58 68 Z" fill="#22304f" />
        </g>
      )}
      {acc.has('casque-audio') && (
        <g fill="none" stroke="#333" strokeWidth="6">
          <path d={`M${100 - rx - 2} 98 Q${100 - rx - 4} 34 100 34 Q${100 + rx + 4} 34 ${100 + rx + 2} 98`} />
          <rect x={100 - rx - 10} y="88" width="12" height="24" rx="5" fill="#333" stroke="none" />
          <rect x={100 + rx - 2} y="88" width="12" height="24" rx="5" fill="#333" stroke="none" />
        </g>
      )}
      {acc.has('cigarette-eteinte') && <path d="M108 126 l22 6" stroke="#f3efe4" strokeWidth="3.5" strokeLinecap="round" />}
    </svg>
  );
}

function Face({ mood, skin, old, lips }: { mood: Expression; skin: string; old: boolean; lips: boolean }) {
  // Sourcils : [x1,y1,x2,y2] gauche puis droite (côté personnage)
  const browsBy: Record<Expression, [number, number, number, number][]> = {
    neutre: [[74, 82, 92, 80], [108, 80, 126, 82]],
    content: [[74, 80, 92, 77], [108, 77, 126, 80]],
    rire: [[74, 78, 92, 75], [108, 75, 126, 78]],
    fache: [[74, 78, 93, 86], [107, 86, 126, 78]],
    surpris: [[74, 74, 92, 70], [108, 70, 126, 74]],
    triste: [[74, 84, 92, 78], [108, 78, 126, 84]],
    narquois: [[74, 82, 92, 81], [108, 74, 126, 78]],
    inquiet: [[74, 82, 92, 76], [108, 76, 126, 82]],
  };
  const brows = browsBy[mood];
  const eyeR = mood === 'surpris' ? 5.4 : 4.4;
  const mouthClosed: Record<Expression, string> = {
    neutre: 'M90 128 Q100 130 110 128',
    content: 'M87 126 Q100 136 113 126',
    rire: 'M86 124 Q100 128 114 124 Q110 142 100 142 Q90 142 86 124 Z',
    fache: 'M89 132 Q100 125 111 132',
    surpris: 'M95 128 Q100 120 105 128 Q100 138 95 128 Z',
    triste: 'M89 133 Q100 126 111 133',
    narquois: 'M89 129 Q102 131 113 123',
    inquiet: 'M88 130 Q94 126 100 130 Q106 134 112 129',
  };
  const filled = mood === 'rire' || mood === 'surpris';
  return (
    <g>
      {/* Joues */}
      {(mood === 'content' || mood === 'rire') && (
        <>
          <ellipse cx="76" cy="114" rx="9" ry="5" fill="#ff8a7a" opacity="0.28" />
          <ellipse cx="124" cy="114" rx="9" ry="5" fill="#ff8a7a" opacity="0.28" />
        </>
      )}
      <g stroke={INK} strokeWidth="3.2" strokeLinecap="round">
        {brows.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />
        ))}
      </g>
      {/* Yeux */}
      <g className="eyes">
        {mood === 'rire' ? (
          <g stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round">
            <path d="M77 98 Q83 91 89 98" />
            <path d="M111 98 Q117 91 123 98" />
          </g>
        ) : (
          <g fill={INK}>
            <ellipse cx="83" cy="96" rx={eyeR} ry={mood === 'triste' ? eyeR * 0.8 : eyeR} />
            <ellipse cx="117" cy="96" rx={eyeR} ry={mood === 'narquois' ? eyeR * 0.55 : mood === 'triste' ? eyeR * 0.8 : eyeR} />
            <circle cx="84.5" cy="94.5" r="1.4" fill="#fff" />
            <circle cx="118.5" cy="94.5" r="1.4" fill="#fff" />
          </g>
        )}
        {mood === 'narquois' && <path d="M110 92 Q117 89 124 92" stroke={shade(skin, -0.25)} strokeWidth="2.4" fill="none" />}
      </g>
      {/* Nez */}
      <path d="M100 100 Q96 112 99 116 Q102 117 105 115" stroke={shade(skin, -0.3)} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {old && <path d="M76 104 q7 4 14 0 M110 104 q7 4 14 0" stroke={shade(skin, -0.2)} strokeWidth="1.4" fill="none" />}
      {/* Bouche : deux états, l'un ouvert, pour l'animation de parole */}
      <g className="mouth">
        <path
          className="mouth-rest"
          d={mouthClosed[mood]}
          stroke={lips ? '#a8243a' : INK}
          strokeWidth={lips ? 4 : 3}
          fill={filled ? (lips ? '#a8243a' : '#6b2a2a') : 'none'}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path className="mouth-talk" d="M91 126 Q100 124 109 126 Q106 137 100 137 Q94 137 91 126 Z" fill={lips ? '#a8243a' : '#6b2a2a'} stroke={lips ? '#a8243a' : INK} strokeWidth="2.4" />
      </g>
    </g>
  );
}

function HairBack({ style, color, dark, rx }: { style: string; color: string; dark: string; rx: number }) {
  switch (style) {
    case 'long':
      return <path d={`M${100 - rx - 8} 80 Q${100 - rx - 14} 40 100 34 Q${100 + rx + 14} 40 ${100 + rx + 8} 80 L${100 + rx + 12} 175 Q100 186 ${100 - rx - 12} 175 Z`} fill={dark} />;
    case 'carre':
      return <path d={`M${100 - rx - 7} 80 Q${100 - rx - 10} 38 100 34 Q${100 + rx + 10} 38 ${100 + rx + 7} 80 L${100 + rx + 8} 132 Q100 138 ${100 - rx - 8} 132 Z`} fill={dark} />;
    case 'boucles':
      return (
        <g fill={dark}>
          {[[-1, 60], [1, 60], [-1.1, 95], [1.1, 95], [-0.9, 125], [0.9, 125], [-0.5, 40], [0.5, 40], [0, 34]].map(([sx, y], i) => (
            <circle key={i} cx={100 + sx! * (rx + 4)} cy={y} r="20" />
          ))}
        </g>
      );
    case 'queue':
      return <path d={`M${100 + rx - 6} 70 Q${100 + rx + 30} 80 ${100 + rx + 18} 150 Q${100 + rx + 8} 120 ${100 + rx - 4} 96 Z`} fill={dark} />;
    case 'chignon':
      return <circle cx="100" cy="36" r="20" fill={color} stroke={dark} strokeWidth="3" />;
    default:
      return null;
  }
}

function HairFront({ style, color, dark, rx }: { style: string; color: string; dark: string; rx: number }) {
  const L = 100 - rx;
  const R = 100 + rx;
  switch (style) {
    case 'chauve':
      return null;
    case 'degarni':
      return (
        <g fill={color}>
          <path d={`M${L - 2} 104 Q${L - 4} 70 ${L + 10} 62 Q${L + 8} 82 ${L + 4} 104 Z`} />
          <path d={`M${R + 2} 104 Q${R + 4} 70 ${R - 10} 62 Q${R - 8} 82 ${R - 4} 104 Z`} />
        </g>
      );
    case 'plaque':
      return (
        <g>
          <path d={`M${L - 2} 92 Q${L - 6} 40 100 38 Q${R + 6} 40 ${R + 2} 92 Q${R - 4} 62 100 58 Q${L + 4} 62 ${L - 2} 92 Z`} fill={color} />
          <path d={`M${L + 12} 56 Q100 48 ${R - 12} 56`} stroke={shade(color, 0.25)} strokeWidth="2" fill="none" />
        </g>
      );
    case 'herisse':
      return (
        <path
          d={`M${L - 2} 86 L${L - 6} 56 L${L + 10} 60 L${L + 6} 34 L${L + 26} 46 L${100 - 6} 24 L${100 + 8} 42 L${R - 20} 26 L${R - 14} 50 L${R + 6} 40 L${R + 2} 64 L${R + 4} 86 Q100 56 ${L - 2} 86 Z`}
          fill={color}
        />
      );
    case 'boucles':
      return (
        <g fill={color}>
          {[-30, -14, 2, 18, 32].map((dx, i) => (
            <circle key={i} cx={100 + dx} cy={50 + (i % 2) * 4} r="15" />
          ))}
        </g>
      );
    case 'chignon':
      return <path d={`M${L - 2} 92 Q${L - 4} 42 100 40 Q${R + 4} 42 ${R + 2} 92 Q${R - 2} 62 100 56 Q${L + 2} 62 ${L - 2} 92 Z`} fill={color} stroke={dark} strokeWidth="1.5" />;
    case 'carre':
    case 'long':
      return (
        <path d={`M${L - 4} 104 Q${L - 8} 38 100 38 Q${R + 8} 38 ${R + 4} 104 Q${R - 4} 70 ${R - 16} 62 Q100 74 ${L + 26} 58 Q${L + 4} 70 ${L - 4} 104 Z`} fill={color} />
      );
    case 'queue':
      return <path d={`M${L - 2} 92 Q${L - 4} 40 100 38 Q${R + 4} 40 ${R + 2} 92 Q${R - 6} 60 100 56 Q${L + 6} 60 ${L - 2} 92 Z`} fill={color} />;
    case 'court':
    default:
      return (
        <path d={`M${L - 2} 90 Q${L - 6} 40 100 38 Q${R + 6} 40 ${R + 2} 90 Q${R - 2} 64 ${R - 14} 60 Q100 66 ${L + 18} 56 Q${L + 2} 64 ${L - 2} 90 Z`} fill={color} />
      );
  }
}

function OutfitShape({ spec }: { spec: PortraitSpec }) {
  const c = spec.outfit.color;
  const dark = shade(c, -0.25);
  const acc = new Set(spec.accessories ?? []);
  const accent = spec.outfit.accent ?? '#f3efe4';
  const body = 'M20 250 Q22 186 70 170 L130 170 Q178 186 180 250 Z';
  switch (spec.outfit.style) {
    case 'gilet-croupier':
      return (
        <g>
          <path d={body} fill="#f4f1ea" />
          <path d="M52 250 L58 184 L86 170 L100 210 L114 170 L142 184 L148 250 Z" fill={c} />
          <path d="M100 210 L100 250" stroke={dark} strokeWidth="2" />
          <circle cx="100" cy="222" r="2.4" fill={accent} />
          <circle cx="100" cy="238" r="2.4" fill={accent} />
          <path d="M88 170 L100 176 L112 170 L112 182 L100 177 L88 182 Z" fill="#141414" />
        </g>
      );
    case 'costume':
    case 'tailleur':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M84 170 L100 220 L116 170 Z" fill={accent} />
          <path d="M72 170 L100 226 L84 170 Z M128 170 L100 226 L116 170 Z" fill={dark} />
          {acc.has('cravate') && <path d="M96 176 L104 176 L107 214 L100 222 L93 214 Z" fill="#7a1f2b" />}
          {acc.has('noeud-pap') && <path d="M88 174 L100 180 L112 174 L112 186 L100 181 L88 186 Z" fill="#141414" />}
        </g>
      );
    case 'col-roule':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M78 156 Q100 164 122 156 L124 176 Q100 186 76 176 Z" fill={dark} />
        </g>
      );
    case 'chemise':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M82 168 L100 190 L92 198 Z M118 168 L100 190 L108 198 Z" fill={shade(c, 0.25)} />
          <path d="M100 190 L100 250" stroke={dark} strokeWidth="1.6" />
        </g>
      );
    case 'robe':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M70 172 Q100 206 130 172" fill={spec.skin} />
        </g>
      );
    case 'blouson':
    case 'veste':
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M86 170 L100 196 L114 170 Z" fill={accent} />
          <path d="M100 196 L100 250" stroke={dark} strokeWidth="3" />
          <path d="M70 172 L92 210 M130 172 L108 210" stroke={dark} strokeWidth="3" fill="none" />
        </g>
      );
    case 'pull':
    default:
      return (
        <g>
          <path d={body} fill={c} />
          <path d="M80 170 Q100 186 120 170" stroke={dark} strokeWidth="5" fill="none" />
        </g>
      );
  }
}
