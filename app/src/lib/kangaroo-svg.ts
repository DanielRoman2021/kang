import { FUR_LOOKS } from '@/constants/kangaroo';
import {
  ARM,
  BODY_INK,
  HEAD,
  HEAD_INK,
  NOSE,
  OVERALLS,
  OVERALLS_LINES,
  OVERALLS_STRAPS,
  SILHOUETTE,
  SLEEVE_LONG,
  SLEEVE_LONG_CUFF,
  SLEEVE_SHORT,
  SLEEVE_SHORT_HEM,
  SLEEVE_SHORT_TRIM,
  TORSO,
  TORSO_BAND,
  TORSO_HEMS,
  TUX_FRONT,
} from '@/constants/kangaroo-paths';
import type { AvatarConfig } from '@/lib/api';

/**
 * Cangurul 2D ca text SVG. Liniile sunt cele din desenul lui Daniel (vezi
 * `kangaroo-paths.ts`); aici se pun peste ele straturile care se schimbă:
 * blana, hainele, adidașii, accesoriile, expresia, ochelarii și pălăria.
 * Cutia desenului: x de la 5 la 161, y de la -8 la 148.
 */

export const KANGAROO_VIEW_BOX = '5 -8 156 156';

const K = '#17131F';

const line = (width = 1.7, color = K) =>
  `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const edge = (fill: string, width = 1.7) =>
  `fill="${fill}" stroke="${K}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
