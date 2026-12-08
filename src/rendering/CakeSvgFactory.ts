import Phaser from 'phaser';
import { getCakeTextureKey } from '../core/CakeLogic';
import {
  ALL_FILLINGS,
  ALL_SHAPES,
  ALL_TOPPINGS,
  Cake,
  CakeFilling,
  CakeShape,
  CakeTopping,
} from '../core/types';

interface FillingPalette {
  topFill: string;
  rimFill: string;
  highlight: string;
}

const FILLING_PALETTES: Record<CakeFilling, FillingPalette> = {
  custard: {
    topFill: '#ffe066',
    rimFill: '#f4be37',
    highlight: '#fff5b8',
  },
  cream: {
    topFill: '#fffcf7',
    rimFill: '#ebe2d8',
    highlight: '#ffffff',
  },
  chocolate: {
    topFill: '#6d3921',
    rimFill: '#4d2412',
    highlight: '#94563a',
  },
};

const OUTLINE = '#4e2c1e';

function getStarPoints(cx: number, cy: number, outerR: number, innerR: number, scaleY = 0.78): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r * scaleY;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

function renderCakeBody(shape: CakeShape, filling?: CakeFilling): string {
  const spongeSide = '#d98c3f';
  const spongeTop = '#f4b966';
  const palette = filling ? FILLING_PALETTES[filling] : null;
  const topColor = palette ? palette.topFill : spongeTop;

  // Plate underneath
  const plate = `
    <ellipse cx="64" cy="86" rx="54" ry="26" fill="#fff0f5" stroke="${OUTLINE}" stroke-width="3.5"/>
    <ellipse cx="64" cy="84" rx="45" ry="20" fill="#ffe0eb" stroke="#f3bacd" stroke-width="1.5"/>
  `;

  if (shape === 'circle') {
    return `
      ${plate}
      <!-- Side cylinder -->
      <path d="M22,56 L22,76 A42,20 0 0,0 106,76 L106,56 Z" fill="${spongeSide}" stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round"/>
      ${
        palette
          ? `<path d="M22,64 A42,20 0 0,0 106,64 L106,70 A42,20 0 0,1 22,70 Z" fill="${palette.rimFill}" opacity="0.95"/>`
          : ''
      }
      <!-- Top surface -->
      <ellipse cx="64" cy="56" rx="42" ry="20" fill="${topColor}" stroke="${OUTLINE}" stroke-width="3.5"/>
      ${
        palette
          ? `
            <path d="M24,58 Q32,68 40,60 Q48,70 56,62 Q64,72 72,62 Q80,70 88,60 Q96,68 104,58" fill="${palette.topFill}" stroke="${OUTLINE}" stroke-width="2.5" stroke-linecap="round"/>
            <ellipse cx="52" cy="50" rx="16" ry="5" fill="${palette.highlight}" opacity="0.55"/>
          `
          : `
            <circle cx="48" cy="54" r="2.2" fill="#c97b2e" opacity="0.55"/>
            <circle cx="74" cy="59" r="2" fill="#c97b2e" opacity="0.55"/>
            <circle cx="63" cy="49" r="1.8" fill="#c97b2e" opacity="0.55"/>
          `
      }
    `;
  }

  if (shape === 'square') {
    return `
      ${plate}
      <!-- Side box -->
      <path d="M25,52 L25,74 Q25,82 35,84 L93,84 Q103,82 103,74 L103,52 Z" fill="${spongeSide}" stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round"/>
      ${
        palette
          ? `<rect x="27" y="64" width="74" height="7" rx="3" fill="${palette.rimFill}" opacity="0.95"/>`
          : ''
      }
      <!-- Top rounded square -->
      <rect x="25" y="36" width="78" height="36" rx="10" fill="${topColor}" stroke="${OUTLINE}" stroke-width="3.5"/>
      ${
        palette
          ? `
            <path d="M27,66 Q35,75 43,67 Q52,76 61,67 Q70,76 79,67 Q88,75 101,66" fill="${palette.topFill}" stroke="${OUTLINE}" stroke-width="2.5" stroke-linecap="round"/>
            <rect x="34" y="42" width="28" height="7" rx="3.5" fill="${palette.highlight}" opacity="0.55"/>
          `
          : `
            <circle cx="45" cy="52" r="2.2" fill="#c97b2e" opacity="0.55"/>
            <circle cx="78" cy="56" r="2" fill="#c97b2e" opacity="0.55"/>
            <circle cx="62" cy="47" r="1.8" fill="#c97b2e" opacity="0.55"/>
          `
      }
    `;
  }

  // Star cake
  const lowerStar = getStarPoints(64, 71, 46, 23, 0.72);
  const midStar = getStarPoints(64, 63, 46, 23, 0.72);
  const upperStar = getStarPoints(64, 54, 46, 23, 0.72);

  return `
    ${plate}
    <polygon points="${lowerStar}" fill="${spongeSide}" stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round"/>
    ${
      palette
        ? `<polygon points="${midStar}" fill="${palette.rimFill}" stroke="${OUTLINE}" stroke-width="2" stroke-linejoin="round"/>`
        : ''
    }
    <polygon points="${upperStar}" fill="${topColor}" stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round"/>
    ${
      palette
        ? `<ellipse cx="57" cy="50" rx="11" ry="5" fill="${palette.highlight}" opacity="0.55"/>`
        : `<circle cx="64" cy="54" r="2.2" fill="#c97b2e" opacity="0.55"/>`
    }
  `;
}

