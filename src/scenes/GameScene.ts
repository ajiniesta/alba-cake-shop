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
  getAlbaWalkSpeed,
  getFillingDurationMs,
  getToppingDurationMs,
} from '../core/CakeLogic';
import { gameState } from '../core/GameState';
import {
  generateLevelOrders,
  getLevelDefinition,
  LEVELS,
  pickCagonDialogue,
  STATION_TIMINGS_MS,
} from '../core/LevelConfig';
import {
  CakeFilling,
  CakeShape,
  CakeTopping,
  CustomerOrder,
  DialogueLine,
  FILLING_LABELS,
  LevelDefinition,
  SHAPE_LABELS,
  TOPPING_LABELS,
} from '../core/types';
import { AlbaPlayer } from '../entities/AlbaPlayer';
import { CustomerActor } from '../entities/CustomerSlot';
import { PolyToilet } from '../entities/PolyToilet';
import { Station } from '../entities/Station';
import { OptionPopup } from '../ui/OptionPopup';

export class GameScene extends Phaser.Scene {
  private static readonly QUEUE_SLOT_XS = [145, 455, 765];

  private levelDef!: LevelDefinition;
  private pendingOrders: CustomerOrder[] = [];
  private counterQueue: CustomerActor[] = [];
  private activePolyCustomer: CustomerActor | null = null;
  private polyToilet!: PolyToilet;
  private stations: Station[] = [];
  private alba!: AlbaPlayer;
  private popup!: OptionPopup;

  private spawnTimerMs = 0;
  private deliveredCount = 0;
  private missedVipCount = 0;
  private resolvedCount = 0;
  private coinsEarnedToday = 0;
  private levelFinished = false;

  private customersHudText!: Phaser.GameObjects.Text;
  private coinsHudText!: Phaser.GameObjects.Text;
  private toastContainer: Phaser.GameObjects.Container | null = null;

  private activeDialogueBubble: {
    container: Phaser.GameObjects.Container;
    speaker: 'alba' | 'customer';
    actor: CustomerActor;
  } | null = null;
  private dialogueTimers: Phaser.Time.TimerEvent[] = [];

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
    this.counterQueue = [];
    this.activePolyCustomer = null;
    this.stations = [];
    this.deliveredCount = 0;
    this.missedVipCount = 0;
    this.resolvedCount = 0;
    this.coinsEarnedToday = 0;
    this.levelFinished = false;
    this.clearDialogueSequence();

    // First customer arrives right away (900ms)
    this.spawnTimerMs = this.levelDef.spawnIntervalMs - 900;

    // 1. Bakery Background, Poly portable toilet in the back, & Wooden Service Counter foreground
    this.add.image(640, 360, 'bakery_bg').setDepth(0);

    this.polyToilet = new PolyToilet(this, 1115, 268, (occupied) => {
      if (occupied) {
        this.showToast(
          '🚽 ¡El Poly está ocupado! No se puede entregar el pedido hasta que salga.'
        );
      } else {
        this.showToast(
          '🚽 Poly portátil de la pastelería (¡listo por si algún cliente tiene un apretón!).'
        );
      }
    });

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

    // 2. Counter delivery click zones mapped dynamically to the left-packed queue
    GameScene.QUEUE_SLOT_XS.forEach((slotX, idx) => {
      const counterZone = this.add
        .zone(slotX + 45, 315, 250, 140)
        .setDepth(45)
        .setInteractive({ useHandCursor: true });

      counterZone.on('pointerdown', () => {
        if (this.levelFinished) return;
        const actor = this.counterQueue[idx];
        if (actor && actor.isAtCounter()) {
          soundManager.playClick();
          this.handleCustomerSelected(actor);
        }
      });
    });

    // 3. Kitchen Stations based on owned counts & helper upgrades
    this.buildKitchenStations();

