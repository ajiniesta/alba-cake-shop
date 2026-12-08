import Phaser from 'phaser';
import { getCakeTextureKey } from '../core/CakeLogic';
import { Cake } from '../core/types';

export class AlbaPlayer {
  public readonly container: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly heldCakeSprite: Phaser.GameObjects.Image;
  private readonly heldBg: Phaser.GameObjects.Arc;
  private readonly bootsBadge?: Phaser.GameObjects.Image;

  private heldCake: Cake | null = null;
  private targetPos: Phaser.Math.Vector2 | null = null;
  private onArriveCallback: (() => void) | null = null;
  private walkTime = 0;
  private dustCooldownMs = 0;

  private readonly speed: number;
  private readonly speedBootsLevel: number;
  private readonly minX = 80;
  private readonly maxX = 1200;
  private readonly minY = 398;
  private readonly maxY = 690;

  constructor(
    private readonly scene: Phaser.Scene,
    x: number,
    y: number,
    walkSpeed = 330,
    speedBootsLevel = 0
  ) {
    this.speed = walkSpeed;
    this.speedBootsLevel = speedBootsLevel;

    this.shadow = scene.add.ellipse(0, 4, 62, 20, 0x4e2c1e, 0.22);
    this.sprite = scene.add.image(0, 0, 'alba').setOrigin(0.5, 1).setScale(0.76);

    this.heldBg = scene.add
      .circle(34, -76, 30, 0xfff8fb, 0.92)
      .setStrokeStyle(2.5, 0xf0a6be)
      .setVisible(false);

    this.heldCakeSprite = scene.add
      .image(34, -76, getCakeTextureKey({ shape: 'circle', toppings: [] }))
      .setScale(0.46)
      .setVisible(false);

    const children: Phaser.GameObjects.GameObject[] = [
      this.shadow,
      this.sprite,
      this.heldBg,
      this.heldCakeSprite,
    ];

    if (this.speedBootsLevel > 0) {
      const badgeBg = scene.add
        .circle(-32, -16, 13, this.speedBootsLevel >= 2 ? 0xfff3bf : 0xffe4ee, 0.95)
        .setStrokeStyle(2, 0x4e2c1e);
      this.bootsBadge = scene.add
        .image(-32, -16, 'upgrade_speed_boots')
        .setScale(0.2);
      children.push(badgeBg, this.bootsBadge);
    }

    this.container = scene.add.container(x, y, children);
    this.container.setDepth(y);
  }

  public get x(): number {
    return this.container.x;
  }

  public get y(): number {
    return this.container.y;
  }

  public getCake(): Cake | null {
    return this.heldCake
      ? { ...this.heldCake, toppings: [...this.heldCake.toppings] }
      : null;
  }

  public setCake(cake: Cake | null): void {
    this.heldCake = cake
      ? { ...cake, toppings: [...cake.toppings] }
      : null;

    if (this.heldCake) {
      this.heldCakeSprite.setTexture(getCakeTextureKey(this.heldCake));
      this.heldCakeSprite.setVisible(true).setScale(0.2);
      this.heldBg.setVisible(true).setScale(0.4);
      this.scene.tweens.add({
        targets: this.heldCakeSprite,
        scale: 0.46,
        duration: 180,
        ease: 'Back.easeOut',
      });
      this.scene.tweens.add({
        targets: this.heldBg,
        scale: 1,
        duration: 180,
        ease: 'Back.easeOut',
      });
    } else {
      this.heldCakeSprite.setVisible(false);
      this.heldBg.setVisible(false);
    }
  }

  public walkTo(x: number, y: number, onArrive?: () => void): void {
    const clampedX = Phaser.Math.Clamp(x, this.minX, this.maxX);
    const clampedY = Phaser.Math.Clamp(y, this.minY, this.maxY);

    const dist = Phaser.Math.Distance.Between(
      this.container.x,
      this.container.y,
      clampedX,
      clampedY
    );

    if (dist <= 10) {
      this.targetPos = null;
      this.onArriveCallback = null;
      this.sprite.setY(0);
      this.sprite.setRotation(0);
      onArrive?.();
      return;
    }

    this.targetPos = new Phaser.Math.Vector2(clampedX, clampedY);
    this.onArriveCallback = onArrive ?? null;

    if (clampedX < this.container.x - 4) {
      this.sprite.setFlipX(true);
    } else if (clampedX > this.container.x + 4) {
      this.sprite.setFlipX(false);
    }
  }

