import { HELPER_UPGRADES, LEVELS, STATION_UPGRADES } from './LevelConfig';
import {
  HelperUpgradeLevels,
  HelperUpgradeType,
  SaveData,
  StationCounts,
  UpgradeStationType,
} from './types';

const STORAGE_KEY = 'alba_cake_shop_save_v1';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class GameStateManager {
  private state: SaveData;
  private storage: StorageLike | null;

  constructor(storage?: StorageLike | null) {
    this.storage =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined' && window.localStorage
          ? window.localStorage
          : null;
    this.state = this.loadFromStorage() ?? this.createDefaultState();
  }

  private createDefaultState(): SaveData {
    return {
      currentLevel: 1,
      coins: 0,
      stations: {
        oven: 1,
        filling: 1,
        topping: 1,
      },
      upgrades: {
        speedBoots: 0,
        fillingRobot: 0,
        toppingAi: 0,
      },
      totalCakesSold: 0,
      completedGame: false,
    };
  }

  private loadFromStorage(): SaveData | null {
    if (!this.storage) return null;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      if (
        typeof parsed.currentLevel === 'number' &&
        typeof parsed.coins === 'number' &&
        parsed.stations
      ) {
        return {
          currentLevel: Math.max(1, Math.min(LEVELS.length, parsed.currentLevel)),
          coins: Math.max(0, parsed.coins),
          stations: {
            oven: Math.max(1, Math.min(3, parsed.stations.oven ?? 1)),
            filling: Math.max(1, Math.min(3, parsed.stations.filling ?? 1)),
            topping: Math.max(1, Math.min(2, parsed.stations.topping ?? 1)),
          },
          upgrades: {
            speedBoots: Math.max(0, Math.min(2, parsed.upgrades?.speedBoots ?? 0)),
            fillingRobot: Math.max(
              0,
              Math.min(2, parsed.upgrades?.fillingRobot ?? 0)
            ),
            toppingAi: Math.max(0, Math.min(2, parsed.upgrades?.toppingAi ?? 0)),
          },
          totalCakesSold: Math.max(0, parsed.totalCakesSold ?? 0),
          completedGame: Boolean(parsed.completedGame),
        };
      }
    } catch {
      return null;
    }
    return null;
  }

  public save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota issues
    }
  }

  public resetNewGame(): void {
    this.state = this.createDefaultState();
    this.save();
  }

  public get snapshot(): Readonly<SaveData> {
    return {
      ...this.state,
      stations: { ...this.state.stations },
      upgrades: { ...this.state.upgrades },
    };
  }

  public get currentLevel(): number {
    return this.state.currentLevel;
  }

  public get coins(): number {
    return this.state.coins;
  }

  public get stations(): Readonly<StationCounts> {
    return { ...this.state.stations };
  }

  public get upgrades(): Readonly<HelperUpgradeLevels> {
    return { ...this.state.upgrades };
  }

  public get totalCakesSold(): number {
    return this.state.totalCakesSold;
  }

  public get completedGame(): boolean {
    return this.state.completedGame;
  }

  public hasSavedProgress(): boolean {
    return (
      this.state.currentLevel > 1 ||
      this.state.coins > 0 ||
      this.state.totalCakesSold > 0
    );
  }

  public recordOrderCompleted(rewardCoins: number): void {
    this.state.coins += rewardCoins;
    this.state.totalCakesSold += 1;
    this.save();
  }

  public advanceAfterLevelComplete(): { finishedAllLevels: boolean; nextLevel: number } {
    if (this.state.currentLevel >= LEVELS.length) {
      this.state.completedGame = true;
      this.save();
      return { finishedAllLevels: true, nextLevel: LEVELS.length };
    }
    this.state.currentLevel += 1;
    this.save();
    return { finishedAllLevels: false, nextLevel: this.state.currentLevel };
  }

  public setLevelForReplay(level: number): void {
    this.state.currentLevel = Math.max(1, Math.min(LEVELS.length, level));
    this.save();
  }

  public getUpgradeCost(type: UpgradeStationType): number | null {
    const meta = STATION_UPGRADES[type];
    const owned = this.state.stations[type];
    if (owned >= meta.maxCount) {
      return null;
    }
    return meta.costsByOwnedCount[owned] ?? null;
  }

  public canBuyUpgrade(type: UpgradeStationType): boolean {
    const cost = this.getUpgradeCost(type);
    return cost !== null && this.state.coins >= cost;
  }

  public buyUpgrade(type: UpgradeStationType): boolean {
    const cost = this.getUpgradeCost(type);
    if (cost === null || this.state.coins < cost) {
      return false;
    }
    this.state.coins -= cost;
    this.state.stations[type] += 1;
    this.save();
    return true;
  }

  public getHelperUpgradeCost(type: HelperUpgradeType): number | null {
    const meta = HELPER_UPGRADES[type];
    const level = this.state.upgrades[type];
    if (level >= meta.maxLevel) {
      return null;
    }
    return meta.costsByCurrentLevel[level] ?? null;
  }

  public canBuyHelperUpgrade(type: HelperUpgradeType): boolean {
    const cost = this.getHelperUpgradeCost(type);
    return cost !== null && this.state.coins >= cost;
  }

  public buyHelperUpgrade(type: HelperUpgradeType): boolean {
    const cost = this.getHelperUpgradeCost(type);
    if (cost === null || this.state.coins < cost) {
      return false;
    }
    this.state.coins -= cost;
    this.state.upgrades[type] += 1;
    this.save();
    return true;
  }
}

export const gameState = new GameStateManager();
