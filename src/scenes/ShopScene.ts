import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';
import { gameState } from '../core/GameState';
import {
  getLevelDefinition,
  HELPER_UPGRADES,
  STATION_UPGRADES,
} from '../core/LevelConfig';
import { HelperUpgradeType, UpgradeStationType } from '../core/types';

interface ShopCardDescriptor {
  title: string;
  description: string;
  iconKey: string;
  iconScale: number;
  owned: number;
  max: number;
  progressPrefix: string;
  cost: number | null;
  canBuy: boolean;
  buyLabel: string;
  cardFill: number;
  cardStroke: number;
  onBuy: () => boolean;
}

export class ShopScene extends Phaser.Scene {
  constructor() {
    super({ key: 'ShopScene' });
  }

  public create(): void {
    this.renderShop();
  }

  private renderShop(): void {
    this.children.removeAll(true);
    const { width, height } = this.scale;
    const lvlDef = getLevelDefinition(gameState.currentLevel);

    this.add.image(width / 2, height / 2, 'bakery_bg');
    this.add.rectangle(width / 2, height / 2, width, height, 0x3b1f14, 0.35);

    // Main store panel
    this.add
      .rectangle(width / 2, height / 2, 1160, 652, 0xfffaf6, 0.98)
      .setStrokeStyle(4.5, 0x5d3a29);

    // Header
    this.add
      .text(width / 2 - 135, 68, '🛒 Tienda de Mejoras de Alba', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '29px',
        fontStyle: 'bold',
        color: '#4e2c1e',
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2 - 135,
        102,
        'Equipa tu pastelería con más estaciones y ayudantes antes de pasar al siguiente día.',
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '15px',
          color: '#6d4c41',
        }
      )
      .setOrigin(0.5);

