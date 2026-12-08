import { calculateOrderReward } from './CakeLogic';
import {
  CagonDialogue,
  CakeTopping,
  CustomerKind,
  CustomerOrder,
  HelperUpgradeType,
  LevelDefinition,
  UpgradeStationType,
} from './types';

export const STATION_TIMINGS_MS = {
  oven: 4500,
  filling: 3500,
  topping: 2500,
} as const;

export interface StationUpgradeMeta {
  type: UpgradeStationType;
  name: string;
  description: string;
  maxCount: number;
  /** Cost indexed by current owned count (e.g. index 1 = cost for 2nd station) */
  costsByOwnedCount: Record<number, number>;
}

export interface HelperUpgradeMeta {
  type: HelperUpgradeType;
  name: string;
  description: string;
  maxLevel: number;
  /** Cost indexed by current owned level (0 = cost for lvl 1, 1 = cost for lvl 2) */
  costsByCurrentLevel: Record<number, number>;
}

export const STATION_UPGRADES: Record<UpgradeStationType, StationUpgradeMeta> = {
  oven: {
    type: 'oven',
    name: 'Horno Pastelero',
    description: 'Hornea bizcochos circulares, cuadrados o de estrella en paralelo.',
    maxCount: 3,
    costsByOwnedCount: {
      1: 40,
      2: 80,
    },
  },
  filling: {
    type: 'filling',
    name: 'Estación de Relleno',
    description: 'Rellena varias tartas a la vez con crema, nata o chocolate.',
    maxCount: 3,
    costsByOwnedCount: {
      1: 45,
      2: 85,
    },
  },
  topping: {
    type: 'topping',
    name: 'Mesa de Decoración',
    description: 'Añade velas, chispitas y fresas frescas sin esperar cola.',
    maxCount: 2,
    costsByOwnedCount: {
      1: 50,
    },
  },
};

export const HELPER_UPGRADES: Record<HelperUpgradeType, HelperUpgradeMeta> = {
  speedBoots: {
    type: 'speedBoots',
    name: 'Botas de Velocidad',
    description: 'Zapatillas mágicas para que Alba corra más rápido por la tienda.',
    maxLevel: 2,
    costsByCurrentLevel: {
      0: 35,
      1: 70,
    },
  },
  fillingRobot: {
    type: 'fillingRobot',
    name: 'Robot de Relleno',
    description: 'Brazo robótico pastelero que acelera la estación de relleno.',
    maxLevel: 2,
    costsByCurrentLevel: {
      0: 45,
      1: 85,
    },
  },
  toppingAi: {
    type: 'toppingAi',
    name: 'Ayudante IA Decorador',
    description: 'IA repostera que coloca velas, chispitas y fresas a toda velocidad.',
    maxLevel: 2,
    costsByCurrentLevel: {
      0: 50,
      1: 90,
    },
  },
};

export const CAGON_DIALOGUES: CagonDialogue[] = [
  {
    id: 'wash_hands',
    lines: [
      { speaker: 'alba', text: '¡Espero que te hayas lavado las manos!' },
      { speaker: 'customer', text: 'Claaaaaaaaaro...' },
    ],
  },
  {
    id: 'toilet_paper',
    lines: [
      { speaker: 'customer', text: '¿Tienes papel higiénico?' },
      { speaker: 'alba', text: '¿Papel higiénico o pasteles?' },
      { speaker: 'customer', text: 'Emmmm...' },
    ],
  },
  {
    id: 'earthquake_oven',
    lines: [
      { speaker: 'customer', text: '¡Uf, menos mal que tenéis Poly! ¡Casi exploto!' },
      { speaker: 'alba', text: '¡Con razón ha temblado hasta el horno!' },
      { speaker: 'customer', text: 'Jejeje, perdón...' },
    ],
  },
  {
    id: 'green_cloud',
    lines: [
      { speaker: 'alba', text: 'Oye... ¿esa nubecilla verde salía del Poly?' },
      { speaker: 'customer', text: '¡Ha sido un duende culón, yo no!' },
    ],
  },
  {
    id: 'room_for_cake',
    lines: [
      { speaker: 'customer', text: '¡Ya he hecho hueco en la barriga para la tarta!' },
      { speaker: 'alba', text: '¡Mientras no me pidas pastel de caca, todo bien!' },
      { speaker: 'customer', text: '¡Jajaja, solo de pastelera!' },
    ],
  },
  {
    id: 'dont_enter',
    lines: [
      { speaker: 'customer', text: '¡Consejo de amigo: no entres al Poly en un rato!' },
      { speaker: 'alba', text: '¡Menos mal que aquí huele a bizcocho recién hecho!' },
    ],
  },
];

