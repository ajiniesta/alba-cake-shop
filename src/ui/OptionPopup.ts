import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';

export interface PopupOption {
  id: string;
  label: string;
  iconKey: string;
  disabled?: boolean;
  badgeText?: string;
}

export class OptionPopup {
  private container: Phaser.GameObjects.Container | null = null;
  private backdropZone: Phaser.GameObjects.Zone | null = null;

  constructor(private readonly scene: Phaser.Scene) {}

  public get isOpen(): boolean {
    return this.container !== null;
  }

  public close(): void {
    if (this.backdropZone) {
      this.backdropZone.destroy();
      this.backdropZone = null;
    }
    if (this.container) {
      this.container.destroy();
      this.container = null;
    }
  }

  public show(
    anchorX: number,
    anchorY: number,
    title: string,
    options: PopupOption[],
    onPick: (optionId: string) => void
  ): void {
    this.close();

    const cardWidth = 114;
    const gap = 14;
    const panelWidth = Math.max(250, options.length * cardWidth + (options.length - 1) * gap + 44);
    const panelHeight = 178;

    const px = Phaser.Math.Clamp(anchorX + 30, panelWidth / 2 + 24, 1280 - panelWidth / 2 - 24);
    const py = Phaser.Math.Clamp(anchorY - 172, panelHeight / 2 + 68, 720 - panelHeight / 2 - 24);

    // Clicking outside closes the popup cleanly without blocking propagation if user clicked elsewhere
    this.backdropZone = this.scene.add
      .zone(640, 360, 1280, 720)
      .setDepth(790)
      .setInteractive();
    this.backdropZone.on('pointerdown', () => {
      soundManager.playClick();
      this.close();
    });

    const items: Phaser.GameObjects.GameObject[] = [];

    const shadow = this.scene.add.rectangle(4, 6, panelWidth, panelHeight, 0x3b1f14, 0.25);
    const panel = this.scene.add
      .rectangle(0, 0, panelWidth, panelHeight, 0xfffaf6, 0.98)
      .setStrokeStyle(3.5, 0x5d3a29)
      .setInteractive(); // absorbs clicks on the panel itself

    const headerTxt = this.scene.add
      .text(0, -panelHeight / 2 + 24, title, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#4e2c1e',
      })
      .setOrigin(0.5);

    const closeBtnBg = this.scene.add
      .circle(panelWidth / 2 - 20, -panelHeight / 2 + 20, 14, 0xffcdd2)
      .setStrokeStyle(2, 0x5d3a29)
      .setInteractive({ useHandCursor: true });
    const closeBtnTxt = this.scene.add
      .text(panelWidth / 2 - 20, -panelHeight / 2 + 20, '✕', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#5d3a29',
      })
      .setOrigin(0.5);

    closeBtnBg.on('pointerdown', () => {
      soundManager.playClick();
      this.close();
    });

    items.push(shadow, panel, headerTxt, closeBtnBg, closeBtnTxt);

    const startX = -((options.length - 1) * (cardWidth + gap)) / 2;
    options.forEach((opt, idx) => {
      const cx = startX + idx * (cardWidth + gap);
      const cy = 16;

      const cardBg = this.scene.add
        .rectangle(cx, cy, cardWidth, 112, opt.disabled ? 0xeee6e2 : 0xfff0f5)
        .setStrokeStyle(2.5, opt.disabled ? 0xb0a099 : 0xe07a9a);

      const icon = this.scene.add
        .image(cx, cy - 14, opt.iconKey)
        .setScale(0.66)
        .setAlpha(opt.disabled ? 0.45 : 1);

      const label = this.scene.add
        .text(cx, cy + 36, opt.badgeText ?? opt.label, {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: opt.disabled ? '#8d7b74' : '#4e2c1e',
        })
        .setOrigin(0.5);

      items.push(cardBg, icon, label);

      if (!opt.disabled) {
        cardBg.setInteractive({ useHandCursor: true });
        cardBg.on('pointerover', () => {
          cardBg.setFillStyle(0xffe0eb);
          icon.setScale(0.73);
        });
        cardBg.on('pointerout', () => {
          cardBg.setFillStyle(0xfff0f5);
          icon.setScale(0.66);
        });
        cardBg.on('pointerdown', () => {
          this.close();
          onPick(opt.id);
        });
      }
    });

    this.container = this.scene.add
      .container(px, py, items)
      .setDepth(800)
      .setScale(0.75);

    this.scene.tweens.add({
      targets: this.container,
      scale: 1,
      duration: 160,
      ease: 'Back.easeOut',
    });
  }
}
