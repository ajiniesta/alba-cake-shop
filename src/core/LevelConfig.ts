import { calculateOrderReward } from './CakeLogic';
import {
  CakeTopping,
  CustomerOrder,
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
  },
  {
    level: 2,
    title: 'Día 2: Tartas de Cumpleaños',
    subtitle: '¡Nuevos moldes de estrella, crema pastelera y velas de cumpleaños!',
    totalCustomers: 6,
    spawnIntervalMs: 9000,
    allowedShapes: ['circle', 'square', 'star'],
    allowedFillings: ['custard', 'cream', 'chocolate'],
    allowedToppings: ['candle'],
    minToppings: 0,
    maxToppings: 1,
    toppingProbability: 0.65,
  },
  {
    level: 3,
    title: 'Día 3: Lluvia de Chispitas',
    subtitle: 'Los clientes piden chispitas de colores. ¡Aprovecha varias estaciones!',
    totalCustomers: 7,
    spawnIntervalMs: 8000,
    allowedShapes: ['circle', 'square', 'star'],
    allowedFillings: ['custard', 'cream', 'chocolate'],
    allowedToppings: ['candle', 'sprinkles'],
    minToppings: 0,
    maxToppings: 1,
    toppingProbability: 0.75,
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

    orders.push({
      id: `lvl${def.level}_order_${i + 1}`,
      customerVariant,
      desiredCake,
      rewardCoins: calculateOrderReward(desiredCake),
    });
  }

  return orders;
}