export const LEVELS: LevelDefinition[] = [
  {
    level: 1,
    title: 'Día 1: ¡Bienvenida a la Pastelería!',
    subtitle: 'Aprende a hornear formas básicas y rellenarlas con nata o chocolate.',
    totalCustomers: 4,
    spawnIntervalMs: 10000,
    allowedShapes: ['circle', 'square'],
    allowedFillings: ['cream', 'chocolate'],
    allowedToppings: [],
    minToppings: 0,
    maxToppings: 0,
    toppingProbability: 0,
    vipCount: 0,
    vipTimeLimitMs: 0,
  },
  {
    level: 2,
    title: 'Día 2: Tartas de Cumpleaños y Clientes VIP',
    subtitle: '¡Nuevos moldes de estrella, crema, velas y primeros clientes VIP!',
    totalCustomers: 6,
    spawnIntervalMs: 9000,
    allowedShapes: ['circle', 'square', 'star'],
    allowedFillings: ['custard', 'cream', 'chocolate'],
    allowedToppings: ['candle'],
    minToppings: 0,
    maxToppings: 1,
    toppingProbability: 0.65,
    vipCount: 1,
    vipTimeLimitMs: 26000,
  },
  {
    level: 3,
    title: 'Día 3: Lluvia de Chispitas',
    subtitle: 'Los clientes piden chispitas de colores. ¡Atiende rápido a los VIP!',
    totalCustomers: 7,
    spawnIntervalMs: 8000,
    allowedShapes: ['circle', 'square', 'star'],
    allowedFillings: ['custard', 'cream', 'chocolate'],
    allowedToppings: ['candle', 'sprinkles'],
    minToppings: 0,
    maxToppings: 1,
    toppingProbability: 0.75,
    vipCount: 2,
    vipTimeLimitMs: 25000,
  },
  {
    level: 4,
    title: 'Día 4: Fresas Recién Traídas',
    subtitle: 'Se desbloquean las fresas frescas y pedidos con hasta dos decoraciones.',
    totalCustomers: 9,
    spawnIntervalMs: 7500,
    allowedShapes: ['circle', 'square', 'star'],
    allowedFillings: ['custard', 'cream', 'chocolate'],
    allowedToppings: ['candle', 'sprinkles', 'strawberries'],
    minToppings: 0,
    maxToppings: 2,
    toppingProbability: 0.85,
    vipCount: 2,
    vipTimeLimitMs: 24000,
  },
  {
    level: 5,
    title: 'Día 5: La Gran Fiesta del Barrio',
    subtitle: '¡Todo el vecindario quiere las tartas especiales de Alba!',
    totalCustomers: 12,
    spawnIntervalMs: 6500,
    allowedShapes: ['circle', 'square', 'star'],
    allowedFillings: ['custard', 'cream', 'chocolate'],
    allowedToppings: ['candle', 'sprinkles', 'strawberries'],
    minToppings: 1,
    maxToppings: 2,
    toppingProbability: 1.0,
    vipCount: 3,
    vipTimeLimitMs: 23000,
  },
];

export function getLevelDefinition(levelNumber: number): LevelDefinition {
  const clamped = Math.max(1, Math.min(LEVELS.length, levelNumber));
  return LEVELS[clamped - 1];
}

function pickRandom<T>(items: T[], rng: () => number): T {
  const index = Math.min(items.length - 1, Math.floor(rng() * items.length));
  return items[index];
}

export function pickCagonDialogue(rng: () => number = Math.random): CagonDialogue {
  return pickRandom(CAGON_DIALOGUES, rng);
}

function pickUniqueToppings(
  allowed: CakeTopping[],
  count: number,
  rng: () => number
): CakeTopping[] {
  const pool = [...allowed];
  const chosen: CakeTopping[] = [];
  const target = Math.min(count, pool.length);
  for (let i = 0; i < target; i++) {
    const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    chosen.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return chosen.sort();
}

export function generateLevelOrders(
  levelNumber: number,
  rng: () => number = Math.random
): CustomerOrder[] {
  const def = getLevelDefinition(levelNumber);

  // Pick exactly 1 random index for the "cagon" customer in every level
  const cagonIndex = Math.min(
    def.totalCustomers - 1,
    Math.floor(rng() * def.totalCustomers)
  );

  // Pick VIP indices from remaining slots (only from Level 2+ as configured)
  const vipIndices = new Set<number>();
  if (def.level >= 2 && def.vipCount > 0) {
    const candidates: number[] = [];
    for (let i = 0; i < def.totalCustomers; i++) {
      if (i !== cagonIndex) {
        candidates.push(i);
      }
    }
    const targetVips = Math.min(def.vipCount, candidates.length);
    for (let v = 0; v < targetVips; v++) {
      const pickIdx = Math.min(
        candidates.length - 1,
        Math.floor(rng() * candidates.length)
      );
      vipIndices.add(candidates[pickIdx]);
      candidates.splice(pickIdx, 1);
    }
  }

  const orders: CustomerOrder[] = [];

  for (let i = 0; i < def.totalCustomers; i++) {
    const shape = pickRandom(def.allowedShapes, rng);
    const filling = pickRandom(def.allowedFillings, rng);

    let toppingCount = 0;
    if (def.allowedToppings.length > 0 && def.maxToppings > 0) {
      if (def.minToppings > 0) {
        const span = def.maxToppings - def.minToppings + 1;
        toppingCount = def.minToppings + Math.floor(rng() * span);
      } else if (rng() < def.toppingProbability) {
        toppingCount = 1 + Math.floor(rng() * def.maxToppings);
      }
    }

    const toppings = pickUniqueToppings(def.allowedToppings, toppingCount, rng);
    const desiredCake = { shape, filling, toppings };
    const customerVariant = (((i + Math.floor(rng() * 4)) % 4) + 1) as 1 | 2 | 3 | 4;

    const kind: CustomerKind =
      i === cagonIndex ? 'cagon' : vipIndices.has(i) ? 'vip' : 'normal';
    const isVip = kind === 'vip';

    orders.push({
      id: `lvl${def.level}_order_${i + 1}`,
      customerVariant,
      kind,
      desiredCake,
      rewardCoins: calculateOrderReward(desiredCake, isVip),
      vipTimeLimitMs: isVip ? def.vipTimeLimitMs : undefined,
    });
  }

  return orders;
}
