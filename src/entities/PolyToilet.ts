import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';

export class PolyToilet {
  public readonly x: number;
  public readonly y: number;
  public readonly container: Phaser.GameObjects.Container;

  private readonly cabinSprite: Phaser.GameObjects.Image;
  private occupied = false;
  private rumbleTween?: Phaser.Tweens.Tween;
  private fxTimer?: Phaser.Time.TimerEvent;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    onInspect?: (occupied: boolean) => void
  ) {
    this.x = x;
    this.y = y;

    this.cabinSprite = scene.add
      .image(0, 0, 'poly_free')
      .setOrigin(0.5, 1)
      .setScale(0.86);

    const hitZone = scene.add
      .zone(0, -76, 108, 152)
      .setInteractive({ useHandCursor: true });

    hitZone.on('pointerdown', () => {
      soundManager.playClick();
      onInspect?.(this.occupied);
    });

    this.container = scene.add.container(x, y, [this.cabinSprite, hitZone]).setDepth(8);
  }

  public get isOccupied(): boolean {
    return this.occupied;
  }

  public setOccupied(occupied: boolean): void {
    if (this.occupied === occupied) return;
    this.occupied = occupied;

    if (occupied) {
      soundManager.playPolyDoor();
      this.cabinSprite.setTexture('poly_occupied');

      this.rumbleTween?.stop();
      this.rumbleTween = this.scene.tweens.add({
        targets: this.cabinSprite,
        angle: { from: -2.2, to: 2.2 },
        scaleY: { from: 0.84, to: 0.88 },
        duration: 190,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.spawnFunnyFloat();
      this.fxTimer?.remove(false);
      this.fxTimer = this.scene.time.addEvent({
        delay: 1350,
        loop: true,
        callback: () => this.spawnFunnyFloat(),
      });
    } else {
      soundManager.playPolyFlush();
      this.rumbleTween?.stop();
      this.fxTimer?.remove(false);
      this.cabinSprite.setAngle(0);
      this.cabinSprite.setScale(0.86);
      this.cabinSprite.setTexture('poly_free');

      // Door bounce when opening
      this.scene.tweens.add({
        targets: this.cabinSprite,
        scaleX: 0.94,
        scaleY: 0.82,
        yoyo: true,
        duration: 130,
      });
    }
  }

  private spawnFunnyFloat(): void {
    if (!this.occupied) return;
    const symbols = ['💨', '🧻', '🎵', '¡Plof!'];
    const symbol = symbols[Math.floor(Math.random() * symbols.length)];

    const txt = this.scene.add
      .text(
        this.x + Phaser.Math.Between(-24, 30),
        this.y - 142,
        symbol,
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#558b2f',
          stroke: '#ffffff',
          strokeThickness: 4,
        }
      )
      .setOrigin(0.5)
      .setDepth(12);

    this.scene.tweens.add({
      targets: txt,
      y: txt.y - 38,
      alpha: 0,
      duration: 1100,
      ease: 'Sine.easeOut',
      onComplete: () => txt.destroy(),
    });
  }
}