    // Coins pill top-right
    this.add
      .rectangle(1055, 82, 215, 54, 0xfff3bf)
      .setStrokeStyle(3.5, 0xe09f3e);
    this.add.image(976, 82, 'ui_coin').setScale(0.56);
    this.add
      .text(1072, 82, `${gameState.coins} monedas`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#6b4200',
      })
      .setOrigin(0.5);

    // Build 6 cards: Row 1 = Parallel Stations, Row 2 = Speed & Automation Upgrades
    const stationTypes: UpgradeStationType[] = ['oven', 'filling', 'topping'];
    const stationSprites: Record<UpgradeStationType, string> = {
      oven: 'oven',
      filling: 'station_filling',
      topping: 'station_topping',
    };

    const helperTypes: HelperUpgradeType[] = [
      'speedBoots',
      'fillingRobot',
      'toppingAi',
    ];
    const helperSprites: Record<HelperUpgradeType, string> = {
      speedBoots: 'upgrade_speed_boots',
      fillingRobot: 'upgrade_filling_robot',
      toppingAi: 'upgrade_topping_ai',
    };

    const cards: ShopCardDescriptor[] = [
      ...stationTypes.map((type): ShopCardDescriptor => {
        const meta = STATION_UPGRADES[type];
        const owned = gameState.stations[type];
        const cost = gameState.getUpgradeCost(type);
        const canBuy = gameState.canBuyUpgrade(type);
        return {
          title: meta.name,
          description: meta.description,
          iconKey: stationSprites[type],
          iconScale: 0.48,
          owned,
          max: meta.maxCount,
          progressPrefix: 'En cocina',
          cost,
          canBuy,
          buyLabel: cost !== null ? `➕ Comprar (+1) · ${cost} 🪙` : '',
          cardFill: 0xfff4f8,
          cardStroke: 0xd89cb0,
          onBuy: () => gameState.buyUpgrade(type),
        };
      }),
      ...helperTypes.map((type): ShopCardDescriptor => {
        const meta = HELPER_UPGRADES[type];
        const level = gameState.upgrades[type];
        const cost = gameState.getHelperUpgradeCost(type);
        const canBuy = gameState.canBuyHelperUpgrade(type);
        return {
          title: meta.name,
          description: meta.description,
          iconKey: helperSprites[type],
          iconScale: 0.7,
          owned: level,
          max: meta.maxLevel,
          progressPrefix: 'Nivel',
          cost,
          canBuy,
          buyLabel: cost !== null ? `⚡ Mejorar (Nv.${level + 1}) · ${cost} 🪙` : '',
          cardFill: 0xf4fbff,
          cardStroke: 0x8ec5db,
          onBuy: () => gameState.buyHelperUpgrade(type),
        };
      }),
    ];

    const colXs = [272, 640, 1008];
    const rowYs = [234, 448];

    cards.forEach((card, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const cx = colXs[col];
      const cy = rowYs[row];
      this.renderCard(cx, cy, card);
    });

    // Next day info + Advance to next day button (no "Día X" wording)
    this.add
      .text(
        405,
        620,
        `Novedades del siguiente día:\n${lvlDef.subtitle}`,
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#5d3a29',
          align: 'center',
          wordWrap: { width: 610 },
        }
      )
      .setOrigin(0.5);

    const startBtn = this.add
      .rectangle(955, 620, 365, 58, 0xff7096)
      .setStrokeStyle(3.5, 0x4e2c1e)
      .setInteractive({ useHandCursor: true });
    const startTxt = this.add
      .text(955, 620, '🍰 ¡Pasar al siguiente día! ▶', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#5d2336',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    startBtn.on('pointerover', () => {
      startBtn.setScale(1.03);
      startTxt.setScale(1.03);
    });
    startBtn.on('pointerout', () => {
      startBtn.setScale(1);
      startTxt.setScale(1);
    });
    startBtn.on('pointerdown', () => {
      soundManager.playClick();
      this.scene.start('GameScene');
    });
  }

  private renderCard(cx: number, cy: number, card: ShopCardDescriptor): void {
    const cw = 340;
    const ch = 198;

    this.add.rectangle(cx + 4, cy + 5, cw, ch, 0x3b1f14, 0.13);
    this.add
      .rectangle(cx, cy, cw, ch, card.cardFill)
      .setStrokeStyle(3, card.cardStroke);

    // Left icon medallion
    this.add
      .circle(cx - 112, cy - 24, 44, 0xffffff, 0.9)
      .setStrokeStyle(2, card.cardStroke);
    this.add
      .image(cx - 112, cy - 24, card.iconKey)
      .setScale(card.iconScale);

    // Right column text
    this.add
      .text(cx + 42, cy - 72, card.title, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#4e2c1e',
      })
      .setOrigin(0.5);

    const dots = Array.from({ length: card.max }, (_, i) =>
      i < card.owned ? '●' : '○'
    ).join(' ');

    this.add
      .text(
        cx + 42,
        cy - 46,
        `${card.progressPrefix}: ${card.owned} / ${card.max}  (${dots})`,
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#7b4b3a',
        }
      )
      .setOrigin(0.5);

    this.add
      .text(cx + 42, cy - 6, card.description, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '13px',
        color: '#6d4c41',
        align: 'center',
        wordWrap: { width: 206 },
      })
      .setOrigin(0.5);

    // Bottom action button
    const btnY = cy + 68;
    if (card.cost === null) {
      this.add
        .rectangle(cx, btnY, 276, 40, 0xffd54f)
        .setStrokeStyle(2.5, 0x5d3a29);
      this.add
        .text(cx, btnY, '✨ ¡Al máximo! ✨', {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#4e2c1e',
        })
        .setOrigin(0.5);
    } else {
      const btnBg = this.add
        .rectangle(cx, btnY, 292, 42, card.canBuy ? 0x66bb6a : 0xd7ccc8)
        .setStrokeStyle(2.8, 0x4e2c1e);

      const btnLabel = card.canBuy
        ? card.buyLabel
        : `Necesitas ${card.cost} 🪙`;

      const btnTxt = this.add
        .text(cx, btnY, btnLabel, {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: card.canBuy ? '#ffffff' : '#6d5e59',
          stroke: card.canBuy ? '#2e5730' : undefined,
          strokeThickness: card.canBuy ? 3 : 0,
        })
        .setOrigin(0.5);

      if (card.canBuy) {
        btnBg.setInteractive({ useHandCursor: true });
        btnBg.on('pointerover', () => {
          btnBg.setScale(1.03);
          btnTxt.setScale(1.03);
        });
        btnBg.on('pointerout', () => {
          btnBg.setScale(1);
          btnTxt.setScale(1);
        });
        btnBg.on('pointerdown', () => {
          if (card.onBuy()) {
            soundManager.playBuyUpgrade();
            this.renderShop();
          }
        });
      }
    }
  }
}
