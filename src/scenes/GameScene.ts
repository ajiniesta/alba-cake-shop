import Phaser from 'phaser';
import { soundManager } from '../audio/SoundManager';
import {
  applyFilling,
  applyTopping,
  cakesMatch,
  canDeliverCake,
  canUseFillingStation,
  canUseOven,
  canUseToppingStation,
  createBakedBase,
} from '../core/CakeLogic';
import { gameState } from '../core/GameState';
import {
  generateLevelOrders,
  getLevelDefinition,
  LEVELS,
  STATION_TIMINGS_MS,
} from '../core/LevelConfig';
import {
  CakeFilling,
  CakeShape,
  CakeTopping,
  CustomerOrder,
  FILLING_LABELS,
  LevelDefinition,
  SHAPE_LABELS,
  TOPPING_LABELS,
} from '../core/types';
import { AlbaPlayer } from '../entities/AlbaPlayer';
import { CustomerSlot } from '../entities/CustomerSlot';
import { Station } from '../entities/Station';
import { OptionPopup } from '../ui/OptionPopup';

export class GameScene extends Phaser.Scene {
  private levelDef!: LevelDefinition;
  private pendingOrders: CustomerOrder[] = [];
  private customerSlots: CustomerSlot[] = [];
  private stations: Station[] = [];
  private alba!: AlbaPlayer;
  private popup!: OptionPopup;

  private spawnTimerMs = 0;
  private deliveredCount = 0;
  private coinsEarnedToday = 0;
  private levelFinished = false;

