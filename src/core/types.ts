export type CakeShape = 'circle' | 'square' | 'star';
export type CakeFilling = 'custard' | 'cream' | 'chocolate';
export type CakeTopping = 'candle' | 'sprinkles' | 'strawberries';

export type UpgradeStationType = 'oven' | 'filling' | 'topping';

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
  desiredCake: DesiredCake;
  rewardCoins: number;
}

export interface StationCounts {
  oven: number;
  filling: number;
  topping: number;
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
}

export interface SaveData {
  currentLevel: number;
  coins: number;
  stations: StationCounts;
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