function renderToppings(toppings: CakeTopping[]): string {
  const parts: string[] = [];

  if (toppings.includes('sprinkles')) {
    const sprinkles = [
      { x: 42, y: 50, rot: -25, color: '#ff5c93' },
      { x: 54, y: 44, rot: 35, color: '#4dd0e1' },
      { x: 75, y: 45, rot: -15, color: '#ffd54f' },
      { x: 85, y: 53, rot: 40, color: '#81c784' },
      { x: 47, y: 60, rot: 20, color: '#ba68c8' },
      { x: 64, y: 62, rot: -30, color: '#ff8a65' },
      { x: 79, y: 60, rot: 15, color: '#4dd0e1' },
      { x: 57, y: 54, rot: 60, color: '#ff5c93' },
      { x: 70, y: 53, rot: -50, color: '#aed581' },
    ];
    for (const s of sprinkles) {
      parts.push(
        `<rect x="${s.x - 4}" y="${s.y - 1.8}" width="8" height="3.6" rx="1.8" transform="rotate(${s.rot} ${s.x} ${s.y})" fill="${s.color}" stroke="${OUTLINE}" stroke-width="1"/>`
      );
    }
  }

  if (toppings.includes('strawberries')) {
    const berries = [
      { x: 41, y: 53 },
      { x: 87, y: 53 },
      { x: 50, y: 63 },
      { x: 78, y: 63 },
    ];
    for (const b of berries) {
      parts.push(`
        <g transform="translate(${b.x}, ${b.y})">
          <path d="M-7,-3 C-8,4 -3,9 0,9 C3,9 8,4 7,-3 C5,-7 -5,-7 -7,-3 Z" fill="#ef3b42" stroke="${OUTLINE}" stroke-width="2.2"/>
          <path d="M-6,-4 L0,-1 L6,-4 L3,-8 L0,-5 L-3,-8 Z" fill="#4caf50" stroke="${OUTLINE}" stroke-width="1.6" stroke-linejoin="round"/>
          <circle cx="-2" cy="1" r="0.9" fill="#ffe082"/>
          <circle cx="2.2" cy="1.5" r="0.9" fill="#ffe082"/>
          <circle cx="0" cy="4.5" r="0.9" fill="#ffe082"/>
        </g>
      `);
    }
  }

  if (toppings.includes('candle')) {
    parts.push(`
      <g>
        <ellipse cx="64" cy="54" rx="7" ry="3.2" fill="#ffffff" stroke="${OUTLINE}" stroke-width="2"/>
        <rect x="59.5" y="24" width="9" height="29" rx="3" fill="#ffffff" stroke="${OUTLINE}" stroke-width="2.5"/>
        <path d="M60.5,31 L67.5,27 M60.5,39 L67.5,35 M60.5,47 L67.5,43" stroke="#ff6f9c" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="64" y1="20" x2="64" y2="24" stroke="${OUTLINE}" stroke-width="2.2"/>
        <circle cx="64" cy="14" r="10" fill="#ffe066" opacity="0.35"/>
        <path d="M64,5 C69,12 69,20 64,21 C59,20 59,12 64,5 Z" fill="#ffb300" stroke="${OUTLINE}" stroke-width="2"/>
        <path d="M64,9 C66.5,13 66.5,18 64,19 C61.5,18 61.5,13 64,9 Z" fill="#fff59d"/>
      </g>
    `);
  }

  return parts.join('\n');
}

