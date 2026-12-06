import { describe, expect, it } from 'vitest';
import {
  applyFilling,
  applyTopping,
  BASE_CAKE_PRICE,
  cakesMatch,
  calculateOrderReward,
  canDeliverCake,
  canUseFillingStation,
  canUseOven,
  canUseToppingStation,
  createBakedBase,
  TOPPING_PRICE,
} from '../CakeLogic';
import { GameStateManager, StorageLike } from '../GameState';
import { generateLevelOrders, getLevelDefinition } from '../LevelConfig';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('CakeLogic', () => {
  it('follows valid station progression from oven -> filling -> topping -> delivery', () => {
    expect(canUseOven(null)).toBe(true);
    expect(canUseFillingStation(null)).toBe(false);
    expect(canDeliverCake(null)).toBe(false);

    const base = createBakedBase('star');
    expect(canUseOven(base)).toBe(false);
    expect(canUseFillingStation(base)).toBe(true);
    expect(canUseToppingStation(base)).toBe(false);
    expect(canDeliverCake(base)).toBe(false);

    const filled = applyFilling(base, 'chocolate');
    expect(canUseFillingStation(filled)).toBe(false);
    expect(canUseToppingStation(filled)).toBe(true);
    expect(canDeliverCake(filled)).toBe(true);

    const decorated = applyTopping(applyTopping(filled, 'strawberries'), 'candle');
    expect(decorated.toppings).toEqual(['strawberries', 'candle']);
  });

  it('matches cakes regardless of the order toppings were added', () => {
    const cake = applyTopping(
      applyTopping(applyFilling(createBakedBase('circle'), 'custard'), 'sprinkles'),
      'candle'
    );

    expect(
      cakesMatch(cake, {
        shape: 'circle',
        filling: 'custard',
        toppings: ['candle', 'sprinkles'],
      })
    ).toBe(true);

    expect(
      cakesMatch(cake, {
        shape: 'circle',
        filling: 'custard',
        toppings: ['candle'],
      })
    ).toBe(false);

    expect(
      cakesMatch(cake, {
        shape: 'square',
        filling: 'custard',
        toppings: ['candle', 'sprinkles'],
      })
    ).toBe(false);
  });

  it('calculates order reward from base + optional toppings', () => {
    expect(calculateOrderReward({ toppings: [] })).toBe(BASE_CAKE_PRICE);
    expect(calculateOrderReward({ toppings: ['candle', 'strawberries'] })).toBe(
      BASE_CAKE_PRICE + 2 * TOPPING_PRICE
    );
  });
});

describe('LevelConfig', () => {
  it('respects unlocked ingredients and topping limits across all 5 levels', () => {
    for (let lvl = 1; lvl <= 5; lvl++) {
      const def = getLevelDefinition(lvl);
      const orders = generateLevelOrders(lvl);
      expect(orders).toHaveLength(def.totalCustomers);

      for (const order of orders) {
        expect(def.allowedShapes).toContain(order.desiredCake.shape);
        expect(def.allowedFillings).toContain(order.desiredCake.filling);
        expect(order.desiredCake.toppings.length).toBeGreaterThanOrEqual(def.minToppings);
        expect(order.desiredCake.toppings.length).toBeLessThanOrEqual(def.maxToppings);
        for (const t of order.desiredCake.toppings) {
          expect(def.allowedToppings).toContain(t);
        }
      }
    }
  });
});

describe('GameStateManager', () => {
  it('earns enough coins in Level 1 to purchase a parallel oven at Level 2 start and persists state', () => {
    const storage = new MemoryStorage();
    const manager = new GameStateManager(storage);

    const lvl1Orders = generateLevelOrders(1);
    for (const order of lvl1Orders) {
      manager.recordOrderCompleted(order.rewardCoins);
    }

    expect(manager.coins).toBe(60);
    const result = manager.advanceAfterLevelComplete();
    expect(result.finishedAllLevels).toBe(false);
    expect(manager.currentLevel).toBe(2);

    expect(manager.canBuyUpgrade('oven')).toBe(true);
    expect(manager.buyUpgrade('oven')).toBe(true);
    expect(manager.stations.oven).toBe(2);
    expect(manager.coins).toBe(20);

    // Reload from storage and verify persistence
    const reloaded = new GameStateManager(storage);
    expect(reloaded.currentLevel).toBe(2);
    expect(reloaded.stations.oven).toBe(2);
    expect(reloaded.coins).toBe(20);
  });
});