  private customersHudText!: Phaser.GameObjects.Text;
  private coinsHudText!: Phaser.GameObjects.Text;
  private toastContainer: Phaser.GameObjects.Container | null = null;

  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };

  constructor() {
    super({ key: 'GameScene' });
  }

  public create(): void {
    this.levelDef = getLevelDefinition(gameState.currentLevel);
    this.pendingOrders = generateLevelOrders(this.levelDef.level);
    this.customerSlots = [];
    this.stations = [];
    this.deliveredCount = 0;
    this.coinsEarnedToday = 0;
    this.levelFinished = false;
    // First customer arrives right away (900ms)
    this.spawnTimerMs = this.levelDef.spawnIntervalMs - 900;

    // 1. Bakery Background & Wooden Service Counter foreground layer
    this.add.image(640, 360, 'bakery_bg').setDepth(0);
    this.add.image(0, 272, 'counter_fg').setOrigin(0, 0).setDepth(20);

    // Click on open kitchen floor to walk freely
    const floorZone = this.add
      .zone(640, 550, 1240, 320)
      .setDepth(1)
      .setInteractive();
    floorZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.levelFinished) return;
      this.popup.close();
      this.alba.walkTo(pointer.worldX, pointer.worldY);
    });

    // 2. Customer waiting slots behind counter
    const slotXs = [145, 455, 765];
    slotXs.forEach((cx, idx) => {
      this.customerSlots.push(
        new CustomerSlot(this, idx, cx, (slot) => this.handleCustomerSelected(slot))
      );
    });

    // 3. Kitchen Stations based on owned counts
    this.buildKitchenStations();

    // 4. Alba player in the center of the kitchen
    this.alba = new AlbaPlayer(this, 640, 465);
    this.popup = new OptionPopup(this);

    // Keyboard support
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.wasd = {
        W: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
    }

    // 5. Top HUD & Day intro banner
    this.buildHud();
    this.showDayIntroBanner();
  }

  private buildKitchenStations(): void {
    const owned = gameState.stations;

    // Middle Row (y = 505): Ovens (up to 3), Support Trays (2), Trash Bin (1)
    const ovenXs = [165, 370, 575];
    for (let i = 0; i < owned.oven; i++) {
      const x = ovenXs[i];
      const y = 505;
      this.stations.push(
        new Station(
          this,
          {
            id: `oven_${i + 1}`,
            kind: 'oven',
            label: owned.oven > 1 ? `Horno ${i + 1}` : 'Horno',
            x,
            y,
            standX: x - 64,
            standY: y + 14,
            durationMs: STATION_TIMINGS_MS.oven,
          },
          (st) => this.handleStationSelected(st)
        )
      );
    }

    const trayXs = [805, 980];
    trayXs.forEach((x, i) => {
      const y = 505;
      this.stations.push(
        new Station(
          this,
          {
            id: `tray_${i + 1}`,
            kind: 'tray',
            label: `Bandeja ${i + 1}`,
            x,
            y,
            standX: x - 58,
            standY: y + 14,
          },
          (st) => this.handleStationSelected(st)
        )
      );
    });

    this.stations.push(
      new Station(
        this,
        {
          id: 'trash_1',
          kind: 'trash',
          label: 'Papelera',
          x: 1160,
          y: 505,
          standX: 1102,
          standY: 518,
        },
        (st) => this.handleStationSelected(st)
      )
    );

    // Bottom Row (y = 648): Filling Stations (up to 3), Topping Stations (up to 2)
    const fillingXs = [185, 405, 625];
    for (let i = 0; i < owned.filling; i++) {
      const x = fillingXs[i];
      const y = 648;
      this.stations.push(
        new Station(
          this,
          {
            id: `filling_${i + 1}`,
            kind: 'filling',
            label: owned.filling > 1 ? `Relleno ${i + 1}` : 'Relleno',
            x,
            y,
            standX: x - 66,
            standY: y + 12,
            durationMs: STATION_TIMINGS_MS.filling,
          },
          (st) => this.handleStationSelected(st)
        )
      );
    }

    const toppingXs = [875, 1100];
    const toppingsLocked = this.levelDef.allowedToppings.length === 0;
    for (let i = 0; i < owned.topping; i++) {
      const x = toppingXs[i];
      const y = 648;
      this.stations.push(
        new Station(
          this,
          {
            id: `topping_${i + 1}`,
            kind: 'topping',
            label: owned.topping > 1 ? `Decoración ${i + 1}` : 'Decoración',
            x,
            y,
            standX: x - 66,
            standY: y + 12,
            durationMs: STATION_TIMINGS_MS.topping,
            lockedMessage: toppingsLocked ? 'Día 2 🔒' : undefined,
          },
          (st) => this.handleStationSelected(st)
        )
      );
    }
  }

  private buildHud(): void {
    const hudBar = this.add
      .rectangle(640, 32, 1244, 48, 0xfffaf6, 0.94)
      .setStrokeStyle(3, 0x5d3a29)
      .setDepth(900);

    const dayTxt = this.add
      .text(38, 32, `🎂 Día ${this.levelDef.level} de ${LEVELS.length}`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#5d2e1e',
      })
      .setOrigin(0, 0.5)
      .setDepth(901);

    this.customersHudText = this.add
      .text(
        335,
        32,
        `👤 Clientes atendidos: 0 / ${this.levelDef.totalCustomers}`,
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '19px',
          fontStyle: 'bold',
          color: '#4e2c1e',
        }
      )
      .setOrigin(0, 0.5)
      .setDepth(901);

    this.add.image(760, 32, 'ui_coin').setScale(0.45).setDepth(901);
    this.coinsHudText = this.add
      .text(782, 32, `${gameState.coins} monedas`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#6b4200',
      })
      .setOrigin(0, 0.5)
      .setDepth(901);

    // Sound toggle
    const muteTxt = this.add
      .text(1085, 32, soundManager.isMuted ? '🔇' : '🔊', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '22px',
      })
      .setOrigin(0.5)
      .setDepth(901)
      .setInteractive({ useHandCursor: true });

    muteTxt.on('pointerdown', () => {
      const m = soundManager.toggleMute();
      muteTxt.setText(m ? '🔇' : '🔊');
      if (!m) soundManager.playClick();
    });

    // Menu button
    const menuBtn = this.add
      .text(1190, 32, '🏠 Menú', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#4e2c1e',
        backgroundColor: '#ffe0eb',
        padding: { x: 10, y: 5 },
      })
      .setOrigin(0.5)
      .setDepth(901)
      .setInteractive({ useHandCursor: true });

    menuBtn.on('pointerdown', () => {
      soundManager.playClick();
      this.scene.start('TitleScene');
    });

    // Prevent clicks on HUD from triggering kitchen movement
    hudBar.setInteractive();
    void dayTxt;
  }

  private showDayIntroBanner(): void {
    const bg = this.add
      .rectangle(640, 102, 680, 68, 0xfff8fb, 0.96)
      .setStrokeStyle(3, 0xe07a9a);
    const title = this.add
      .text(640, 88, this.levelDef.title, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#5d2e1e',
      })
      .setOrigin(0.5);
    const sub = this.add
      .text(640, 114, this.levelDef.subtitle, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '14px',
        color: '#6d4c41',
      })
      .setOrigin(0.5);

    const banner = this.add.container(0, 0, [bg, title, sub]).setDepth(850);

    this.tweens.add({
      targets: banner,
      alpha: 0,
      y: -18,
      delay: 3400,
      duration: 500,
      onComplete: () => banner.destroy(),
    });
  }

  private showToast(message: string): void {
    if (this.toastContainer) {
      this.toastContainer.destroy();
      this.toastContainer = null;
    }

    const bg = this.add
      .rectangle(0, 0, Math.max(320, message.length * 9.5 + 36), 42, 0x4e2c1e, 0.92)
      .setStrokeStyle(2.5, 0xffe0b2);
    const txt = this.add
      .text(0, 0, message, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#fff8e1',
      })
      .setOrigin(0.5);

    this.toastContainer = this.add
      .container(640, 88, [bg, txt])
      .setDepth(880)
      .setScale(0.85);

    this.tweens.add({
      targets: this.toastContainer,
      scale: 1,
      duration: 140,
      ease: 'Back.easeOut',
    });

    const ref = this.toastContainer;
    this.time.delayedCall(2300, () => {
      if (this.toastContainer === ref) {
        ref.destroy();
        this.toastContainer = null;
      }
    });
  }

  private handleStationSelected(station: Station): void {
    if (this.levelFinished) return;
    this.popup.close();

    if (station.lockedMessage) {
      soundManager.playGentleHint();
      this.showToast('Las decoraciones opcionales se desbloquean en el Día 2.');
      return;
    }

    this.alba.walkTo(station.standX, station.standY, () => {
      this.interactWithStation(station);
    });
  }

  private interactWithStation(station: Station): void {
    if (this.levelFinished) return;
    const held = this.alba.getCake();
    const status = station.getStatus();

    // 1. Trash bin
    if (station.kind === 'trash') {
      if (held) {
        this.alba.setCake(null);
        soundManager.playTrash();
        this.showToast('Tarta descartada en la papelera.');
        this.refreshCustomerHighlights();
      } else {
        soundManager.playGentleHint();
        this.showToast('Alba tiene las manos libres.');
      }
      return;
    }

    // 2. Support tray (swap / place / pick up)
    if (station.kind === 'tray') {
      if (status === 'idle' && held) {
        station.placeOnTray(held);
        this.alba.setCake(null);
        soundManager.playPickUp();
        this.refreshCustomerHighlights();
      } else if (status === 'ready' && !held) {
        const picked = station.takeCake();
        this.alba.setCake(picked);
        this.refreshCustomerHighlights();
      } else if (status === 'ready' && held) {
        const onTray = station.takeCake();
        station.placeOnTray(held);
        this.alba.setCake(onTray);
        this.refreshCustomerHighlights();
      } else {
        soundManager.playGentleHint();
        this.showToast('Usa esta bandeja para dejar una tarta mientras haces otra.');
      }
      return;
    }

    // 3. Processing stations: if working, let player know
    if (status === 'working') {
      this.showToast('¡En marcha! Mientras termina puedes usar otra estación.');
      return;
    }

    // 4. If ready to pick up
    if (status === 'ready') {
      if (held) {
        soundManager.playGentleHint();
        this.showToast('¡Tienes las manos ocupadas! Deja tu tarta en una bandeja o entrégala.');
        return;
      }
      const finishedCake = station.takeCake();
      this.alba.setCake(finishedCake);
      this.refreshCustomerHighlights();
      return;
    }

    // 5. Station is idle -> open selector popup if Alba meets requirements
    if (station.kind === 'oven') {
      if (!canUseOven(held)) {
        soundManager.playGentleHint();
        this.showToast('Deja primero la tarta que llevas antes de hornear otra.');
        return;
      }

      const options = this.levelDef.allowedShapes.map((shape) => ({
        id: shape,
        label: SHAPE_LABELS[shape],
        iconKey: `icon_shape_${shape}`,
      }));

      this.popup.show(station.x, station.y, '¿Qué forma horneamos?', options, (picked) => {
        const base = createBakedBase(picked as CakeShape);
        station.startProcessing(base);
      });
      return;
    }

    if (station.kind === 'filling') {
      if (!canUseFillingStation(held) || !held) {
        soundManager.playGentleHint();
        this.showToast(
          held
            ? 'Esta tarta ya tiene relleno. ¡Llévala a decorar o al cliente!'
            : '¡Primero hornea un bizcocho en el Horno!'
        );
        return;
      }

      const options = this.levelDef.allowedFillings.map((filling) => ({
        id: filling,
        label: FILLING_LABELS[filling],
        iconKey: `icon_filling_${filling}`,
      }));

      this.popup.show(station.x, station.y, 'Elige el relleno:', options, (picked) => {
        const current = this.alba.getCake();
        if (!current || current.filling) return;
        const filled = applyFilling(current, picked as CakeFilling);
        this.alba.setCake(null);
        this.refreshCustomerHighlights();
        station.startProcessing(filled);
      });
      return;
    }

    if (station.kind === 'topping') {
      if (
        !canUseToppingStation(held, this.levelDef.allowedToppings.length) ||
        !held
      ) {
        soundManager.playGentleHint();
        if (!held) {
          this.showToast('Trae una tarta ya rellena para decorarla.');
        } else if (!held.filling) {
          this.showToast('¡Antes de decorar, ponle relleno en la Estación de Relleno!');
        } else {
          this.showToast('Esta tarta ya lleva todas las decoraciones disponibles.');
        }
        return;
      }

      const options = this.levelDef.allowedToppings.map((topping) => {
        const alreadyHas = held.toppings.includes(topping);
        return {
          id: topping,
          label: TOPPING_LABELS[topping],
          iconKey: `icon_topping_${topping}`,
          disabled: alreadyHas,
          badgeText: alreadyHas ? `✓ ${TOPPING_LABELS[topping]}` : TOPPING_LABELS[topping],
        };
      });

      this.popup.show(station.x, station.y, 'Añade decoración:', options, (picked) => {
        const current = this.alba.getCake();
        if (!current || !current.filling) return;
        const decorated = applyTopping(current, picked as CakeTopping);
        this.alba.setCake(null);
        this.refreshCustomerHighlights();
        station.startProcessing(decorated);
      });
    }
  }

  private handleCustomerSelected(slot: CustomerSlot): void {
    if (this.levelFinished) return;
    this.popup.close();

    this.alba.walkTo(slot.standX, slot.standY, () => {
      const order = slot.getOrder();
      if (!order) return;

      const held = this.alba.getCake();
      if (!canDeliverCake(held) || !held) {
        soundManager.playGentleHint();
        this.showToast(
          held
            ? '¡Falta ponerle el relleno a la tarta antes de entregarla!'
            : 'Prepara la tarta del bocadillo y tráela aquí al mostrador.'
        );
        return;
      }

      if (!cakesMatch(held, order.desiredCake)) {
        soundManager.playGentleHint();
        const wantedExtras =
          order.desiredCake.toppings.length > 0
            ? ` con ${order.desiredCake.toppings.map((t) => TOPPING_LABELS[t]).join(' y ')}`
            : ' sin extras';
        this.showToast(
          `Este cliente pide: ${SHAPE_LABELS[order.desiredCake.shape]} de ${
            FILLING_LABELS[order.desiredCake.filling]
          }${wantedExtras}.`
        );
        return;
      }

      // Exact match -> Deliver!
      this.alba.setCake(null);
      this.refreshCustomerHighlights();
      const reward = slot.completeOrder(() => {
        this.checkNextSpawnOrCompletion();
      });

      this.deliveredCount += 1;
      this.coinsEarnedToday += reward;
      gameState.recordOrderCompleted(reward);

      this.customersHudText.setText(
        `👤 Clientes atendidos: ${this.deliveredCount} / ${this.levelDef.totalCustomers}`
      );
      this.coinsHudText.setText(`${gameState.coins} monedas`);

      this.tweens.add({
        targets: this.coinsHudText,
        scale: 1.22,
        yoyo: true,
        duration: 150,
      });
    });
  }

  private refreshCustomerHighlights(): void {
    const held = this.alba.getCake();
    for (const slot of this.customerSlots) {
      slot.updateHighlightForHeldCake(held);
    }
  }

  private checkNextSpawnOrCompletion(): void {
    if (
      this.deliveredCount >= this.levelDef.totalCustomers &&
      this.pendingOrders.length === 0
    ) {
      this.finishLevel();
      return;
    }

    // Smart pacing: if nobody is waiting at the counter, bring next customer within 1.2s!
    const someoneWaiting = this.customerSlots.some((s) => !s.isEmpty());
    if (!someoneWaiting && this.pendingOrders.length > 0) {
      this.spawnTimerMs = Math.max(
        this.spawnTimerMs,
        this.levelDef.spawnIntervalMs - 1200
      );
    }
  }

  private trySpawnCustomer(): void {
    if (this.pendingOrders.length === 0) return;
    const freeSlot = this.customerSlots.find((s) => s.isEmpty());
    if (!freeSlot) return;

    const nextOrder = this.pendingOrders.shift()!;
    freeSlot.spawnCustomer(nextOrder, (slot) => this.handleCustomerSelected(slot));
    freeSlot.updateHighlightForHeldCake(this.alba.getCake());
    this.spawnTimerMs = 0;
  }

  private finishLevel(): void {
    if (this.levelFinished) return;
    this.levelFinished = true;
    this.popup.close();
    soundManager.playLevelComplete();

    const { finishedAllLevels, nextLevel } = gameState.advanceAfterLevelComplete();

    const overlay = this.add
      .rectangle(640, 360, 1280, 720, 0x3b1f14, 0.48)
      .setDepth(920)
      .setInteractive();

    const card = this.add
      .rectangle(0, 0, 620, 390, 0xfffaf6, 0.99)
      .setStrokeStyle(5, 0x5d3a29);

    const title = this.add
      .text(0, -135, `🎉 ¡Día ${this.levelDef.level} Completado! 🎉`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#4e2c1e',
      })
      .setOrigin(0.5);

    const stats = this.add
      .text(
        0,
        -25,
        `Tartas entregadas hoy: ${this.deliveredCount}\nMonedas ganadas hoy: +${this.coinsEarnedToday} 🪙\nAhorro total de la tienda: ${gameState.coins} 🪙`,
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '21px',
          fontStyle: 'bold',
          color: '#6d4c41',
          align: 'center',
          lineSpacing: 12,
        }
      )
      .setOrigin(0.5);

    const btnLabel = finishedAllLevels
      ? '🏆 ¡Ver Gran Fiesta Final! ▶'
      : `🛒 Ir a la Tienda (Preparar Día ${nextLevel}) ▶`;

    const btnBg = this.add
      .rectangle(0, 118, 440, 62, 0x66bb6a)
      .setStrokeStyle(3.5, 0x3e2723)
      .setInteractive({ useHandCursor: true });

    const btnTxt = this.add
      .text(0, 118, btnLabel, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#2e5730',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    btnBg.on('pointerdown', () => {
      soundManager.playClick();
      if (finishedAllLevels) {
        this.scene.start('VictoryScene');
      } else {
        this.scene.start('ShopScene');
      }
    });

    const modal = this.add
      .container(640, 360, [card, title, stats, btnBg, btnTxt])
      .setDepth(930)
      .setScale(0.7);

    this.tweens.add({
      targets: modal,
      scale: 1,
      duration: 280,
      ease: 'Back.easeOut',
    });

    void overlay;
  }

  public update(_time: number, deltaMs: number): void {
    if (this.levelFinished) return;

    this.alba.update(deltaMs, this.cursors, this.wasd);

    for (const st of this.stations) {
      st.update(deltaMs);
    }

    if (this.pendingOrders.length > 0) {
      this.spawnTimerMs += deltaMs;
      if (this.spawnTimerMs >= this.levelDef.spawnIntervalMs) {
        this.trySpawnCustomer();
      }
    }
  }
}
