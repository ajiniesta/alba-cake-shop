import {
  Cake,
  CakeFilling,
  CakeShape,
  CakeTopping,
  DesiredCake,
} from './types';

export const BASE_CAKE_PRICE = 15;
export const TOPPING_PRICE = 5;

export function calculateOrderReward(cake: Pick<DesiredCake, 'toppings'>): number {
  return BASE_CAKE_PRICE + cake.toppings.length * TOPPING_PRICE;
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
