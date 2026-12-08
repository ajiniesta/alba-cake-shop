export type CakeShape = 'circle' | 'square' | 'star';
export type CakeFilling = 'custard' | 'cream' | 'chocolate';
export type CakeTopping = 'candle' | 'sprinkles' | 'strawberries';

export type UpgradeStationType = 'oven' | 'filling' | 'topping';
export type HelperUpgradeType = 'speedBoots' | 'fillingRobot' | 'toppingAi';
export type ShopItemType = UpgradeStationType | HelperUpgradeType;

export type CustomerKind = 'normal' | 'vip' | 'cagon';

export interface Cake {
  shape: CakeShape;
  filling?: CakeFilling;
  toppings: CakeTopping[];
}

export interface DesiredCake {
  shape: CakeShape;
  filling: CakeFilling;
  toppings: CakeTopping[];
}

export interface CustomerOrder {
  id: string;
  customerVariant: 1 | 2 | 3 | 4;
  kind: CustomerKind;
  desiredCake: DesiredCake;
  rewardCoins: number;
  vipTimeLimitMs?: number;
}

export interface StationCounts {
  oven: number;
  filling: number;
  topping: number;
}

export interface HelperUpgradeLevels {
  speedBoots: number;
  fillingRobot: number;
  toppingAi: number;
}

export interface DialogueLine {
  speaker: 'alba' | 'customer';
  text: string;
}

export interface CagonDialogue {
  id: string;
  lines: DialogueLine[];
}

export interface LevelDefinition {
  level: number;
  title: string;
  subtitle: string;
  totalCustomers: number;
  spawnIntervalMs: number;
  allowedShapes: CakeShape[];
  allowedFillings: CakeFilling[];
  allowedToppings: CakeTopping[];
  minToppings: number;
  maxToppings: number;
  toppingProbability: number;
  vipCount: number;
  vipTimeLimitMs: number;
}

export interface SaveData {
  currentLevel: number;
  coins: number;
  stations: StationCounts;
  upgrades: HelperUpgradeLevels;
  totalCakesSold: number;
  completedGame: boolean;
}

export const SHAPE_LABELS: Record<CakeShape, string> = {
  circle: 'Circular',
  square: 'Cuadrada',
  star: 'Estrella',
};

export const FILLING_LABELS: Record<CakeFilling, string> = {
  custard: 'Crema',
  cream: 'Nata',
  chocolate: 'Chocolate',
};

export const TOPPING_LABELS: Record<CakeTopping, string> = {
  candle: 'Vela',
  sprinkles: 'Chispitas',
  strawberries: 'Fresas',
};

export const ALL_SHAPES: CakeShape[] = ['circle', 'square', 'star'];
export const ALL_FILLINGS: CakeFilling[] = ['custard', 'cream', 'chocolate'];
export const ALL_TOPPINGS: CakeTopping[] = ['candle', 'sprinkles', 'strawberries'];
