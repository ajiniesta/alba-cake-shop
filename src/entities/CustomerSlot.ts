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

export class CustomerSlot {
  public readonly index: number;
  public readonly customerX: number;
  public readonly standX: number;
  public readonly standY: number;

  private currentOrder: CustomerOrder | null = null;
  private customerContainer: Phaser.GameObjects.Container | null = null;
  private bubbleContainer: Phaser.GameObjects.Container | null = null;
  private matchRing: Phaser.GameObjects.Rectangle | null = null;
  private isLeaving = false;

  constructor(
    private readonly scene: Phaser.Scene,
    index: number,
    customerX: number,
    onSelectSlot: (slot: CustomerSlot) => void
  ) {
    this.index = index;
    this.customerX = customerX;
    this.standX = customerX + 45;
    this.standY = 408;

    // Invisible clickable delivery zone on the counter in front of this slot
    const counterZone = scene.add
      .zone(customerX + 45, 315, 250, 140)
      .setDepth(45)
      .setInteractive({ useHandCursor: true });

    counterZone.on('pointerdown', () => {
      if (this.currentOrder && !this.isLeaving) {
        soundManager.playClick();
        onSelectSlot(this);
      }
    });
  }

  public isEmpty(): boolean {
    return this.currentOrder === null && !this.isLeaving;
  }

  public getOrder(): CustomerOrder | null {
    return this.currentOrder;
  }

  public spawnCustomer(
    order: CustomerOrder,
    onSelectSlot: (slot: CustomerSlot) => void
  ): void {
    this.currentOrder = order;
    this.isLeaving = false;

    // 1. Customer sprite behind wooden counter (counter_fg is at depth 20, customer at depth 10)
    const sprite = this.scene.add
      .image(0, 0, `customer_${order.customerVariant}`)
      .setOrigin(0.5, 1)
      .setScale(0.84);

    this.customerContainer = this.scene.add
      .container(this.customerX, 415, [sprite])
      .setDepth(10)
      .setAlpha(0);

    this.scene.tweens.add({
      targets: this.customerContainer,
      y: 344,
      alpha: 1,
      duration: 480,
      ease: 'Back.easeOut',
    });

    // Gentle idle breathing
    this.scene.tweens.add({
      targets: sprite,
      scaleY: 0.86,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 2. Order Speech Bubble to the right of the customer (depth 35, above counter)
    const bx = this.customerX + 128;
    const by = 205;
    const bw = 158;
    const bh = 128;

    this.matchRing = this.scene.add
      .rectangle(0, 0, bw + 10, bh + 10, 0x81c784, 0.35)
      .setStrokeStyle(3.5, 0x2e7d32)
      .setVisible(false);

    // Speech pointer triangle pointing left to the customer
    const pointer = this.scene.add
      .triangle(-bw / 2 - 7, 16, 0, 10, 16, 0, 16, 20, 0xffffff)
      .setStrokeStyle(3, 0x5d3a29);

    const card = this.scene.add
      .rectangle(0, 0, bw, bh, 0xffffff, 0.98)
      .setStrokeStyle(3, 0x5d3a29);

    const cakeImg = this.scene.add
      .image(-30, -14, getCakeTextureKey(order.desiredCake))
      .setScale(0.56);

    // Mini recipe badges on the right side of the bubble so shape + filling + toppings are unmistakable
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
      const iy = -34 + row * 30;
      const bg = this.scene.add
        .circle(ix, iy, 13, 0xfff4f8)
        .setStrokeStyle(1.5, 0xd8a3b4);
      const ic = this.scene.add.image(ix, iy, iconKey).setScale(0.24);
      miniBadges.push(bg, ic);
    });

    // Concise readable description at bottom of speech bubble
    const toppingsText =
      order.desiredCake.toppings.length > 0
        ? ' + ' + order.desiredCake.toppings.map((t) => TOPPING_LABELS[t]).join(', ')
        : '';
    const desc = `${SHAPE_LABELS[order.desiredCake.shape]} · ${
      FILLING_LABELS[order.desiredCake.filling]
    }${toppingsText}`;

    const descText = this.scene.add
      .text(0, 36, desc, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#4e2c1e',
        align: 'center',
        wordWrap: { width: bw - 14 },
      })
      .setOrigin(0.5);

    const pricePill = this.scene.add
      .rectangle(46, -54, 56, 22, 0xfff3bf)
      .setStrokeStyle(2, 0xe09f3e);
    const priceTxt = this.scene.add
      .text(46, -54, `+${order.rewardCoins} 🪙`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#6b4200',
      })
      .setOrigin(0.5);

    const hitBubble = this.scene.add
      .zone(0, 0, bw + 20, bh + 20)
      .setInteractive({ useHandCursor: true });
    hitBubble.on('pointerdown', () => {
      if (this.currentOrder && !this.isLeaving) {
        soundManager.playClick();
        onSelectSlot(this);
      }
    });

    this.bubbleContainer = this.scene.add
      .container(bx, by, [
        this.matchRing,
        pointer,
        card,
        cakeImg,
        ...miniBadges,
        descText,
        pricePill,
        priceTxt,
        hitBubble,
      ])
      .setDepth(35)
      .setScale(0);

    this.scene.tweens.add({
      targets: this.bubbleContainer,
      scale: 1,
      delay: 220,
      duration: 300,
      ease: 'Back.easeOut',
    });
  }

  public updateHighlightForHeldCake(heldCake: Cake | null): void {
    if (!this.matchRing || !this.currentOrder || this.isLeaving) return;
    const matches =
      heldCake !== null &&
      heldCake.filling !== undefined &&
      cakesMatch(heldCake, this.currentOrder.desiredCake);
    this.matchRing.setVisible(matches);
  }

  public completeOrder(onGone: () => void): number {
    if (!this.currentOrder) return 0;
    const reward = this.currentOrder.rewardCoins;
    this.currentOrder = null;
    this.isLeaving = true;

    soundManager.playOrderSuccess();

    // Floating celebration text + hearts/stars
    const popTxt = this.scene.add
      .text(this.customerX + 35, 210, `¡Qué rica! +${reward} 🪙`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#2e7d32',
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

    if (this.bubbleContainer) {
      const bubble = this.bubbleContainer;
      this.bubbleContainer = null;
      this.matchRing = null;
      this.scene.tweens.add({
        targets: bubble,
        scale: 0,
        alpha: 0,
        duration: 220,
        onComplete: () => bubble.destroy(),
      });
    }

    if (this.customerContainer) {
      const cust = this.customerContainer;
      this.customerContainer = null;
      this.scene.tweens.add({
        targets: cust,
        y: cust.y - 16,
        yoyo: true,
        duration: 140,
        repeat: 1,
        onComplete: () => {
          this.scene.tweens.add({
            targets: cust,
            y: 410,
            alpha: 0,
            duration: 320,
            onComplete: () => {
              cust.destroy();
              this.isLeaving = false;
              onGone();
            },
          });
        },
      });
    } else {
      this.isLeaving = false;
      onGone();
    }

    return reward;
  }
}