  public cancelTarget(): void {
    this.targetPos = null;
    this.onArriveCallback = null;
    this.sprite.setY(0);
    this.sprite.setRotation(0);
  }

  public update(
    deltaMs: number,
    cursors?: Phaser.Types.Input.Keyboard.CursorKeys,
    wasd?: {
      W: Phaser.Input.Keyboard.Key;
      A: Phaser.Input.Keyboard.Key;
      S: Phaser.Input.Keyboard.Key;
      D: Phaser.Input.Keyboard.Key;
    }
  ): void {
    const dt = deltaMs / 1000;
    if (this.dustCooldownMs > 0) {
      this.dustCooldownMs -= deltaMs;
    }

    // Manual keyboard movement overrides point-and-click path if pressed
    let kx = 0;
    let ky = 0;
    if (cursors?.left.isDown || wasd?.A.isDown) kx -= 1;
    if (cursors?.right.isDown || wasd?.D.isDown) kx += 1;
    if (cursors?.up.isDown || wasd?.W.isDown) ky -= 1;
    if (cursors?.down.isDown || wasd?.S.isDown) ky += 1;

    if (kx !== 0 || ky !== 0) {
      this.cancelTarget();
      const len = Math.hypot(kx, ky);
      const nx = Phaser.Math.Clamp(
        this.container.x + (kx / len) * this.speed * dt,
        this.minX,
        this.maxX
      );
      const ny = Phaser.Math.Clamp(
        this.container.y + (ky / len) * this.speed * dt,
        this.minY,
        this.maxY
      );
      if (kx < 0) this.sprite.setFlipX(true);
      if (kx > 0) this.sprite.setFlipX(false);
      this.container.setPosition(nx, ny);
      this.container.setDepth(ny);
      this.animateWalkStep(dt);
      return;
    }

    if (!this.targetPos) {
      this.sprite.setY(0);
      this.sprite.setRotation(0);
      return;
    }

    const dx = this.targetPos.x - this.container.x;
    const dy = this.targetPos.y - this.container.y;
    const dist = Math.hypot(dx, dy);
    const step = this.speed * dt;

    if (dist <= step + 2) {
      this.container.setPosition(this.targetPos.x, this.targetPos.y);
      this.container.setDepth(this.container.y);
      this.sprite.setY(0);
      this.sprite.setRotation(0);
      const cb = this.onArriveCallback;
      this.targetPos = null;
      this.onArriveCallback = null;
      cb?.();
    } else {
      const nx = this.container.x + (dx / dist) * step;
      const ny = this.container.y + (dy / dist) * step;
      this.container.setPosition(nx, ny);
      this.container.setDepth(ny);
      this.animateWalkStep(dt);
    }
  }

  private animateWalkStep(dt: number): void {
    const freq = this.speedBootsLevel > 0 ? 20 : 16;
    this.walkTime += dt * freq;
    const bob = Math.abs(Math.sin(this.walkTime)) * -6;
    const tilt = Math.sin(this.walkTime) * 0.045;
    this.sprite.setY(bob);
    this.sprite.setRotation(tilt);

    if (this.speedBootsLevel > 0 && this.dustCooldownMs <= 0) {
      this.dustCooldownMs = this.speedBootsLevel >= 2 ? 110 : 160;
      const puff = this.scene.add
        .circle(
          this.container.x + (this.sprite.flipX ? 16 : -16),
          this.container.y - 4,
          this.speedBootsLevel >= 2 ? 6 : 4.5,
          this.speedBootsLevel >= 2 ? 0xffe082 : 0xffc1d6,
          0.75
        )
        .setDepth(this.container.y - 1);

      this.scene.tweens.add({
        targets: puff,
        y: puff.y - 10,
        scale: 0.2,
        alpha: 0,
        duration: 280,
        onComplete: () => puff.destroy(),
      });
    }
  }
}
