import {
  Cake,
  CakeFilling,
  CakeShape,
  CakeTopping,
  DesiredCake,
} from './types';

export const BASE_CAKE_PRICE = 15;
export const TOPPING_PRICE = 5;
export const VIP_REWARD_MULTIPLIER = 2;

export const ALBA_SPEED_BY_BOOTS_LEVEL = [330, 430, 530] as const;
export const FILLING_DURATION_BY_ROBOT_LEVEL_MS = [3500, 2450, 1550] as const;
export const TOPPING_DURATION_BY_AI_LEVEL_MS = [2500, 1750, 1100] as const;

export function calculateOrderReward(
  cake: Pick<DesiredCake, 'toppings'>,
  isVip = false
): number {
  const baseReward = BASE_CAKE_PRICE + cake.toppings.length * TOPPING_PRICE;
  return isVip ? baseReward * VIP_REWARD_MULTIPLIER : baseReward;
}

export function getAlbaWalkSpeed(speedBootsLevel: number): number {
  const idx = Math.max(
    0,
    Math.min(ALBA_SPEED_BY_BOOTS_LEVEL.length - 1, Math.floor(speedBootsLevel))
  );
  return ALBA_SPEED_BY_BOOTS_LEVEL[idx];
}

export function getFillingDurationMs(fillingRobotLevel: number): number {
  const idx = Math.max(
    0,
    Math.min(
      FILLING_DURATION_BY_ROBOT_LEVEL_MS.length - 1,
      Math.floor(fillingRobotLevel)
    )
  );
  return FILLING_DURATION_BY_ROBOT_LEVEL_MS[idx];
}

export function getToppingDurationMs(toppingAiLevel: number): number {
  const idx = Math.max(
    0,
    Math.min(TOPPING_DURATION_BY_AI_LEVEL_MS.length - 1, Math.floor(toppingAiLevel))
  );
  return TOPPING_DURATION_BY_AI_LEVEL_MS[idx];
}

export function createBakedBase(shape: CakeShape): Cake {
  return {
    shape,
    toppings: [],
  };
}

export function applyFilling(cake: Cake, filling: CakeFilling): Cake {
  if (cake.filling) {
    throw new Error('La tarta ya tiene relleno.');
  }
  return {
    ...cake,
    filling,
    toppings: [...cake.toppings],
  };
}

export function applyTopping(cake: Cake, topping: CakeTopping): Cake {
  if (!cake.filling) {
    throw new Error('Primero hay que rellenar la tarta antes de decorarla.');
  }
  if (cake.toppings.includes(topping)) {
    return { ...cake, toppings: [...cake.toppings] };
  }
  return {
    ...cake,
    toppings: [...cake.toppings, topping],
  };
}

export function canUseOven(heldCake: Cake | null): boolean {
  return heldCake === null;
}

export function canUseFillingStation(heldCake: Cake | null): boolean {
  return heldCake !== null && heldCake.filling === undefined;
}

export function canUseToppingStation(
  heldCake: Cake | null,
  availableToppingsCount = 3
): boolean {
  if (!heldCake || !heldCake.filling) {
    return false;
  }
  if (availableToppingsCount <= 0) {
    return false;
  }
  return heldCake.toppings.length < availableToppingsCount;
}

export function canDeliverCake(heldCake: Cake | null): boolean {
  return heldCake !== null && heldCake.filling !== undefined;
}

export function cakesMatch(actual: Cake, desired: DesiredCake): boolean {
  if (actual.shape !== desired.shape) {
    return false;
  }
  if (actual.filling !== desired.filling) {
    return false;
  }
  if (actual.toppings.length !== desired.toppings.length) {
    return false;
  }
  const sortedActual = [...actual.toppings].sort();
  const sortedDesired = [...desired.toppings].sort();
  return sortedActual.every((t, idx) => t === sortedDesired[idx]);
}

export function getCakeTextureKey(cake: Cake): string {
  const fillingPart = cake.filling ?? 'sponge';
  const sortedToppings = [...cake.toppings].sort();
  const toppingsPart = sortedToppings.length > 0 ? sortedToppings.join('-') : 'plain';
  return `cake_${cake.shape}_${fillingPart}_${toppingsPart}`;
}
