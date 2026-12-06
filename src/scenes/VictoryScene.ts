import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';
import { getCakeTextureKey } from '../core/CakeLogic';
import { gameState } from '../core/GameState';

export class VictoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VictoryScene' });
  }

  public create(): void {
    const { width, height } = this.scale;
    soundManager.playLevelComplete();

    this.add.image(width / 2, height / 2, 'bakery_bg');
    this.add.rectangle(width / 2, height / 2, width, height, 0x3b1f14, 0.35);

    this.add
      .rectangle(width / 2, height / 2, 920, 560, 0xfffaf6, 0.98)
      .setStrokeStyle(5, 0x5d3a29);

    this.add
      .text(width / 2, 138, '🌟 ¡Felicidades, Alba! 🌟', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#5d2e1e',
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        186,
        '¡Tu pastelería es la favorita de todo el barrio tras completar los 5 días!',
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '19px',
          color: '#6d4c41',
        }
      )
      .setOrigin(0.5);

    // Alba + happy customers lined up
    const cast = [
      { key: 'customer_1', x: 325, scale: 0.72 },
      { key: 'customer_2', x: 455, scale: 0.72 },
      { key: 'alba', x: 640, scale: 0.88 },
      { key: 'customer_3', x: 825, scale: 0.72 },
      { key: 'customer_4', x: 955, scale: 0.72 },
    ];

    cast.forEach((c, idx) => {
      const sp = this.add.image(c.x, 425, c.key).setOrigin(0.5, 1).setScale(c.scale);
      this.tweens.add({
        targets: sp,
        y: 413,
        duration: 600 + idx * 90,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // Celebration cakes in front
    const cakes = [
      { shape: 'circle' as const, filling: 'cream' as const, toppings: ['sprinkles' as const, 'candle' as const], x: 520 },
      { shape: 'star' as const, filling: 'chocolate' as const, toppings: ['strawberries' as const, 'candle' as const], x: 640 },
      { shape: 'square' as const, filling: 'custard' as const, toppings: ['strawberries' as const, 'sprinkles' as const], x: 760 },
    ];
    cakes.forEach((ck) => {
      this.add.image(ck.x, 452, getCakeTextureKey(ck)).setScale(0.62);
    });

    this.add
      .text(
        width / 2,
        518,
        `Total tartas servidas: ${gameState.totalCakesSold} 🎂   ·   Monedas acumuladas: ${gameState.coins} 🪙`,
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#4e2c1e',
        }
      )
      .setOrigin(0.5);

    // Replay Day 5 with upgrades / Shop OR start fresh
    const replayBtn = this.add
      .rectangle(width / 2 - 190, 585, 340, 54, 0x66bb6a)
      .setStrokeStyle(3, 0x3e2723)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(width / 2 - 190, 585, '🛒 Tienda y Seguir Jugando', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#2e5730',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    replayBtn.on('pointerdown', () => {
      soundManager.playClick();
      gameState.setLevelForReplay(5);
      this.scene.start('ShopScene');
    });

    const newBtn = this.add
      .rectangle(width / 2 + 195, 585, 310, 54, 0xff7096)
      .setStrokeStyle(3, 0x3e2723)
      .setInteractive({ useHandCursor: true });
    this.add
      .text(width / 2 + 195, 585, '🔄 Empezar desde Día 1', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#5d2336',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    newBtn.on('pointerdown', () => {
      soundManager.playClick();
      gameState.resetNewGame();
      this.scene.start('TitleScene');
    });
  }
}
