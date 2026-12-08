import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';
import { getCakeTextureKey } from '../core/CakeLogic';
import { gameState } from '../core/GameState';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  public create(): void {
    const { width, height } = this.scale;

    this.add.image(width / 2, height / 2, 'bakery_bg');
    this.add.rectangle(width / 2, height / 2, width, height, 0x3b1f14, 0.25);

    // Cozy central storybook card
    this.add.rectangle(width / 2 + 6, height / 2 + 8, 860, 500, 0x3b1f14, 0.25);
    this.add
      .rectangle(width / 2, height / 2, 860, 500, 0xfffaf6, 0.97)
      .setStrokeStyle(5, 0x5d3a29);

    this.add
      .rectangle(width / 2, height / 2 - 192, 540, 56, 0xffe0eb)
      .setStrokeStyle(3, 0xe07a9a);

    this.add
      .text(width / 2, height / 2 - 192, '🎂 La Pastelería de Alba 🎂', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#5d2e1e',
      })
      .setOrigin(0.5);

    this.add
      .text(
        width / 2,
        height / 2 - 132,
        '¡Hornea formas divertidas, rellénalas de sabor y decóralas a gusto de cada cliente!',
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '17px',
          color: '#6d4c41',
        }
      )
      .setOrigin(0.5);

    // Alba illustration on left of card
    const albaImg = this.add
      .image(width / 2 - 265, height / 2 + 150, 'alba')
      .setOrigin(0.5, 1)
      .setScale(1.06);

    this.tweens.add({
      targets: albaImg,
      y: height / 2 + 142,
      duration: 1300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Decorative showcase cakes on right of card
    const showcaseCakes = [
      {
        x: width / 2 + 280,
        y: height / 2 - 42,
        key: getCakeTextureKey({
          shape: 'star',
          filling: 'chocolate',
          toppings: ['candle', 'strawberries'],
        }),
      },
      {
        x: width / 2 + 232,
        y: height / 2 + 56,
        key: getCakeTextureKey({
          shape: 'circle',
          filling: 'cream',
          toppings: ['sprinkles'],
        }),
      },
      {
        x: width / 2 + 332,
        y: height / 2 + 56,
        key: getCakeTextureKey({
          shape: 'square',
          filling: 'custard',
          toppings: ['strawberries'],
        }),
      },
    ];

    showcaseCakes.forEach((sc, idx) => {
      const img = this.add.image(sc.x, sc.y, sc.key).setScale(0.72);
      this.tweens.add({
        targets: img,
        y: sc.y - 7,
        duration: 1100 + idx * 200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // How-to-play 3 visual steps in the center
    const steps = [
      { icon: 'icon_shape_star', text: '1. Hornea la forma' },
      { icon: 'icon_filling_chocolate', text: '2. Elige el relleno' },
      { icon: 'icon_topping_candle', text: '3. Decora y entrega' },
    ];
    steps.forEach((st, i) => {
      const sy = height / 2 - 68 + i * 48;
      this.add.image(width / 2 - 105, sy, st.icon).setScale(0.42);
      this.add
        .text(width / 2 - 72, sy, st.text, {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#4e2c1e',
        })
        .setOrigin(0, 0.5);
    });

    const hasSave = gameState.hasSavedProgress();
    const mainLabel = hasSave
      ? `▶ Continuar (Día ${gameState.currentLevel} · ${gameState.coins} 🪙)`
      : '▶ ¡Empezar a Jugar!';

    this.createButton(width / 2, height / 2 + 126, 360, 60, mainLabel, 0x66bb6a, () => {
      soundManager.playClick();
      if (gameState.currentLevel >= 2 || gameState.coins >= 35) {
        this.scene.start('ShopScene');
      } else {
        this.scene.start('GameScene');
      }
    });

    if (hasSave) {
      this.createButton(
        width / 2,
        height / 2 + 198,
        240,
        44,
        '🔄 Nueva Partida',
        0xff8a80,
        () => {
          soundManager.playClick();
          gameState.resetNewGame();
          this.scene.start('GameScene');
        }
      );
    }

    // Audio toggle top-right
    const muteBtn = this.add
      .text(
        width - 32,
        28,
        soundManager.isMuted ? '🔇 Sonido Off' : '🔊 Sonido On',
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#4e2c1e',
          backgroundColor: '#fff8f2',
          padding: { x: 14, y: 8 },
        }
      )
      .setOrigin(1, 0)
      .setInteractive({ useHandCursor: true });

    muteBtn.on('pointerdown', () => {
      const muted = soundManager.toggleMute();
      muteBtn.setText(muted ? '🔇 Sonido Off' : '🔊 Sonido On');
      if (!muted) soundManager.playClick();
    });
  }

  private createButton(
    x: number,
    y: number,
    w: number,
    h: number,
    label: string,
    fillColor: number,
    onClick: () => void
  ): void {
    const shadow = this.add.rectangle(x, y + 4, w, h, 0x3b1f14, 0.28);
    const bg = this.add
      .rectangle(x, y, w, h, fillColor)
      .setStrokeStyle(3.5, 0x4e2c1e)
      .setInteractive({ useHandCursor: true });
    const txt = this.add
      .text(x, y, label, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: h > 50 ? '21px' : '16px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#3e2723',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    bg.on('pointerover', () => {
      bg.setScale(1.03);
      txt.setScale(1.03);
      shadow.setScale(1.03);
    });
    bg.on('pointerout', () => {
      bg.setScale(1);
      txt.setScale(1);
      shadow.setScale(1);
    });
    bg.on('pointerdown', onClick);
  }
}
