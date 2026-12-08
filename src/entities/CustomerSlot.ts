import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';
import { cakesMatch, getCakeTextureKey } from '../core/CakeLogic';
import {
  Cake,
  CustomerOrder,
  FILLING_LABELS,
  SHAPE_LABELS,
  TOPPING_LABELS,
} from '../core/types';

export type CagonPhase =
  | 'none'
  | 'waiting_urge'
  | 'walking_to_poly'
  | 'in_poly'
  | 'returning'
  | 'returned';

export interface CustomerActorCallbacks {
  onSelect: (actor: CustomerActor) => void;
  onVipTimeout: (actor: CustomerActor) => void;
  onCagonUrge: (actor: CustomerActor) => void;
}

export class CustomerActor {
  public readonly order: CustomerOrder;
  private queueIndex: number;
  private currentX: number;

  private readonly customerContainer: Phaser.GameObjects.Container;
  private readonly sprite: Phaser.GameObjects.Image;
  private readonly bubbleContainer: Phaser.GameObjects.Container;
  private readonly matchRing: Phaser.GameObjects.Rectangle;

  private vipBarFill?: Phaser.GameObjects.Rectangle;
  private vipTimerText?: Phaser.GameObjects.Text;
  private vipRemainingMs = 0;
  private vipTotalMs = 0;
  private vipExpiredFired = false;

  private cagonPhase: CagonPhase = 'none';
  private cagonUrgeElapsedMs = 0;
  private readonly cagonUrgeDelayMs = 3800;

  private isLeaving = false;
  private queueTweenCust?: Phaser.Tweens.Tween;
  private queueTweenBubble?: Phaser.Tweens.Tween;

