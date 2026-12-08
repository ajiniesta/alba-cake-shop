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
  getAlbaWalkSpeed,
  getFillingDurationMs,
  getToppingDurationMs,
  TOPPING_PRICE,
  VIP_REWARD_MULTIPLIER,
} from '../CakeLogic';
import { GameStateManager, StorageLike } from '../GameState';
import {
  CAGON_DIALOGUES,
  generateLevelOrders,
  getLevelDefinition,
  pickCagonDialogue,
} from '../LevelConfig';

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

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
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

  it('calculates normal and VIP double order rewards accurately', () => {
    expect(calculateOrderReward({ toppings: [] }, false)).toBe(BASE_CAKE_PRICE);
    expect(calculateOrderReward({ toppings: ['candle', 'strawberries'] }, false)).toBe(
      BASE_CAKE_PRICE + 2 * TOPPING_PRICE
    );
    expect(calculateOrderReward({ toppings: ['candle'] }, true)).toBe(
      (BASE_CAKE_PRICE + TOPPING_PRICE) * VIP_REWARD_MULTIPLIER
    );
  });

  it('scales walk speed and station timings with 2-level helper upgrades', () => {
    expect(getAlbaWalkSpeed(0)).toBeLessThan(getAlbaWalkSpeed(1));
    expect(getAlbaWalkSpeed(1)).toBeLessThan(getAlbaWalkSpeed(2));
    expect(getAlbaWalkSpeed(99)).toBe(getAlbaWalkSpeed(2));

    expect(getFillingDurationMs(0)).toBeGreaterThan(getFillingDurationMs(1));
    expect(getFillingDurationMs(1)).toBeGreaterThan(getFillingDurationMs(2));

    expect(getToppingDurationMs(0)).toBeGreaterThan(getToppingDurationMs(1));
    expect(getToppingDurationMs(1)).toBeGreaterThan(getToppingDurationMs(2));
  });
});

describe('LevelConfig & Special Customers', () => {
  it('respects unlocked ingredients, VIP rules (Level 2+), and exactly 1 random cagon per level', () => {
    for (let lvl = 1; lvl <= 5; lvl++) {
      const def = getLevelDefinition(lvl);
      const rng = createSeededRng(100 + lvl * 37);
      const orders = generateLevelOrders(lvl, rng);
      expect(orders).toHaveLength(def.totalCustomers);

      const cagonOrders = orders.filter((o) => o.kind === 'cagon');
      const vipOrders = orders.filter((o) => o.kind === 'vip');

      expect(cagonOrders).toHaveLength(1);

      if (lvl === 1) {
        expect(vipOrders).toHaveLength(0);
      } else {
        expect(vipOrders).toHaveLength(def.vipCount);
        for (const vip of vipOrders) {
          expect(vip.vipTimeLimitMs).toBe(def.vipTimeLimitMs);
          expect(vip.rewardCoins).toBe(
            calculateOrderReward(vip.desiredCake, true)
          );
        }
      }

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

  it('randomizes cagon customer position across different seeds and validates kid-friendly poop dialogues', () => {
    const seenPositions = new Set<number>();
    for (let s = 1; s <= 25; s++) {
      const orders = generateLevelOrders(3, createSeededRng(s * 977));
      const idx = orders.findIndex((o) => o.kind === 'cagon');
      expect(idx).toBeGreaterThanOrEqual(0);
      seenPositions.add(idx);
    }
    expect(seenPositions.size).toBeGreaterThan(1);

    expect(CAGON_DIALOGUES.length).toBeGreaterThanOrEqual(4);
    const allTexts = CAGON_DIALOGUES.flatMap((d) => d.lines.map((l) => l.text)).join(' ');
    expect(allTexts).toContain('lavado las manos');
    expect(allTexts).toContain('papel higiénico');

    const picked = pickCagonDialogue(() => 0.1);
    expect(picked.lines.length).toBeGreaterThanOrEqual(2);
  });
});

describe('GameStateManager', () => {
  it('earns enough coins in Level 1 to purchase upgrades and persists both stations and 2-level helpers', () => {
    const storage = new MemoryStorage();
    const manager = new GameStateManager(storage);

    const lvl1Orders = generateLevelOrders(1, createSeededRng(42));
    for (const order of lvl1Orders) {
      manager.recordOrderCompleted(order.rewardCoins);
    }

    expect(manager.coins).toBe(60);
    const result = manager.advanceAfterLevelComplete();
    expect(result.finishedAllLevels).toBe(false);
    expect(manager.currentLevel).toBe(2);

    // Buy Speed Boots Level 1 (35 coins)
    expect(manager.getHelperUpgradeCost('speedBoots')).toBe(35);
    expect(manager.canBuyHelperUpgrade('speedBoots')).toBe(true);
    expect(manager.buyHelperUpgrade('speedBoots')).toBe(true);
    expect(manager.upgrades.speedBoots).toBe(1);
    expect(manager.coins).toBe(25);

    // Add coins to test Level 2 cap on helper upgrades
    manager.recordOrderCompleted(300);
    expect(manager.getHelperUpgradeCost('speedBoots')).toBe(70);
    expect(manager.buyHelperUpgrade('speedBoots')).toBe(true);
    expect(manager.upgrades.speedBoots).toBe(2);
    expect(manager.getHelperUpgradeCost('speedBoots')).toBeNull();
    expect(manager.buyHelperUpgrade('speedBoots')).toBe(false);

    expect(manager.buyHelperUpgrade('fillingRobot')).toBe(true);
    expect(manager.buyHelperUpgrade('toppingAi')).toBe(true);
    expect(manager.buyUpgrade('oven')).toBe(true);

    // Reload from storage and verify persistence
    const reloaded = new GameStateManager(storage);
    expect(reloaded.currentLevel).toBe(2);
    expect(reloaded.stations.oven).toBe(2);
    expect(reloaded.upgrades.speedBoots).toBe(2);
    expect(reloaded.upgrades.fillingRobot).toBe(1);
    expect(reloaded.upgrades.toppingAi).toBe(1);
  });

  it('loads legacy save data without upgrades field seamlessly with 0 defaults', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'alba_cake_shop_save_v1',
      JSON.stringify({
        currentLevel: 3,
        coins: 95,
        stations: { oven: 2, filling: 1, topping: 1 },
        totalCakesSold: 10,
        completedGame: false,
      })
    );

    const loaded = new GameStateManager(storage);
    expect(loaded.currentLevel).toBe(3);
    expect(loaded.coins).toBe(95);
    expect(loaded.upgrades).toEqual({
      speedBoots: 0,
      fillingRobot: 0,
      toppingAi: 0,
    });
  });
});