    // 4. Alba player in the center of the kitchen with speed boots upgrade applied
    const bootsLevel = gameState.upgrades.speedBoots;
    this.alba = new AlbaPlayer(
      this,
      640,
      465,
      getAlbaWalkSpeed(bootsLevel),
      bootsLevel
    );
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
    const upgrades = gameState.upgrades;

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
    const fillingDuration = getFillingDurationMs(upgrades.fillingRobot);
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
            durationMs: fillingDuration,
            helperLevel: upgrades.fillingRobot,
          },
          (st) => this.handleStationSelected(st)
        )
      );
    }

    const toppingXs = [875, 1100];
    const toppingsLocked = this.levelDef.allowedToppings.length === 0;
    const toppingDuration = getToppingDurationMs(upgrades.toppingAi);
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
            durationMs: toppingDuration,
            helperLevel: upgrades.toppingAi,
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
        `👤 Clientes: 0 / ${this.levelDef.totalCustomers}`,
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
      this.clearDialogueSequence();
      this.scene.start('TitleScene');
    });

    // Prevent clicks on HUD from triggering kitchen movement
    hudBar.setInteractive();
    void dayTxt;
  }

  private updateCustomersHud(): void {
    this.customersHudText.setText(
      `👤 Clientes: ${this.resolvedCount} / ${this.levelDef.totalCustomers}`
    );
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
      .rectangle(0, 0, Math.max(320, message.length * 9.2 + 38), 42, 0x4e2c1e, 0.92)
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
    this.time.delayedCall(2400, () => {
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

  private removeFromQueueAndCompact(actor: CustomerActor): void {
    const idx = this.counterQueue.indexOf(actor);
    if (idx === -1) return;

    this.counterQueue.splice(idx, 1);

    // Every remaining customer to the right shifts left without leaving any gaps
    for (let i = 0; i < this.counterQueue.length; i++) {
      this.counterQueue[i].moveToQueuePosition(i, GameScene.QUEUE_SLOT_XS[i]);
    }
  }

  private handleCustomerSelected(actor: CustomerActor): void {
    if (this.levelFinished || !actor.isAtCounter()) return;
    this.popup.close();

    const tryInteractAtCounter = () => {
      if (this.levelFinished || !actor.isAtCounter()) return;

      // If the queue shifted left while Alba was walking over, finish walking to new standX
      if (Math.abs(this.alba.x - actor.standX) > 35) {
        this.alba.walkTo(actor.standX, actor.standY, tryInteractAtCounter);
        return;
      }

      // If this is a "cagon" customer who hasn't gone to the Poly yet, trigger their urge immediately!
      if (actor.needsImmediatePolyTrip()) {
        soundManager.playGentleHint();
        this.showToast(
          '🚽 ¡Espera! ¡Al cliente le ha entrado un apretón y corre al Poly!'
        );
        actor.triggerImmediatePolyUrge();
        return;
      }

      if (!actor.canAcceptDelivery()) {
        soundManager.playGentleHint();
        this.showToast(
          '🚽 No puedes entregar el pedido hasta que el cliente salga del Poly.'
        );
        return;
      }

      const order = actor.order;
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

      // Exact match -> Deliver and immediately shift queue left!
      this.alba.setCake(null);
      this.removeFromQueueAndCompact(actor);
      this.refreshCustomerHighlights();

      const reward = actor.completeOrder(() => {
        this.checkNextSpawnOrCompletion();
      });

      this.deliveredCount += 1;
      this.resolvedCount += 1;
      this.coinsEarnedToday += reward;
      gameState.recordOrderCompleted(reward);

      this.updateCustomersHud();
      this.coinsHudText.setText(`${gameState.coins} monedas`);

      this.tweens.add({
        targets: this.coinsHudText,
        scale: 1.22,
        yoyo: true,
        duration: 150,
      });
    };

    this.alba.walkTo(actor.standX, actor.standY, tryInteractAtCounter);
  }

  private handleVipTimeout(actor: CustomerActor): void {
    if (this.levelFinished || actor.isLeavingNow) return;

    this.removeFromQueueAndCompact(actor);
    this.refreshCustomerHighlights();

    this.missedVipCount += 1;
    this.resolvedCount += 1;
    this.updateCustomersHud();
    this.showToast('👑 ¡Un cliente VIP tenía mucha prisa y se ha marchado!');

    actor.leaveVipTimeout(() => {
      this.checkNextSpawnOrCompletion();
    });
  }

  private handleCagonUrge(actor: CustomerActor): void {
    if (this.levelFinished || this.activePolyCustomer) return;

    this.activePolyCustomer = actor;
    // Remove from queue so customers to their right advance left immediately
    this.removeFromQueueAndCompact(actor);
    this.refreshCustomerHighlights();

    actor.startWalkToPoly(this.polyToilet.x, this.polyToilet.y, () => {
      if (this.levelFinished) return;
      this.polyToilet.setOccupied(true);

      // Stay inside the Poly for ~5.2s, then come out to the end of the queue
      this.time.delayedCall(5200, () => {
        if (this.levelFinished) return;
        this.polyToilet.setOccupied(false);

        const tailIndex = this.counterQueue.length;
        const tailX =
          GameScene.QUEUE_SLOT_XS[
            Math.min(tailIndex, GameScene.QUEUE_SLOT_XS.length - 1)
          ];
        this.counterQueue.push(actor);
        this.activePolyCustomer = null;

        actor.returnFromPolyToQueue(
          this.polyToilet.x,
          this.polyToilet.y,
          tailIndex,
          tailX,
          () => {
            if (this.levelFinished) return;
            actor.updateHighlightForHeldCake(this.alba.getCake());
            this.playCagonConversation(actor);
          }
        );
      });
    });
  }

  private clearDialogueSequence(): void {
    for (const timer of this.dialogueTimers) {
      timer.remove(false);
    }
    this.dialogueTimers = [];
    if (this.activeDialogueBubble) {
      this.activeDialogueBubble.container.destroy();
      this.activeDialogueBubble = null;
    }
  }

  private playCagonConversation(actor: CustomerActor): void {
    this.clearDialogueSequence();
    const dialogue = pickCagonDialogue();
    const stepDurationMs = 2350;

    dialogue.lines.forEach((line, idx) => {
      const timer = this.time.delayedCall(idx * stepDurationMs, () => {
        if (this.levelFinished) return;
        this.showDialogueLineBubble(line, actor, stepDurationMs - 180);
      });
      this.dialogueTimers.push(timer);
    });
  }

  private showDialogueLineBubble(
    line: DialogueLine,
    actor: CustomerActor,
    visibleMs: number
  ): void {
    if (this.activeDialogueBubble) {
      this.activeDialogueBubble.container.destroy();
      this.activeDialogueBubble = null;
    }

    const isAlba = line.speaker === 'alba';
    soundManager.playDialogueBlip(isAlba);

    const speakerPrefix = isAlba ? '👩‍🍳 Repostera:' : '🧑 Cliente:';
    const bubbleWidth = Math.min(
      430,
      Math.max(250, (speakerPrefix.length + line.text.length) * 8.2 + 40)
    );
    const bubbleHeight = 62;

    const fillColor = isAlba ? 0xfff0f6 : 0xfffde7;
    const strokeColor = isAlba ? 0xd81b60 : 0x6d4c41;

    const shadow = this.add.rectangle(
      3,
      4,
      bubbleWidth,
      bubbleHeight,
      0x3b1f14,
      0.18
    );
    const bg = this.add
      .rectangle(0, 0, bubbleWidth, bubbleHeight, fillColor, 0.98)
      .setStrokeStyle(3, strokeColor);

    const tail = this.add
      .triangle(0, bubbleHeight / 2 + 7, 0, 0, 16, 0, 8, 13, fillColor)
      .setStrokeStyle(2.5, strokeColor);

    const headerTxt = this.add
      .text(-bubbleWidth / 2 + 14, -15, speakerPrefix, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: isAlba ? '#ad1457' : '#5d4037',
      })
      .setOrigin(0, 0.5);

    const bodyTxt = this.add
      .text(0, 8, line.text, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#3e2217',
        align: 'center',
        wordWrap: { width: bubbleWidth - 24 },
      })
      .setOrigin(0.5);

    const pos = this.computeDialogueBubblePos(line.speaker, actor);

    const container = this.add
      .container(pos.x, pos.y, [shadow, tail, bg, headerTxt, bodyTxt])
      .setDepth(860)
      .setScale(0.5);

    this.tweens.add({
      targets: container,
      scale: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });

    const bubbleRef = { container, speaker: line.speaker, actor };
    this.activeDialogueBubble = bubbleRef;

    const hideTimer = this.time.delayedCall(visibleMs, () => {
      if (this.activeDialogueBubble === bubbleRef) {
        this.activeDialogueBubble = null;
        this.tweens.add({
          targets: container,
          scale: 0.7,
          alpha: 0,
          duration: 140,
          onComplete: () => container.destroy(),
        });
      }
    });
    this.dialogueTimers.push(hideTimer);
  }

  private computeDialogueBubblePos(
    speaker: 'alba' | 'customer',
    actor: CustomerActor
  ): { x: number; y: number } {
    if (speaker === 'alba') {
      return {
        x: Phaser.Math.Clamp(this.alba.x, 220, 1060),
        y: Phaser.Math.Clamp(this.alba.y - 196, 130, 470),
      };
    }
    return {
      x: Phaser.Math.Clamp(actor.customerX + 36, 210, 1040),
      y: 120,
    };
  }

  private refreshCustomerHighlights(): void {
    const held = this.alba.getCake();
    for (const actor of this.counterQueue) {
      actor.updateHighlightForHeldCake(held);
    }
  }

  private checkNextSpawnOrCompletion(): void {
    if (
      this.resolvedCount >= this.levelDef.totalCustomers &&
      this.pendingOrders.length === 0 &&
      this.counterQueue.length === 0 &&
      !this.activePolyCustomer
    ) {
      this.finishLevel();
      return;
    }

    // Smart pacing: if nobody is waiting at the counter or in the Poly, bring next customer within 1.2s
    const someoneActive =
      this.counterQueue.length > 0 || this.activePolyCustomer !== null;
    if (!someoneActive && this.pendingOrders.length > 0) {
      this.spawnTimerMs = Math.max(
        this.spawnTimerMs,
        this.levelDef.spawnIntervalMs - 1200
      );
    }
  }

  private trySpawnCustomer(): void {
    if (this.pendingOrders.length === 0) return;

    // Reserve capacity for any customer currently inside the Poly so they always fit back at the tail
    const totalActive =
      this.counterQueue.length + (this.activePolyCustomer ? 1 : 0);
    if (totalActive >= GameScene.QUEUE_SLOT_XS.length) return;

    const nextOrder = this.pendingOrders.shift()!;
    const queueIndex = this.counterQueue.length;
    const slotX = GameScene.QUEUE_SLOT_XS[queueIndex];

    const actor = new CustomerActor(this, nextOrder, queueIndex, slotX, {
      onSelect: (a) => this.handleCustomerSelected(a),
      onVipTimeout: (a) => this.handleVipTimeout(a),
      onCagonUrge: (a) => this.handleCagonUrge(a),
    });

    this.counterQueue.push(actor);
    actor.updateHighlightForHeldCake(this.alba.getCake());
    this.spawnTimerMs = 0;
  }

  private finishLevel(): void {
    if (this.levelFinished) return;
    this.levelFinished = true;
    this.popup.close();
    this.clearDialogueSequence();
    soundManager.playLevelComplete();

    const { finishedAllLevels } = gameState.advanceAfterLevelComplete();

    const overlay = this.add
      .rectangle(640, 360, 1280, 720, 0x3b1f14, 0.48)
      .setDepth(920)
      .setInteractive();

    const card = this.add
      .rectangle(0, 0, 620, 405, 0xfffaf6, 0.99)
      .setStrokeStyle(5, 0x5d3a29);

    const title = this.add
      .text(0, -142, `🎉 ¡Día ${this.levelDef.level} Completado! 🎉`, {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#4e2c1e',
      })
      .setOrigin(0.5);

    const vipLine =
      this.missedVipCount > 0
        ? `\nClientes VIP que se fueron con prisa: ${this.missedVipCount}`
        : '';

    const stats = this.add
      .text(
        0,
        -24,
        `Tartas entregadas hoy: ${this.deliveredCount}${vipLine}\nMonedas ganadas hoy: +${this.coinsEarnedToday} 🪙\nAhorro total de la tienda: ${gameState.coins} 🪙`,
        {
          fontFamily: 'Trebuchet MS, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#6d4c41',
          align: 'center',
          lineSpacing: 11,
        }
      )
      .setOrigin(0.5);

    const btnLabel = finishedAllLevels
      ? '🏆 ¡Ver Gran Fiesta Final! ▶'
      : '🛒 Ir a la Tienda (Siguiente día) ▶';

    const btnBg = this.add
      .rectangle(0, 124, 440, 62, 0x66bb6a)
      .setStrokeStyle(3.5, 0x3e2723)
      .setInteractive({ useHandCursor: true });

    const btnTxt = this.add
      .text(0, 124, btnLabel, {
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

    // Copy array before iterating in case a VIP times out or a cagon customer leaves for the Poly
    const currentActors = [...this.counterQueue];
    for (const actor of currentActors) {
      actor.update(deltaMs);
    }

    // Follow Alba or shifted customer smoothly if a comic dialogue bubble is currently visible
    if (this.activeDialogueBubble) {
      const pos = this.computeDialogueBubblePos(
        this.activeDialogueBubble.speaker,
        this.activeDialogueBubble.actor
      );
      this.activeDialogueBubble.container.setPosition(pos.x, pos.y);
    }

    if (this.pendingOrders.length > 0) {
      this.spawnTimerMs += deltaMs;
      if (this.spawnTimerMs >= this.levelDef.spawnIntervalMs) {
        this.trySpawnCustomer();
      }
    }
  }
}