  constructor(
    private readonly scene: Phaser.Scene,
    order: CustomerOrder,
    initialQueueIndex: number,
    initialX: number,
    private readonly callbacks: CustomerActorCallbacks
  ) {
    this.order = order;
    this.queueIndex = initialQueueIndex;
    this.currentX = initialX;

    const isVip = order.kind === 'vip';
    if (isVip) {
      this.vipTotalMs = order.vipTimeLimitMs ?? 25000;
      this.vipRemainingMs = this.vipTotalMs;
      soundManager.playVipArrive();
    }

    if (order.kind === 'cagon') {
      this.cagonPhase = 'waiting_urge';
    }

    // 1. Customer sprite behind wooden counter (counter_fg is at depth 20, customer at depth 10)
    this.sprite = this.scene.add
      .image(0, 0, `customer_${order.customerVariant}`)
      .setOrigin(0.5, 1)
      .setScale(0.84);

    const custChildren: Phaser.GameObjects.GameObject[] = [this.sprite];

    if (isVip) {
      const crown = this.scene.add
        .image(0, -184, 'badge_vip_crown')
        .setScale(0.62);
      custChildren.push(crown);
    }

    this.customerContainer = this.scene.add
      .container(initialX, 415, custChildren)
      .setDepth(10)
      .setAlpha(0);

    this.scene.tweens.add({
      targets: this.customerContainer,
      y: 344,
      alpha: 1,
      duration: 460,
      ease: 'Back.easeOut',
    });

    // Gentle idle breathing
    this.scene.tweens.add({
      targets: this.sprite,
      scaleY: 0.86,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 2. Order Speech Bubble to the right of the customer (depth 35, above counter)
    const bx = initialX + 128;
    const by = 205;
    const bw = 162;
    const bh = isVip ? 142 : 128;

    this.matchRing = this.scene.add
      .rectangle(0, 0, bw + 10, bh + 10, 0x81c784, 0.35)
      .setStrokeStyle(3.5, 0x2e7d32)
      .setVisible(false);

    const borderColor = isVip ? 0xc79100 : 0x5d3a29;
    const cardFill = isVip ? 0xfffdf2 : 0xffffff;

    // Speech pointer triangle pointing left to the customer
    const pointer = this.scene.add
      .triangle(-bw / 2 - 7, 16, 0, 10, 16, 0, 16, 20, cardFill)
      .setStrokeStyle(3, borderColor);

    const card = this.scene.add
      .rectangle(0, 0, bw, bh, cardFill, 0.98)
      .setStrokeStyle(isVip ? 3.5 : 3, borderColor);

    const cakeImg = this.scene.add
      .image(-32, isVip ? -18 : -14, getCakeTextureKey(order.desiredCake))
      .setScale(0.55);

    const miniBadges: Phaser.GameObjects.GameObject[] = [];
    const reqIcons = [
      `icon_shape_${order.desiredCake.shape}`,
      `icon_filling_${order.desiredCake.filling}`,
      ...order.desiredCake.toppings.map((t) => `icon_topping_${t}`),
    ];

    reqIcons.forEach((iconKey, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const ix = 32 + col * 30;
      const iy = (isVip ? -38 : -34) + row * 29;
      const bg = this.scene.add
        .circle(ix, iy, 13, 0xfff4f8)
        .setStrokeStyle(1.5, 0xd8a3b4);
      const ic = this.scene.add.image(ix, iy, iconKey).setScale(0.24);
      miniBadges.push(bg, ic);
    });

    const toppingsText =
      order.desiredCake.toppings.length > 0
        ? ' + ' + order.desiredCake.toppings.map((t) => TOPPING_LABELS[t]).join(', ')
        : '';
    const desc = `${SHAPE_LABELS[order.desiredCake.shape]} · ${
      FILLING_LABELS[order.desiredCake.filling]
    }${toppingsText}`;

    const descText = this.scene.add
      .text(0, isVip ? 28 : 36, desc, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#4e2c1e',
        align: 'center',
        wordWrap: { width: bw - 14 },
      })
      .setOrigin(0.5);

    const pillY = isVip ? -61 : -54;
    const pricePill = this.scene.add
      .rectangle(46, pillY, 60, 22, isVip ? 0xffe066 : 0xfff3bf)
      .setStrokeStyle(2, isVip ? 0xc79100 : 0xe09f3e);
    const priceTxt = this.scene.add
      .text(46, pillY, `+${order.rewardCoins} 🪙`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#6b4200',
      })
      .setOrigin(0.5);

    const bubbleItems: Phaser.GameObjects.GameObject[] = [
      this.matchRing,
      pointer,
      card,
      cakeImg,
      ...miniBadges,
      descText,
      pricePill,
      priceTxt,
    ];

    if (isVip) {
      const vipBadgeBg = this.scene.add
        .rectangle(-44, pillY, 56, 22, 0xffb300)
        .setStrokeStyle(2, 0x5d3a29);
      const vipBadgeTxt = this.scene.add
        .text(-44, pillY, '👑 VIP', {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#3e2217',
        })
        .setOrigin(0.5);

      const barBg = this.scene.add
        .rectangle(-16, 54, 102, 11, 0x3e2217, 0.85)
        .setStrokeStyle(1.5, 0xffffff);
      this.vipBarFill = this.scene.add
        .rectangle(-65, 54, 98, 7, 0x66bb6a)
        .setOrigin(0, 0.5);
      this.vipTimerText = this.scene.add
        .text(55, 54, `${Math.ceil(this.vipRemainingMs / 1000)}s`, {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#5d3a29',
        })
        .setOrigin(0.5);

      bubbleItems.push(
        vipBadgeBg,
        vipBadgeTxt,
        barBg,
        this.vipBarFill,
        this.vipTimerText
      );
    }

    const hitBubble = this.scene.add
      .zone(0, 0, bw + 20, bh + 20)
      .setInteractive({ useHandCursor: true });
    hitBubble.on('pointerdown', () => {
      if (!this.isLeaving && this.isAtCounter()) {
        soundManager.playClick();
        this.callbacks.onSelect(this);
      }
    });
    bubbleItems.push(hitBubble);

    this.bubbleContainer = this.scene.add
      .container(bx, by, bubbleItems)
      .setDepth(35)
      .setScale(0);

    this.scene.tweens.add({
      targets: this.bubbleContainer,
      scale: 1,
      delay: 200,
      duration: 280,
      ease: 'Back.easeOut',
    });
  }

  public get index(): number {
    return this.queueIndex;
  }

  public get customerX(): number {
    return this.currentX;
  }

  public get standX(): number {
    return this.currentX + 45;
  }

  public get standY(): number {
    return 408;
  }

  public get isLeavingNow(): boolean {
    return this.isLeaving;
  }

  public getCagonPhase(): CagonPhase {
    return this.cagonPhase;
  }

  public isAtCounter(): boolean {
    return (
      !this.isLeaving &&
      this.cagonPhase !== 'walking_to_poly' &&
      this.cagonPhase !== 'in_poly' &&
      this.cagonPhase !== 'returning'
    );
  }

  public canAcceptDelivery(): boolean {
    if (this.isLeaving) return false;
    if (this.order.kind === 'cagon') {
      return this.cagonPhase === 'returned';
    }
    return true;
  }

  public needsImmediatePolyTrip(): boolean {
    return this.order.kind === 'cagon' && this.cagonPhase === 'waiting_urge';
  }

