import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';
import { getCakeTextureKey } from '../core/CakeLogic';
import { Cake } from '../core/types';

export type StationKind = 'oven' | 'filling' | 'topping' | 'tray' | 'trash';
export type StationStatus = 'idle' | 'working' | 'ready';

export interface StationConfig {
  id: string;
  kind: StationKind;
  label: string;
  x: number;
  y: number;
  standX: number;
  standY: number;
  durationMs?: number;
  helperLevel?: number;
  lockedMessage?: string;
}

export class Station {
  public readonly id: string;
  public readonly kind: StationKind;
  public readonly standX: number;
  public readonly standY: number;
  public readonly x: number;
  public readonly y: number;
  public readonly lockedMessage?: string;

  public readonly container: Phaser.GameObjects.Container;
  private readonly baseSprite: Phaser.GameObjects.Image;
  private readonly cakePreview: Phaser.GameObjects.Image;
  private readonly progressBg: Phaser.GameObjects.Rectangle;
  private readonly progressFill: Phaser.GameObjects.Rectangle;
  private readonly readyBadge: Phaser.GameObjects.Container;
  private readonly highlightRing: Phaser.GameObjects.Ellipse;

  private status: StationStatus = 'idle';
  private storedCake: Cake | null = null;
  private elapsedMs = 0;
  private durationMs: number;
  private readyTween?: Phaser.Tweens.Tween;

  constructor(
    private readonly scene: Phaser.Scene,
    config: StationConfig,
    onSelect: (station: Station) => void
  ) {
    this.id = config.id;
    this.kind = config.kind;
    this.x = config.x;
    this.y = config.y;
    this.standX = config.standX;
    this.standY = config.standY;
    this.durationMs = config.durationMs ?? 3000;
    this.lockedMessage = config.lockedMessage;
    const helperLevel = config.helperLevel ?? 0;

    const textureMap: Record<StationKind, string> = {
      oven: 'oven',
      filling: 'station_filling',
      topping: 'station_topping',
      tray: 'station_tray',
      trash: 'station_trash',
    };

    const scaleMap: Record<StationKind, number> = {
      oven: 0.74,
      filling: 0.76,
      topping: 0.76,
      tray: 0.78,
      trash: 0.76,
    };

    this.highlightRing = scene.add
      .ellipse(0, 6, 132, 54, 0xfff3b0, 0.35)
      .setStrokeStyle(3, 0xffb300)
      .setVisible(false);

    const floorShadow = scene.add.ellipse(0, 8, 118, 38, 0x4e2c1e, 0.18);

    this.baseSprite = scene.add
      .image(0, 0, textureMap[this.kind])
      .setOrigin(0.5, 0.85)
      .setScale(scaleMap[this.kind]);

    // Decorative station type mini-icon badge on filling/topping tables so they're unmistakable
    const stationItems: Phaser.GameObjects.GameObject[] = [
      this.highlightRing,
      floorShadow,
      this.baseSprite,
    ];

    if (this.kind === 'filling') {
      const badgeBg = scene.add
        .circle(-42, -88, 18, 0xfffdf7)
        .setStrokeStyle(2.5, 0x4e2c1e);
      const badgeIcon = scene.add.image(-42, -88, 'icon_filling_cream').setScale(0.32);
      stationItems.push(badgeBg, badgeIcon);

      if (helperLevel > 0) {
        const helperBg = scene.add
          .circle(44, -90, 21, helperLevel >= 2 ? 0xfff3bf : 0xe0f7fa)
          .setStrokeStyle(2.5, 0x4e2c1e);
        const helperIcon = scene.add
          .image(44, -90, 'upgrade_filling_robot')
          .setScale(0.3);
        const lvlTag = scene.add
          .text(44, -71, helperLevel >= 2 ? '⚡⚡' : '⚡', {
            fontFamily: 'Trebuchet MS, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#4e2c1e',
            backgroundColor: '#fff8e1',
            padding: { x: 3, y: 1 },
          })
          .setOrigin(0.5);
        stationItems.push(helperBg, helperIcon, lvlTag);
      }
    } else if (this.kind === 'topping') {
      const badgeBg = scene.add
        .circle(-42, -88, 18, 0xfff5fa)
        .setStrokeStyle(2.5, 0x4e2c1e);
      const badgeIcon = scene.add
        .image(-42, -88, 'icon_topping_strawberries')
        .setScale(0.3);
      stationItems.push(badgeBg, badgeIcon);

      if (helperLevel > 0) {
        const helperBg = scene.add
          .circle(44, -90, 21, helperLevel >= 2 ? 0xfff3bf : 0xf3e5f5)
          .setStrokeStyle(2.5, 0x4e2c1e);
        const helperIcon = scene.add
          .image(44, -90, 'upgrade_topping_ai')
          .setScale(0.3);
        const lvlTag = scene.add
          .text(44, -71, helperLevel >= 2 ? '⚡⚡' : '⚡', {
            fontFamily: 'Trebuchet MS, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#4e2c1e',
            backgroundColor: '#fff8e1',
            padding: { x: 3, y: 1 },
          })
          .setOrigin(0.5);
        stationItems.push(helperBg, helperIcon, lvlTag);
      }
    }

    const cakeOffsetY = this.kind === 'oven' ? -64 : this.kind === 'tray' ? -52 : -76;
    this.cakePreview = scene.add
      .image(0, cakeOffsetY, getCakeTextureKey({ shape: 'circle', toppings: [] }))
      .setScale(0.54)
      .setVisible(false);

    // Label pill underneath
    const pillBg = scene.add
      .rectangle(0, 22, 118, 24, 0xfff8f2, 0.94)
      .setStrokeStyle(2, 0x6d4230);
    const pillText = scene.add
      .text(0, 22, config.label, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#4e2c1e',
      })
      .setOrigin(0.5);

