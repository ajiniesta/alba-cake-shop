import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';
import { gameState } from '../core/GameState';
import { getLevelDefinition, STATION_UPGRADES } from '../core/LevelConfig';
import { UpgradeStationType } from '../core/types';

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
      .rectangle(width / 2, height / 2, 1120, 620, 0xfffaf6, 0.98)
      .setStrokeStyle(4.5, 0x5d3a29);

    // Header
    this.add
      .text(width / 2 - 140, 92, '🛒 Tienda de Estaciones de Alba', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#4e2c1e',
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2 - 140,
        130,
        `Compra más estaciones para preparar varias tartas en paralelo antes de abrir el Día ${lvlDef.level}.`,
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '16px',
          color: '#6d4c41',
        }
      )
      .setOrigin(0.5);

    // Coins pill top-right
    this.add
      .rectangle(1035, 108, 210, 56, 0xfff3bf)
      .setStrokeStyle(3.5, 0xe09f3e);
    this.add.image(958, 108, 'ui_coin').setScale(0.58);
    this.add
      .text(1050, 108, `${gameState.coins} monedas`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#6b4200',
      })
      .setOrigin(0.5);

    // 3 Upgrade Cards
    const types: UpgradeStationType[] = ['oven', 'filling', 'topping'];
    const spriteKeys: Record<UpgradeStationType, string> = {
      oven: 'oven',
      filling: 'station_filling',
      topping: 'station_topping',
    };

    types.forEach((type, idx) => {
      const meta = STATION_UPGRADES[type];
      const owned = gameState.stations[type];
      const cost = gameState.getUpgradeCost(type);
      const canBuy = gameState.canBuyUpgrade(type);

      const cx = 290 + idx * 350;
      const cy = 365;

      this.add.rectangle(cx + 4, cy + 5, 316, 355, 0x3b1f14, 0.14);
      this.add
        .rectangle(cx, cy, 316, 355, 0xfff4f8)
        .setStrokeStyle(3, 0xd89cb0);

      this.add
        .text(cx, cy - 146, meta.name, {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#4e2c1e',
        })
        .setOrigin(0.5);

      this.add.image(cx, cy - 58, spriteKeys[type]).setScale(0.68);

      // Owned visual dots
      const dots = Array.from({ length: meta.maxCount }, (_, i) =>
        i < owned ? '●' : '○'
      ).join(' ');
      this.add
        .text(cx, cy + 28, `En tu cocina: ${owned} / ${meta.maxCount}  (${dots})`, {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#7b4b3a',
        })
        .setOrigin(0.5);

      this.add
        .text(cx, cy + 72, meta.description, {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '14px',
          color: '#6d4c41',
          align: 'center',
          wordWrap: { width: 276 },
        })
        .setOrigin(0.5);

      const btnY = cy + 134;
      if (cost === null) {
        this.add
          .rectangle(cx, btnY, 240, 48, 0xffd54f)
          .setStrokeStyle(2.5, 0x5d3a29);
        this.add
          .text(cx, btnY, '✨ ¡Al máximo! ✨', {
            fontFamily: 'Trebuchet MS, sans-serif',
            fontSize: '17px',
            fontStyle: 'bold',
            color: '#4e2c1e',
          })
          .setOrigin(0.5);
      } else {
        const btnBg = this.add
          .rectangle(cx, btnY, 250, 50, canBuy ? 0x66bb6a : 0xd7ccc8)
          .setStrokeStyle(3, 0x4e2c1e);

        const btnLabel = canBuy
          ? `➕ Comprar (+1) · ${cost} 🪙`
          : `Necesitas ${cost} 🪙`;

        const btnTxt = this.add
          .text(cx, btnY, btnLabel, {
            fontFamily: 'Trebuchet MS, sans-serif',
            fontSize: '16px',
            fontStyle: 'bold',
            color: canBuy ? '#ffffff' : '#6d5e59',
            stroke: canBuy ? '#2e5730' : undefined,
            strokeThickness: canBuy ? 3 : 0,
          })
          .setOrigin(0.5);

        if (canBuy) {
          btnBg.setInteractive({ useHandCursor: true });
          btnBg.on('pointerover', () => {
            btnBg.setScale(1.04);
            btnTxt.setScale(1.04);
          });
          btnBg.on('pointerout', () => {
            btnBg.setScale(1);
            btnTxt.setScale(1);
          });
          btnBg.on('pointerdown', () => {
            if (gameState.buyUpgrade(type)) {
              soundManager.playBuyUpgrade();
              this.renderShop();
            }
          });
        }
      }
    });

    // Next level info + Start Day button
    this.add
      .text(390, 610, `Próximo: ${lvlDef.title}\n${lvlDef.subtitle}`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#5d3a29',
      })
      .setOrigin(0.5);

    const startBtn = this.add
      .rectangle(945, 610, 350, 62, 0xff7096)
      .setStrokeStyle(3.5, 0x4e2c1e)
      .setInteractive({ useHandCursor: true });
    const startTxt = this.add
      .text(945, 610, `🍰 ¡Abrir Tienda! (Día ${lvlDef.level}) ▶`, {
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
}