  public triggerImmediatePolyUrge(): void {
    if (this.needsImmediatePolyTrip()) {
      this.cagonUrgeElapsedMs = this.cagonUrgeDelayMs;
      this.callbacks.onCagonUrge(this);
    }
  }

  public moveToQueuePosition(newIndex: number, targetX: number): void {
    this.queueIndex = newIndex;
    if (Math.abs(this.currentX - targetX) < 1) {
      this.currentX = targetX;
      return;
    }
    this.currentX = targetX;

    this.queueTweenCust?.stop();
    this.queueTweenBubble?.stop();

    this.queueTweenCust = this.scene.tweens.add({
      targets: this.customerContainer,
      x: targetX,
      duration: 380,
      ease: 'Sine.easeInOut',
    });

    this.queueTweenBubble = this.scene.tweens.add({
      targets: this.bubbleContainer,
      x: targetX + 128,
      duration: 380,
      ease: 'Sine.easeInOut',
    });
  }

  public startWalkToPoly(
    polyX: number,
    polyY: number,
    onEnteredPoly: () => void
  ): void {
    if (this.cagonPhase !== 'waiting_urge') return;
    this.cagonPhase = 'walking_to_poly';
    this.queueTweenCust?.stop();
    this.queueTweenBubble?.stop();
    this.matchRing.setVisible(false);

    // Hide order speech bubble while going to the Poly
    this.scene.tweens.add({
      targets: this.bubbleContainer,
      scale: 0,
      duration: 180,
      ease: 'Back.easeIn',
    });

    // Urgent comic callout above customer
    const urgeTxt = this.scene.add
      .text(this.currentX + 20, 175, '¡Uy, qué apretón! ¡Al Poly! 🚽💨', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#6d4c41',
        backgroundColor: '#fffde7',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(210);

    this.scene.tweens.add({
      targets: urgeTxt,
      y: 138,
      alpha: 0,
      delay: 1100,
      duration: 500,
      onComplete: () => urgeTxt.destroy(),
    });

    // Step 1: Move up onto checkered back floor (staying x <= 960 while crossing y = 272)
    const midX = Math.min(this.currentX + 95, 960);
    this.customerContainer.setDepth(9);

    this.scene.tweens.add({
      targets: this.customerContainer,
      x: midX,
      y: polyY,
      scaleX: 0.72,
      scaleY: 0.72,
      duration: 320,
      ease: 'Sine.easeOut',
      onComplete: () => {
        // Step 2: Fast waddle across checkered floor into the Poly door
        this.scene.tweens.add({
          targets: this.customerContainer,
          x: polyX - 6,
          y: polyY,
          duration: Math.max(420, Math.abs(polyX - midX) * 1.15),
          ease: 'Linear',
          onComplete: () => {
            this.cagonPhase = 'in_poly';
            this.scene.tweens.add({
              targets: this.customerContainer,
              alpha: 0,
              scaleX: 0.55,
              scaleY: 0.55,
              duration: 140,
              onComplete: () => {
                onEnteredPoly();
              },
            });
          },
        });
      },
    });
  }

  public returnFromPolyToQueue(
    polyX: number,
    polyY: number,
    newQueueIndex: number,
    targetX: number,
    onReturned: () => void
  ): void {
    this.cagonPhase = 'returning';
    this.queueIndex = newQueueIndex;
    this.currentX = targetX;

    this.customerContainer.setPosition(polyX - 6, polyY);
    this.customerContainer.setDepth(9);

    const midX = Math.min(targetX + 95, 960);

    // Step 1: Emerge from Poly door
    this.scene.tweens.add({
      targets: this.customerContainer,
      alpha: 1,
      scaleX: 0.72,
      scaleY: 0.72,
      duration: 160,
      onComplete: () => {
        // Step 2: Walk across back checkered floor towards target queue X
        this.scene.tweens.add({
          targets: this.customerContainer,
          x: midX,
          y: polyY,
          duration: Math.max(420, Math.abs(polyX - midX) * 1.15),
          ease: 'Linear',
          onComplete: () => {
            // Step 3: Step forward to counter slot behind counter_fg
            this.customerContainer.setDepth(10);
            this.scene.tweens.add({
              targets: this.customerContainer,
              x: targetX,
              y: 344,
              scaleX: 1,
              scaleY: 1,
              duration: 320,
              ease: 'Back.easeOut',
              onComplete: () => {
                this.cagonPhase = 'returned';
                this.bubbleContainer.setPosition(targetX + 128, 205);
                this.scene.tweens.add({
                  targets: this.bubbleContainer,
                  scale: 1,
                  duration: 260,
                  ease: 'Back.easeOut',
                });
                onReturned();
              },
            });
          },
        });
      },
    });
  }

  public update(deltaMs: number): void {
    if (this.isLeaving) return;

    // 1. Cagon urge countdown before dashing to the Poly
    if (this.order.kind === 'cagon' && this.cagonPhase === 'waiting_urge') {
      this.cagonUrgeElapsedMs += deltaMs;
      if (this.cagonUrgeElapsedMs >= this.cagonUrgeDelayMs) {
        this.callbacks.onCagonUrge(this);
        return;
      }
    }

    // 2. VIP patience countdown
    if (
      this.order.kind === 'vip' &&
      !this.vipExpiredFired &&
      this.vipTotalMs > 0
    ) {
      this.vipRemainingMs = Math.max(0, this.vipRemainingMs - deltaMs);
      const ratio = this.vipRemainingMs / this.vipTotalMs;

      if (this.vipBarFill) {
        this.vipBarFill.width = Math.max(2, 98 * ratio);
        const color =
          ratio > 0.5 ? 0x66bb6a : ratio > 0.25 ? 0xffa726 : 0xef5350;
        this.vipBarFill.setFillStyle(color);
      }
      if (this.vipTimerText) {
        const secs = Math.ceil(this.vipRemainingMs / 1000);
        this.vipTimerText.setText(`${secs}s`);
        this.vipTimerText.setColor(ratio <= 0.25 ? '#c62828' : '#5d3a29');
      }

      if (this.vipRemainingMs <= 0) {
        this.vipExpiredFired = true;
        this.callbacks.onVipTimeout(this);
      }
    }
  }

  public updateHighlightForHeldCake(heldCake: Cake | null): void {
    if (this.isLeaving || !this.canAcceptDelivery()) {
      this.matchRing.setVisible(false);
      return;
    }
    const matches =
      heldCake !== null &&
      heldCake.filling !== undefined &&
      cakesMatch(heldCake, this.order.desiredCake);
    this.matchRing.setVisible(matches);
  }

  public completeOrder(onGone: () => void): number {
    if (this.isLeaving) return 0;
    this.isLeaving = true;
    const reward = this.order.rewardCoins;

    soundManager.playOrderSuccess();

    const label =
      this.order.kind === 'vip'
        ? `¡VIP encantado! +${reward} 🪙`
        : `¡Qué rica! +${reward} 🪙`;

    const popTxt = this.scene.add
      .text(this.currentX + 35, 210, label, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: this.order.kind === 'vip' ? '#b26a00' : '#2e7d32',
        stroke: '#ffffff',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(200);

    this.scene.tweens.add({
      targets: popTxt,
      y: 145,
      alpha: 0,
      duration: 1350,
      ease: 'Cubic.easeOut',
      onComplete: () => popTxt.destroy(),
    });

    this.animateExit(true, onGone);
    return reward;
  }

  public leaveVipTimeout(onGone: () => void): void {
    if (this.isLeaving) return;
    this.isLeaving = true;
    soundManager.playVipLeave();

    const popTxt = this.scene.add
      .text(this.currentX + 45, 208, '¡Uy, tengo prisa! ¡Otro día vuelvo! 💨', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#8d4925',
        stroke: '#ffffff',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(200);

    this.scene.tweens.add({
      targets: popTxt,
      y: 155,
      alpha: 0,
      duration: 1500,
      ease: 'Cubic.easeOut',
      onComplete: () => popTxt.destroy(),
    });

    this.animateExit(false, onGone);
  }

  private animateExit(happyJump: boolean, onGone: () => void): void {
    this.queueTweenCust?.stop();
    this.queueTweenBubble?.stop();
    this.matchRing.setVisible(false);

    this.scene.tweens.add({
      targets: this.bubbleContainer,
      scale: 0,
      alpha: 0,
      duration: 200,
      onComplete: () => this.bubbleContainer.destroy(),
    });

    const slideDown = () => {
      this.scene.tweens.add({
        targets: this.customerContainer,
        y: 410,
        alpha: 0,
        duration: 300,
        onComplete: () => {
          this.customerContainer.destroy();
          onGone();
        },
      });
    };

    if (happyJump) {
      this.scene.tweens.add({
        targets: this.customerContainer,
        y: this.customerContainer.y - 16,
        yoyo: true,
        duration: 130,
        repeat: 1,
        onComplete: slideDown,
      });
    } else {
      slideDown();
    }
  }
}