    // Progress bar above station
    this.progressBg = scene.add
      .rectangle(0, -118, 92, 13, 0x3e2217, 0.85)
      .setStrokeStyle(2, 0xffffff)
      .setVisible(false);
    this.progressFill = scene.add
      .rectangle(-43, -118, 0, 7, 0x76d275)
      .setOrigin(0, 0.5)
      .setVisible(false);

    // Ready badge
    const readyPill = scene.add
      .rectangle(0, -122, 82, 26, 0x66bb6a)
      .setStrokeStyle(2.5, 0xffffff);
    const readyTxt = scene.add
      .text(0, -122, '¡Lista! ✨', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.readyBadge = scene.add.container(0, 0, [readyPill, readyTxt]).setVisible(false);

    stationItems.push(
      this.cakePreview,
      pillBg,
      pillText,
      this.progressBg,
      this.progressFill,
      this.readyBadge
    );

    if (this.lockedMessage) {
      this.baseSprite.setAlpha(0.55);
      const lockPill = scene.add
        .rectangle(0, -68, 108, 26, 0x5d4037, 0.88)
        .setStrokeStyle(2, 0xffe0b2);
      const lockTxt = scene.add
        .text(0, -68, this.lockedMessage, {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#ffe0b2',
        })
        .setOrigin(0.5);
      stationItems.push(lockPill, lockTxt);
    }

    this.container = scene.add.container(config.x, config.y, stationItems);
    this.container.setDepth(config.y);

    // Generous interactive hit area for kids / touch screens
    const hitZone = scene.add
      .zone(0, -45, 142, 150)
      .setInteractive({ useHandCursor: true });
    this.container.add(hitZone);

    hitZone.on('pointerover', () => {
      if (!this.lockedMessage) {
        this.highlightRing.setVisible(true);
      }
    });
    hitZone.on('pointerout', () => {
      this.highlightRing.setVisible(false);
    });
    hitZone.on('pointerdown', () => {
      soundManager.playClick();
      this.scene.tweens.add({
        targets: this.baseSprite,
        scaleX: this.baseSprite.scaleX * 1.06,
        scaleY: this.baseSprite.scaleY * 0.94,
        yoyo: true,
        duration: 90,
      });
      onSelect(this);
    });
  }

  public getStatus(): StationStatus {
    return this.status;
  }

  public getStoredCake(): Cake | null {
    return this.storedCake
      ? { ...this.storedCake, toppings: [...this.storedCake.toppings] }
      : null;
  }

  public startProcessing(resultCake: Cake): void {
    this.storedCake = { ...resultCake, toppings: [...resultCake.toppings] };
    this.status = 'working';
    this.elapsedMs = 0;

    this.cakePreview.setTexture(getCakeTextureKey(this.storedCake));
    this.cakePreview.setVisible(true);
    this.cakePreview.setAlpha(this.kind === 'oven' ? 0.65 : 0.85);

    this.progressBg.setVisible(true);
    this.progressFill.setVisible(true);
    this.progressFill.width = 2;
    this.readyBadge.setVisible(false);
    soundManager.playStartStation();
  }

  public placeOnTray(cake: Cake): void {
    this.storedCake = { ...cake, toppings: [...cake.toppings] };
    this.status = 'ready';
    this.cakePreview.setTexture(getCakeTextureKey(this.storedCake));
    this.cakePreview.setAlpha(1);
    this.cakePreview.setVisible(true);
  }

  public takeCake(): Cake | null {
    if (!this.storedCake) return null;
    const taken: Cake = {
      ...this.storedCake,
      toppings: [...this.storedCake.toppings],
    };
    this.storedCake = null;
    this.status = 'idle';
    this.cakePreview.setVisible(false);
    this.progressBg.setVisible(false);
    this.progressFill.setVisible(false);
    this.readyBadge.setVisible(false);
    this.readyTween?.stop();
    this.readyBadge.setY(0);
    soundManager.playPickUp();
    return taken;
  }

  public update(deltaMs: number): void {
    if (this.status !== 'working') return;

    this.elapsedMs += deltaMs;
    const progress = Math.min(1, this.elapsedMs / this.durationMs);
    this.progressFill.width = 86 * progress;

    // Gentle working wobble on oven/station
    this.baseSprite.setRotation(Math.sin(this.elapsedMs * 0.018) * 0.02);

    if (progress >= 1) {
      this.baseSprite.setRotation(0);
      this.status = 'ready';
      this.progressBg.setVisible(false);
      this.progressFill.setVisible(false);
      this.cakePreview.setAlpha(1);
      this.readyBadge.setVisible(true);
      soundManager.playStationReady();

      this.readyTween?.stop();
      this.readyTween = this.scene.tweens.add({
        targets: this.readyBadge,
        y: -7,
        duration: 480,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }
}