const p = (d: string, attrs: string) => `<path d="${d}" ${attrs}/>`;
const dot = (x: number, y: number, r: number, attrs: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" ${attrs}/>`;

// ---------------------------------------------------------------- haine

// Formele hainelor vin gata tăiate după corp și braț din `kangaroo-paths.ts`, deci aici nu
// se taie nimic la afișare.
type Outfit = { torso: string; sleeves: string; neck: string };

const ink = (d: string) => p(d, `fill="${K}"`);
const HEMS = ink(TORSO_HEMS);

const shortSleeve = (color: string, trim?: string) =>
  p(SLEEVE_SHORT, `fill="${color}"`) +
  (trim ? p(SLEEVE_SHORT_TRIM, `fill="${trim}"`) : '') +
  ink(SLEEVE_SHORT_HEM);
const longSleeve = (color: string) => p(SLEEVE_LONG, `fill="${color}"`) + ink(SLEEVE_LONG_CUFF);

const OUTFITS: Record<string, () => Outfit> = {
  tee: () => ({
    torso:
      p(TORSO, 'fill="#C6FF3D"') +
      p('M80 66l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z', 'fill="#17131F"') +
      HEMS,
    sleeves: shortSleeve('#C6FF3D'),
    neck: '',
  }),
  hoodie: () => ({
    torso: p(TORSO, 'fill="#7C6CF0"') + p(TORSO_BAND, 'fill="#5546C4"') + HEMS,
    sleeves: longSleeve('#7C6CF0'),
    neck:
      p('M66 52C74 43.5 87 49.5 89 60C85 66.5 74 68.5 66 64Z', edge('#6656D8')) +
      p('M43.5 62V72.5M54 62V71', line(1.3, '#F4F2FF')) +
      dot(43.5, 73.4, 1.1, 'fill="#F4F2FF"') +
      dot(54, 71.9, 1.1, 'fill="#F4F2FF"'),
  }),
  jersey: () => ({
    torso:
      p(TORSO, 'fill="#FF4FD8"') +
      p('M78 67.5H89L82.5 82', line(2.8, '#FFFFFF')) +
      p(TORSO_BAND, 'fill="#FFFFFF"') +
      HEMS,
    sleeves: shortSleeve('#FF4FD8', '#FFFFFF'),
    neck: '',
  }),
  tux: () => ({
    torso:
      p(TORSO, 'fill="#34304D"') +
      p(TUX_FRONT, 'fill="#F4F2FF"') +
      p('M50.6 61L45.5 80L37.4 91.6', line(1.3)) +
      dot(37.6, 76, 1, `fill="${K}"`) +
      dot(36.6, 83, 1, `fill="${K}"`) +
      HEMS,
    sleeves: longSleeve('#34304D'),
    neck:
      p('M45 69.5L38.6 65.6V73.4ZM45 69.5L51.4 65.6V73.4Z', edge('#FF4FD8', 1.2)) +
      dot(45, 69.5, 1.7, edge('#FF4FD8', 1.2)),
  }),
  overalls: () => ({
    torso:
      p(OVERALLS, 'fill="#4C7FB8"') +
      p(OVERALLS_STRAPS, 'fill="#4C7FB8"') +
      ink(OVERALLS_LINES) +
      p('M73 96.5h9v6.5q-4.5 3-9 0z', line(1.1)) +
      dot(38, 83.6, 1.4, edge('#F0C36A', 0.8)) +
      dot(80.6, 84.4, 1.4, edge('#F0C36A', 0.8)),
    sleeves: '',
    neck: '',
  }),
};

// ---------------------------------------------------------------- adidași

const SHOES: Record<string, [upper: string, accent: string, sole: string]> = {
  sneak_white: ['#FFFFFF', '#FF4FD8', '#F4F2FF'],
  sneak_red: ['#E5393F', '#FFFFFF', '#FFFFFF'],
  sneak_neon: ['#C6FF3D', '#17131F', '#FFFFFF'],
  sneak_violet: ['#7C6CF0', '#FFD23F', '#FFFFFF'],
  sneak_black: ['#3A3650', '#C6FF3D', '#FFFFFF'],
  sneak_gold: ['#E3B341', '#FFFFFF', '#FFF6D6'],
};

function sneaker([upper, accent, sole]: [string, string, string]): string {
  return (
    p(
      'M77.6 129.5C76.5 132.8 70 133 63.5 134.2C58.5 135.2 55.6 137.5 55.2 140.6H90.6C91 136.5 90.6 132.5 89.8 129Z',
      edge(upper),
    ) +
    p('M63.5 134.2C58.5 135.2 55.6 137.5 55.2 140.6H61.2C60.6 138.4 61.2 136 63.5 134.2Z', edge(sole, 1.2)) +
    p('M74.5 138.6C78.5 138 82.5 135.6 85 131.6', line(2, accent)) +
    p('M66.6 133.7l1.1 2.5M69.7 133.2l1.1 2.5M72.8 132.6l1.1 2.5', line(1.1)) +
    `<rect x="54.2" y="140.2" width="37.2" height="3.8" rx="1.8" ${edge(sole)}/>`
  );
}

function shoes(id: string): string {
  const look = SHOES[id];
  if (!look) return '';
  const one = sneaker(look);
  return `<g transform="translate(-16 -3.6)">${one}</g>${one}`;
}

// ---------------------------------------------------------------- accesorii

type Accessory = { back?: string; neck?: string; front?: string };

const ACCESSORIES: Record<string, Accessory> = {
  scarf: {
    neck:
      p('M38 69L35 86.5L42.6 87.5L44.6 71Z', edge('#E5393F')) +
      p('M36.4 83.6L42.9 84.5', line(1.1, '#FFFFFF')) +
      p('M29.5 58C36 66 60 68 76 53.5L79.5 60C64 75 40 76 29 66Z', edge('#E5393F')) +
      p('M41 71.5L42.5 65.5M56 71.6L55 65.6M69 66L66.4 60.8', line(1.1, '#FFFFFF')),
  },
  medal: {
    neck:
      p('M34 61H39L48 78L44.6 80Z', edge('#4C7FB8', 1.2)) +
      p('M54 62L58.5 63L48 80L44.6 78Z', edge('#E5393F', 1.2)) +
      dot(46.2, 83.6, 5.2, edge('#FFD23F', 1.4)) +
      dot(46.2, 83.6, 2.6, line(1, '#B8860B')),
  },
  chain: {
    neck:
      p('M33 61.5Q45 81 61 62', line(3.4)) +
      p('M33 61.5Q45 81 61 62', `${line(1.9, '#FFD23F')} stroke-dasharray="0.1 2.6"`) +
      p('M46.2 71.5l3 3.4-3 3.4-3-3.4z', edge('#FFD23F', 1.1)),
  },
  pearls: {
    neck:
      p('M33 61.5Q45 79 61 62', line(3.9)) +
      p('M33 61.5Q45 79 61 62', `${line(2.6, '#FFF6F0')} stroke-dasharray="0.1 3.3"`),
  },
  backpack: {
    back:
      p('M82 55C96 51 116 64 118.5 82C120 93 113 99 104 97L80 68Z', edge('#FF8A3D')) +
      p('M101 57C104 52 110 55 109 61', line()) +
      p('M106 96.5C113 93 115.5 87 114 80', line(1.2)),
    neck: p('M78 57C73.5 66 76 78 86 86', line(4.4)) + p('M78 57C73.5 66 76 78 86 86', line(2.6, '#FF8A3D')),
  },
  ball: {
    front:
      dot(44.6, 109.4, 7.6, edge('#F08A32')) +
      p('M37 109.4H52.2M44.6 101.8V117M39.4 103.9Q44 109.4 39.4 114.9M49.8 103.9Q45.2 109.4 49.8 114.9', line(1)),
  },
};

// ---------------------------------------------------------------- expresii

const EYE_L = 38;
const EYE_R = 60.3;
const EYE_Y = 42.6;

const eyes = (r = 3.4) => dot(EYE_L, EYE_Y, r, `fill="${K}"`) + dot(EYE_R, EYE_Y, r, `fill="${K}"`);
const eachEye = (draw: (x: number) => string) => draw(EYE_L) + draw(EYE_R);

const MOUTH = p(
  'M40.6 53.6C40 56.5 41.5 59.3 45 60M57.6 53.6C58.2 56.5 56.7 59.3 53.2 60M49.1 56V60',
  line(),
);
const BLUSH =
  dot(31.6, 50.4, 2.7, 'fill="#FF7A9C" opacity="0.65"') +
  dot(66.8, 50.4, 2.7, 'fill="#FF7A9C" opacity="0.65"');
const HEART = 'M0 4.2C-6 0-4.7-4.6-2.3-4.6C-1-4.6 0-3.6 0-2.6C0-3.6 1-4.6 2.3-4.6C4.7-4.6 6 0 0 4.2Z';
const STAR = 'M0-5l1.5 3.2 3.5.4-2.6 2.4.7 3.5L0 2.8-3.1 4.5l.7-3.5L-5-1.4l3.5-.4z';
const at = (x: number, y: number, inner: string) => `<g transform="translate(${x} ${y})">${inner}</g>`;

const HEART_FLOAT = at(16.4, 36, p(HEART, edge('#FF4FD8', 0.9)));
const side = (x: number) => (x < 49 ? -1 : 1);
/** Gene pe colțul din afară al unui ochi deschis. */
const lashes = (x: number) => {
  const s = side(x);
  return p(
    `M${x + s * 3.2} 41.6L${x + s * 6.3} 40.2M${x + s * 2.5} 40L${x + s * 5.2} 37.4M${x + s * 1.1} 39.2L${x + s * 2.4} 36`,
    line(1.2),
  );
};
/** Ochi închis (arc în jos), cu gene. */
const closedLashes = (x: number) => {
  const s = side(x);
  return (
    p(`M${x - 3.6} 42Q${x} 46 ${x + 3.6} 42`, line()) +
    p(
      `M${x + s * 3.5} 42.5L${x + s * 6} 43.9M${x + s * 2.2} 43.9L${x + s * 3.9} 46.3M${x + s * 0.4} 44.3L${x + s * 0.8} 47`,
      line(1.2),
    )
  );
};
const LIPS = p('M45 61H53.2Q49.1 64.8 45 61Z', 'fill="#E5294B"');

const EXPRESSIONS: Record<string, () => string> = {
  lashes: () => eyes() + eachEye(lashes) + MOUTH + BLUSH,
  flirty: () =>
    dot(EYE_L, EYE_Y, 3.4, `fill="${K}"`) +
    lashes(EYE_L) +
    p('M56.8 43.6Q60.3 39.6 63.8 43.6', line()) +
    p('M63.6 43L66.4 41.6M62.4 41.2L64.6 39M60.4 40.4L60.8 37.6', line(1.2)) +
    MOUTH +
    LIPS +
    BLUSH,
  glam: () =>
    eachEye((x) => {
      const s = side(x);
      return (
        p(`M${x - 4.6} 42.6A4.6 4.6 0 0 1 ${x + 4.6} 42.6Z`, 'fill="#B58CFF"') +
        p(`M${x - 3.4} 42.6H${x + 3.4}A3.4 3.4 0 0 1 ${x - 3.4} 42.6Z`, `fill="${K}"`) +
        p(`M${x - 4.8} 42.6H${x + 4.8}`, line()) +
        p(`M${x + s * 4.8} 42.6L${x + s * 7.4} 40.4M${x + s * 3.6} 39.8L${x + s * 5.6} 37.2`, line(1.2))
      );
    }) +
    MOUTH +
    LIPS,
  kiss: () =>
    eachEye(closedLashes) +
    p('M40.6 53.6C40 56.5 41.5 59.3 45 60M57.6 53.6C58.2 56.5 56.7 59.3 53.2 60M49.1 56V58.4', line()) +
    `<g transform="translate(49.1 61.4) scale(0.62)">${p(HEART, edge('#E5294B', 1.4))}</g>` +
    BLUSH +
    HEART_FLOAT,
  shy: () =>
    eachEye((x) => dot(x, EYE_Y + 1, 2.9, `fill="${K}"`) + lashes(x)) +
    p('M34.6 36.6Q38 35 41.4 36.8M57 36.8Q60.4 35 63.8 36.6', line(1.2)) +
    MOUTH +
    `<ellipse cx="31.8" cy="50.4" rx="3.8" ry="2.4" fill="#FF7A9C" opacity="0.75"/>` +
    `<ellipse cx="66.6" cy="50.4" rx="3.8" ry="2.4" fill="#FF7A9C" opacity="0.75"/>` +
    p('M29.8 51.6l1.2-2.4M32 51.6l1.2-2.4M64.6 51.6l1.2-2.4M66.8 51.6l1.2-2.4', line(0.8, '#D9486F')),
  smile: () => eyes() + MOUTH,
  wink: () =>
    dot(EYE_L, EYE_Y, 3.4, `fill="${K}"`) + p('M56.8 43.6Q60.3 39.6 63.8 43.6', line()) + MOUTH,
  wow: () =>
    eyes(4.3) +
    eachEye((x) => dot(x - 1.3, EYE_Y - 1.5, 1.3, 'fill="#FFFFFF"')) +
    p('M34 35.4Q38 33.2 42 35.4M56.3 35.4Q60.3 33.2 64.3 35.4', line(1.4)) +
    p('M49.1 56V58', line()) +
    `<ellipse cx="49.1" cy="60.7" rx="2.5" ry="2.9" ${edge('#5A1F2E', 1.3)}/>`,
  laugh: () =>
    eachEye((x) => p(`M${x - 3.6} 44.4Q${x} 39.4 ${x + 3.6} 44.4`, line())) +
    MOUTH +
    p('M45 61H53.2Q49.1 64.8 45 61Z', 'fill="#FF7A9C"') +
    BLUSH,
  love: () =>
    eachEye((x) => at(x, EYE_Y, p(HEART, edge('#FF3B5C', 0.9)))) + MOUTH + BLUSH,
  cool: () =>
    eachEye(
      (x) =>
        p(`M${x - 3.4} 42H${x + 3.4}A3.4 3.4 0 0 1 ${x - 3.4} 42Z`, `fill="${K}"`) +
        p(`M${x - 4.4} 42H${x + 4.4}`, line()),
    ) +
    p('M56.4 36.2L64.4 34.4', line(1.5)) +
    p('M57.6 53.6C58.2 56.5 56.7 59.3 53.2 60M49.1 56V60', line()),
  sleepy: () =>
    eachEye((x) => p(`M${x - 3.6} 42Q${x} 46 ${x + 3.6} 42`, line())) +
    MOUTH +
    p('M9 38h4.6l-4.6 5.6h4.6M15.4 29.6h3.4l-3.4 4.2h3.4', line(1.3)),
  fierce: () => eyes() + p('M33.4 34.8L42.2 38M65 34.8L56.2 38', line(1.9)) + MOUTH,
  star: () => eachEye((x) => at(x, EYE_Y, p(STAR, edge('#FFD23F', 0.9)))) + MOUTH,
};

// ---------------------------------------------------------------- ochelari

const TEMPLES = p('M30.6 40.4L26.4 39M67.7 40.4L73.4 39', line());

const GLASSES: Record<string, () => string> = {
  sunglasses: () =>
    TEMPLES +
    p('M45.5 40H52.8', line()) +
    p(
      'M30.2 38.6H45.8V43.2C45.8 49.8 30.2 49.8 30.2 43.2ZM52.5 38.6H68.1V43.2C68.1 49.8 52.5 49.8 52.5 43.2Z',
      edge('#2A2540'),
    ) +
    p('M33 41L35.6 44.4M55.3 41L57.9 44.4', line(1.1, '#8E86C8')),
  nerd: () =>
    TEMPLES +
    p('M45.2 41.6Q49.1 39.4 53.1 41.6', line()) +
    eachEye((x) => dot(x, EYE_Y, 7.2, `${line()} fill="#FFFFFF" fill-opacity="0.28"`)),
  goggles: () =>
    p('M25.8 38.4L30 37.4V48L25.6 46.6ZM74.2 38.4L68.4 37.4V48L74.4 46.6Z', edge('#2A2540', 1.2)) +
    `<rect x="29.4" y="35.2" width="39.6" height="14.6" rx="6.4" ${edge('#59D0FF')}/>` +
    p('M34.6 39.2L39.4 45.6M39.6 38.4L42.4 42.2', line(1.4, '#FFFFFF')) +
    p('M49.1 46.4V49.6', line(1.2)),
  hearts: () =>
    TEMPLES +
    p('M45.4 41.4H52.9', line()) +
    eachEye((x) => `<g transform="translate(${x} ${EYE_Y + 0.6}) scale(1.75)">${p(HEART, edge('#FF4FD8', 0.95))}</g>`),
};

// ---------------------------------------------------------------- pălării

const HATS: Record<string, () => string> = {
  bow: () =>
    p('M48.5 21.6C43 13.4 35.4 14.6 36 21.6C35.4 28.6 43 28.4 48.5 21.6Z', edge('#FF4FD8')) +
    p('M48.5 21.6C54 13.4 61.6 14.6 61 21.6C61.6 28.6 54 28.4 48.5 21.6Z', edge('#FF4FD8')) +
    p('M40 19.6Q42.6 21.6 40 23.6M57 19.6Q54.4 21.6 57 23.6', line(1.1)) +
    dot(48.5, 21.6, 2.9, edge('#FF7AE2')),
  flowers: () =>
    p('M33.6 27Q48.5 20.6 63.4 27', line(4)) +
    p('M33.6 27Q48.5 20.6 63.4 27', line(2.4, '#5DBB63')) +
    dot(36.4, 26, 3.1, edge('#FF4FD8', 1)) + dot(36.4, 26, 1.1, 'fill="#FFD23F"') +
    dot(42.2, 23.6, 3.1, edge('#FFFFFF', 1)) + dot(42.2, 23.6, 1.1, 'fill="#FFD23F"') +
    dot(48.5, 22.8, 3.1, edge('#FF7A9C', 1)) + dot(48.5, 22.8, 1.1, 'fill="#FFD23F"') +
    dot(54.8, 23.6, 3.1, edge('#FFFFFF', 1)) + dot(54.8, 23.6, 1.1, 'fill="#FFD23F"') +
    dot(60.6, 26, 3.1, edge('#FF4FD8', 1)) + dot(60.6, 26, 1.1, 'fill="#FFD23F"') +
    '',
  cap: () =>
    p('M35 27C35 12.6 62 12.6 62 27Z', edge('#2F6BFF')) +
    p('M48.5 16.4V24.6', line(1.1)) +
    p('M33.2 26.4C40 23.6 57 23.6 63.8 26.4C57 33 40 33 33.2 26.4Z', edge('#1F4FCC')) +
    dot(48.5, 15.6, 1.3, edge('#FFFFFF', 1)),
  beanie: () =>
    p('M35 26C34 11.6 63 11.6 62 26Z', edge('#FF4FD8')) +
    p('M41.5 14.6L42.6 22M48.5 13.4V22M55.5 14.6L54.4 22', line(1.1)) +
    `<rect x="33.6" y="22.4" width="29.8" height="6.2" rx="2.6" ${edge('#F4F2FF')}/>` +
    dot(48.5, 10.4, 3.5, edge('#F4F2FF')),
  sunhat: () =>
    `<ellipse cx="48.5" cy="25.6" rx="23" ry="5.4" ${edge('#F3D27A')}/>` +
    p('M37.6 25C37.6 11.6 59.4 11.6 59.4 25C52 27.4 45 27.4 37.6 25Z', edge('#F3D27A')) +
    p('M37.8 22.2C45 24.8 52 24.8 59.2 22.2', line(2.6, '#FF4FD8')),
  tophat: () =>
    `<ellipse cx="48.5" cy="25" rx="15.4" ry="3.6" ${edge('#34304D')}/>` +
    p('M39.6 24.6L38.6 3.4C44 1.6 53 1.6 58.4 3.4L57.4 24.6C51.5 26.2 45.5 26.2 39.6 24.6Z', edge('#34304D')) +
    p('M39.4 20.4C45.4 22 51.6 22 57.6 20.4', line(2.8, '#FF4FD8')),
  grad: () =>
    p('M39 27V19H58V27C52 28.6 45 28.6 39 27Z', edge('#34304D')) +
    p('M48.5 8.6L71 16L48.5 23.4L26 16Z', edge('#34304D')) +
    p('M48.5 16L64.6 18.4V26.4', line(1.2, '#FFD23F')) +
    p('M63.4 26.4H65.8L66.4 31H62.8Z', edge('#FFD23F', 0.9)),
  helmet: () =>
    p('M33.6 27C33.6 8.4 63.4 8.4 63.4 27Z', edge('#FFC02E')) +
    p('M45.6 13.2H51.4V26.6H45.6Z', edge('#FFD85E', 1.2)) +
    `<rect x="31.6" y="25" width="33.8" height="4" rx="2" ${edge('#FFC02E')}/>`,
  crown: () =>
    p('M36 27L33.4 11.6L41.6 18.6L48.5 7.4L55.4 18.6L63.6 11.6L61 27C53 28.8 44 28.8 36 27Z', edge('#FFD23F')) +
    dot(48.5, 21.4, 2, edge('#E5393F', 0.9)) +
    dot(40.6, 22.4, 1.4, edge('#59D0FF', 0.9)) +
    dot(56.4, 22.4, 1.4, edge('#59D0FF', 0.9)),
};

// ---------------------------------------------------------------- desenul întreg

/** Textul SVG al cangurului pentru o configurație dată. */
export function kangarooSvg(config: Partial<AvatarConfig> | null | undefined): string {
  const fur = (FUR_LOOKS[config?.fur ?? ''] ?? FUR_LOOKS.rust).color;
  const outfit = config?.outfit ? OUTFITS[config.outfit]?.() : undefined;
  const accessory = config?.accessory ? ACCESSORIES[config.accessory] : undefined;
  const face = (EXPRESSIONS[config?.expression ?? ''] ?? EXPRESSIONS.smile)();
  const glasses = config?.glasses ? (GLASSES[config.glasses]?.() ?? '') : '';
  const hat = config?.hat ? (HATS[config.hat]?.() ?? '') : '';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${KANGAROO_VIEW_BOX}">` +
    (accessory?.back ?? '') +
    p(SILHOUETTE, `fill="${fur}"`) +
    (outfit
      ? outfit.torso + p(ARM, `fill="${fur}"`) + outfit.sleeves
      : '') +
    p(BODY_INK, `fill="${K}" fill-rule="evenodd"`) +
    shoes(config?.shoes ?? '') +
    (accessory?.front ?? '') +
    (outfit?.neck ?? '') +
    (accessory?.neck ?? '') +
    p(HEAD, `fill="${fur}"`) +
    p(HEAD_INK, `fill="${K}" fill-rule="evenodd"`) +
    p(NOSE, `fill="${K}" fill-rule="evenodd"`) +
    face +
    glasses +
    hat +
    '</svg>'
  );
}