export function buildCakeSvg(cake: Cake, size = 128): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 116">
    ${renderCakeBody(cake.shape, cake.filling)}
    ${renderToppings(cake.toppings)}
  </svg>`;
}

export function buildShapeIconSvg(shape: CakeShape, size = 96): string {
  return buildCakeSvg({ shape, toppings: [] }, size);
}

export function buildFillingIconSvg(filling: CakeFilling, size = 96): string {
  const p = FILLING_PALETTES[filling];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 96">
    <!-- Whisk/spatula handle tucked into pastry bowl -->
    <line x1="62" y1="36" x2="78" y2="16" stroke="#c8874b" stroke-width="6" stroke-linecap="round"/>
    <line x1="62" y1="36" x2="78" y2="16" stroke="${OUTLINE}" stroke-width="2" stroke-linecap="round"/>
    <!-- Fluffy filling mound -->
    <path d="M20,52 C18,38 30,32 36,33 C38,22 50,19 56,28 C66,28 76,36 76,52 Z"
      fill="${p.topFill}" stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round"/>
    <ellipse cx="44" cy="34" rx="8" ry="3.5" transform="rotate(-15 44 34)" fill="${p.highlight}" opacity="0.75"/>
    <!-- Cute pastel pink mixing bowl -->
    <path d="M16,50 L78,50 C76,72 62,82 47,82 C32,82 18,72 16,50 Z"
      fill="#ffc1d6" stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round"/>
    <rect x="13" y="46" width="68" height="8" rx="4" fill="#ffe4ee" stroke="${OUTLINE}" stroke-width="3"/>
    <path d="M27,63 Q47,70 67,63" fill="none" stroke="#ff8fb3" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

export function buildToppingIconSvg(topping: CakeTopping, size = 96): string {
  if (topping === 'candle') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 96">
      <circle cx="48" cy="24" r="15" fill="#ffe066" opacity="0.4"/>
      <path d="M48,10 C55,20 55,31 48,33 C41,31 41,20 48,10 Z" fill="#ffb300" stroke="${OUTLINE}" stroke-width="3"/>
      <path d="M48,16 C51,22 51,28 48,29 C45,28 45,22 48,16 Z" fill="#fff59d"/>
      <line x1="48" y1="33" x2="48" y2="39" stroke="${OUTLINE}" stroke-width="3"/>
      <rect x="40" y="39" width="16" height="42" rx="5" fill="#ffffff" stroke="${OUTLINE}" stroke-width="3.5"/>
      <path d="M42,49 L54,43 M42,61 L54,55 M42,73 L54,67" stroke="#ff6f9c" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="48" cy="82" rx="16" ry="5" fill="#ffe0eb" stroke="${OUTLINE}" stroke-width="3"/>
    </svg>`;
  }

  if (topping === 'sprinkles') {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 96">
      <circle cx="48" cy="48" r="34" fill="#fff7fa" stroke="#f5c6d6" stroke-width="3"/>
      <rect x="24" y="28" width="18" height="8" rx="4" transform="rotate(-28 33 32)" fill="#ff5c93" stroke="${OUTLINE}" stroke-width="2.5"/>
      <rect x="52" y="24" width="18" height="8" rx="4" transform="rotate(24 61 28)" fill="#4dd0e1" stroke="${OUTLINE}" stroke-width="2.5"/>
      <rect x="38" y="45" width="20" height="8" rx="4" transform="rotate(14 48 49)" fill="#ffd54f" stroke="${OUTLINE}" stroke-width="2.5"/>
      <rect x="22" y="58" width="18" height="8" rx="4" transform="rotate(36 31 62)" fill="#ba68c8" stroke="${OUTLINE}" stroke-width="2.5"/>
      <rect x="54" y="60" width="18" height="8" rx="4" transform="rotate(-22 63 64)" fill="#81c784" stroke="${OUTLINE}" stroke-width="2.5"/>
    </svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 96">
    <path d="M26,38 C22,60 36,80 48,80 C60,80 74,60 70,38 C64,25 32,25 26,38 Z" fill="#ef3b42" stroke="${OUTLINE}" stroke-width="3.5"/>
    <path d="M28,34 L48,43 L68,34 L58,21 L48,30 L38,21 Z" fill="#4caf50" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M48,28 L48,15" stroke="#4caf50" stroke-width="4" stroke-linecap="round"/>
    <circle cx="40" cy="49" r="2.4" fill="#ffe082"/>
    <circle cx="56" cy="49" r="2.4" fill="#ffe082"/>
    <circle cx="48" cy="58" r="2.4" fill="#ffe082"/>
    <circle cx="39" cy="64" r="2.2" fill="#ffe082"/>
    <circle cx="57" cy="64" r="2.2" fill="#ffe082"/>
  </svg>`;
}

function buildUtilityIconSvgs(): Record<string, string> {
  return {
    ui_coin: `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
      <circle cx="32" cy="32" r="26" fill="#ffd54f" stroke="${OUTLINE}" stroke-width="4"/>
      <circle cx="32" cy="32" r="19" fill="#ffca28" stroke="#f57f17" stroke-width="2"/>
      <polygon points="${getStarPoints(32, 32, 11, 5, 1)}" fill="#fff8e1"/>
    </svg>`,
    station_trash: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <ellipse cx="60" cy="104" rx="34" ry="10" fill="rgba(78,44,30,0.18)"/>
      <path d="M34,40 L40,98 Q60,105 80,98 L86,40 Z" fill="#ef9a9a" stroke="${OUTLINE}" stroke-width="4" stroke-linejoin="round"/>
      <line x1="48" y1="52" x2="50" y2="88" stroke="${OUTLINE}" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
      <line x1="60" y1="52" x2="60" y2="90" stroke="${OUTLINE}" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
      <line x1="72" y1="52" x2="70" y2="88" stroke="${OUTLINE}" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
      <ellipse cx="60" cy="38" rx="31" ry="9" fill="#ffcdd2" stroke="${OUTLINE}" stroke-width="4"/>
      <path d="M50,34 Q50,24 60,24 Q70,24 70,34" fill="none" stroke="${OUTLINE}" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    station_tray: `<svg xmlns="http://www.w3.org/2000/svg" width="140" height="120" viewBox="0 0 140 120">
      <ellipse cx="70" cy="104" rx="50" ry="12" fill="rgba(78,44,30,0.16)"/>
      <rect x="24" y="46" width="92" height="54" rx="12" fill="#e6b98a" stroke="${OUTLINE}" stroke-width="4"/>
      <rect x="18" y="32" width="104" height="28" rx="12" fill="#fff8f0" stroke="${OUTLINE}" stroke-width="4"/>
      <ellipse cx="70" cy="46" rx="34" ry="10" fill="#ffe9f0" stroke="#f0b6c8" stroke-width="2" stroke-dasharray="5 4"/>
    </svg>`,
    badge_vip_crown: `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
      <path d="M10,46 L14,20 L26,32 L32,14 L38,32 L50,20 L54,46 Z" fill="#ffd54f" stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="10" y="44" width="44" height="9" rx="4" fill="#ffb300" stroke="${OUTLINE}" stroke-width="3"/>
      <circle cx="14" cy="18" r="3.5" fill="#fff8e1" stroke="${OUTLINE}" stroke-width="2"/>
      <circle cx="32" cy="12" r="4" fill="#ff5c93" stroke="${OUTLINE}" stroke-width="2"/>
      <circle cx="50" cy="18" r="3.5" fill="#fff8e1" stroke="${OUTLINE}" stroke-width="2"/>
      <circle cx="32" cy="38" r="3" fill="#4dd0e1" stroke="${OUTLINE}" stroke-width="1.8"/>
    </svg>`,
    upgrade_speed_boots: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <ellipse cx="62" cy="102" rx="42" ry="10" fill="rgba(78,44,30,0.16)"/>
      <!-- Speed lines -->
      <line x1="12" y1="54" x2="28" y2="54" stroke="#ffd54f" stroke-width="4" stroke-linecap="round"/>
      <line x1="8" y1="70" x2="26" y2="70" stroke="#ff8fb3" stroke-width="4" stroke-linecap="round"/>
      <!-- Boot shaft & foot -->
      <path d="M40,28 L72,28 L72,62 C86,64 100,72 100,86 L100,92 L36,92 L36,52 Z" fill="#ff7096" stroke="${OUTLINE}" stroke-width="4" stroke-linejoin="round"/>
      <!-- Fluffy cuff -->
      <rect x="36" y="22" width="40" height="14" rx="7" fill="#fff8fb" stroke="${OUTLINE}" stroke-width="3.5"/>
      <!-- Sole -->
      <rect x="34" y="88" width="68" height="10" rx="5" fill="#ffe082" stroke="${OUTLINE}" stroke-width="3.5"/>
      <!-- Golden wing on boot -->
      <path d="M46,56 C24,42 18,56 34,64 C22,64 24,75 44,72 Z" fill="#ffd54f" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>
      <polygon points="${getStarPoints(82, 34, 9, 4, 1)}" fill="#ffd54f" stroke="${OUTLINE}" stroke-width="2"/>
    </svg>`,
    upgrade_filling_robot: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <ellipse cx="60" cy="104" rx="38" ry="10" fill="rgba(78,44,30,0.16)"/>
      <!-- Antenna -->
      <line x1="60" y1="16" x2="60" y2="28" stroke="${OUTLINE}" stroke-width="4" stroke-linecap="round"/>
      <circle cx="60" cy="14" r="6" fill="#ff7096" stroke="${OUTLINE}" stroke-width="3"/>
      <!-- Robot body -->
      <rect x="30" y="28" width="60" height="54" rx="16" fill="#b2ebf2" stroke="${OUTLINE}" stroke-width="4"/>
      <!-- Visor face -->
      <rect x="38" y="38" width="44" height="24" rx="9" fill="#fffdf7" stroke="${OUTLINE}" stroke-width="3"/>
      <circle cx="50" cy="49" r="3.5" fill="${OUTLINE}"/>
      <circle cx="70" cy="49" r="3.5" fill="${OUTLINE}"/>
      <path d="M53,55 Q60,60 67,55" fill="none" stroke="#ff7096" stroke-width="3" stroke-linecap="round"/>
      <!-- Base & piping bag arm -->
      <rect x="38" y="82" width="44" height="16" rx="7" fill="#80deea" stroke="${OUTLINE}" stroke-width="3.5"/>
      <path d="M86,56 L104,48 L96,74 Z" fill="#ffe066" stroke="${OUTLINE}" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="95" cy="79" r="4" fill="#fff59d" stroke="${OUTLINE}" stroke-width="2"/>
    </svg>`,
    upgrade_topping_ai: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <ellipse cx="60" cy="104" rx="38" ry="10" fill="rgba(78,44,30,0.16)"/>
      <!-- Floating AI tablet/bot -->
      <rect x="24" y="24" width="72" height="58" rx="16" fill="#e1bee7" stroke="${OUTLINE}" stroke-width="4"/>
      <rect x="32" y="32" width="56" height="42" rx="10" fill="#311b92" stroke="${OUTLINE}" stroke-width="3"/>
      <!-- Cute glowing AI eyes & smile -->
      <path d="M43,49 Q47,43 51,49" fill="none" stroke="#80deea" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M69,49 Q73,43 77,49" fill="none" stroke="#80deea" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M52,59 Q60,66 68,59" fill="none" stroke="#ff80ab" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Stand & magic AI sparkles -->
      <path d="M48,82 L72,82 L78,96 L42,96 Z" fill="#ce93d8" stroke="${OUTLINE}" stroke-width="3.5" stroke-linejoin="round"/>
      <polygon points="${getStarPoints(22, 24, 10, 4.5, 1)}" fill="#ffd54f" stroke="${OUTLINE}" stroke-width="2"/>
      <polygon points="${getStarPoints(98, 30, 11, 5, 1)}" fill="#4dd0e1" stroke="${OUTLINE}" stroke-width="2"/>
      <polygon points="${getStarPoints(96, 76, 8, 3.5, 1)}" fill="#ff80ab" stroke="${OUTLINE}" stroke-width="2"/>
    </svg>`,
    poly_free: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="176" viewBox="0 0 120 176">
      <ellipse cx="60" cy="166" rx="46" ry="9" fill="rgba(78,44,30,0.22)"/>
      <!-- Vent chimney pipe -->
      <rect x="90" y="14" width="10" height="44" rx="4" fill="#90a4ae" stroke="${OUTLINE}" stroke-width="3"/>
      <rect x="87" y="11" width="16" height="7" rx="3" fill="#cfd8dc" stroke="${OUTLINE}" stroke-width="2.5"/>
      <!-- Rounded white plastic roof -->
      <path d="M18,40 Q60,14 102,40 L104,48 L16,48 Z" fill="#e0f7fa" stroke="${OUTLINE}" stroke-width="3.8" stroke-linejoin="round"/>
      <!-- Main cabin body -->
      <rect x="20" y="46" width="80" height="118" rx="6" fill="#4dd0e1" stroke="${OUTLINE}" stroke-width="4"/>
      <!-- POLY sign header -->
      <rect x="27" y="52" width="66" height="18" rx="4" fill="#fffde7" stroke="${OUTLINE}" stroke-width="2.8"/>
      <text x="60" y="65" text-anchor="middle" font-family="Trebuchet MS, sans-serif" font-size="12" font-weight="bold" fill="${OUTLINE}">POLY</text>
      <!-- Door frame -->
      <rect x="30" y="75" width="60" height="83" rx="4" fill="#26c6da" stroke="${OUTLINE}" stroke-width="3.2"/>
      <!-- Vent slats -->
      <line x1="38" y1="84" x2="82" y2="84" stroke="#00838f" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="38" y1="89" x2="82" y2="89" stroke="#00838f" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Cute heart/moon window & FREE green lock -->
      <circle cx="60" cy="108" r="9" fill="#e0f7fa" stroke="${OUTLINE}" stroke-width="2.5"/>
      <rect x="74" y="116" width="10" height="16" rx="3" fill="#66bb6a" stroke="${OUTLINE}" stroke-width="2.2"/>
      <!-- Base step -->
      <rect x="16" y="158" width="88" height="8" rx="3" fill="#0097a7" stroke="${OUTLINE}" stroke-width="3.2"/>
    </svg>`,
    poly_occupied: `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="176" viewBox="0 0 120 176">
      <ellipse cx="60" cy="166" rx="46" ry="9" fill="rgba(78,44,30,0.25)"/>
      <!-- Vent chimney pipe with little green puff -->
      <circle cx="95" cy="6" r="5" fill="#aed581" opacity="0.85"/>
      <rect x="90" y="14" width="10" height="44" rx="4" fill="#90a4ae" stroke="${OUTLINE}" stroke-width="3"/>
      <rect x="87" y="11" width="16" height="7" rx="3" fill="#cfd8dc" stroke="${OUTLINE}" stroke-width="2.5"/>
      <!-- Rounded white plastic roof -->
      <path d="M18,40 Q60,14 102,40 L104,48 L16,48 Z" fill="#e0f7fa" stroke="${OUTLINE}" stroke-width="3.8" stroke-linejoin="round"/>
      <!-- Main cabin body -->
      <rect x="20" y="46" width="80" height="118" rx="6" fill="#4dd0e1" stroke="${OUTLINE}" stroke-width="4"/>
      <!-- POLY sign header -->
      <rect x="27" y="52" width="66" height="18" rx="4" fill="#ffebee" stroke="${OUTLINE}" stroke-width="2.8"/>
      <text x="60" y="65" text-anchor="middle" font-family="Trebuchet MS, sans-serif" font-size="11" font-weight="bold" fill="#c62828">OCUPADO</text>
      <!-- Door frame tightly shut -->
      <rect x="30" y="75" width="60" height="83" rx="4" fill="#26c6da" stroke="${OUTLINE}" stroke-width="3.2"/>
      <line x1="38" y1="84" x2="82" y2="84" stroke="#00838f" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="38" y1="89" x2="82" y2="89" stroke="#00838f" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Lit window & RED occupied lock -->
      <circle cx="60" cy="108" r="9" fill="#fff59d" stroke="${OUTLINE}" stroke-width="2.5"/>
      <rect x="74" y="116" width="10" height="16" rx="3" fill="#ef5350" stroke="${OUTLINE}" stroke-width="2.2"/>
      <!-- Base step -->
      <rect x="16" y="158" width="88" height="8" rx="3" fill="#0097a7" stroke="${OUTLINE}" stroke-width="3.2"/>
    </svg>`,
  };
}

function loadSvgIntoTexture(
  scene: Phaser.Scene,
  key: string,
  svgMarkup: string
): Promise<void> {
  if (scene.textures.exists(key)) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const encoded = encodeURIComponent(svgMarkup);
    img.onload = () => {
      if (!scene.textures.exists(key)) {
        scene.textures.addImage(key, img);
      }
      resolve();
    };
    img.onerror = (err) => reject(err);
    img.src = `data:image/svg+xml;charset=utf-8,${encoded}`;
  });
}

function getAllToppingSubsets(): CakeTopping[][] {
  const subsets: CakeTopping[][] = [[]];
  for (const t of ALL_TOPPINGS) {
    const currentLen = subsets.length;
    for (let i = 0; i < currentLen; i++) {
      subsets.push([...subsets[i], t]);
    }
  }
  return subsets;
}

export async function registerAllSvgTextures(scene: Phaser.Scene): Promise<void> {
  const tasks: Promise<void>[] = [];

  // 1. All 75 cake state textures (unfilled + filled + any topping subset)
  const toppingSubsets = getAllToppingSubsets();
  for (const shape of ALL_SHAPES) {
    const spongeCake: Cake = { shape, toppings: [] };
    tasks.push(
      loadSvgIntoTexture(scene, getCakeTextureKey(spongeCake), buildCakeSvg(spongeCake, 150))
    );

    for (const filling of ALL_FILLINGS) {
      for (const toppings of toppingSubsets) {
        const cake: Cake = { shape, filling, toppings };
        tasks.push(
          loadSvgIntoTexture(scene, getCakeTextureKey(cake), buildCakeSvg(cake, 150))
        );
      }
    }
  }

  // 2. Option button icons
  for (const shape of ALL_SHAPES) {
    tasks.push(loadSvgIntoTexture(scene, `icon_shape_${shape}`, buildShapeIconSvg(shape, 96)));
  }
  for (const filling of ALL_FILLINGS) {
    tasks.push(
      loadSvgIntoTexture(scene, `icon_filling_${filling}`, buildFillingIconSvg(filling, 96))
    );
  }
  for (const topping of ALL_TOPPINGS) {
    tasks.push(
      loadSvgIntoTexture(scene, `icon_topping_${topping}`, buildToppingIconSvg(topping, 96))
    );
  }

  // 3. Utility icons & extra station visuals
  const utils = buildUtilityIconSvgs();
  for (const [key, svg] of Object.entries(utils)) {
    tasks.push(loadSvgIntoTexture(scene, key, svg));
  }

  await Promise.all(tasks);
}
