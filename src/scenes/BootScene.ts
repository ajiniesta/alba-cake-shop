import Phaser from 'phaser';
import { registerAllSvgTextures } from '../rendering/CakeSvgFactory';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    const { width, height } = this.scale;

    this.cameras.main.setBackgroundColor('#fff0f5');

    const loadingTxt = this.add
      .text(width / 2, height / 2 - 28, 'Precalentando el horno de Alba... 🎂', {
        fontFamily: 'Trebuchet MS, sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#5d3a29',
      })
      .setOrigin(0.5);

    const barBg = this.add
      .rectangle(width / 2, height / 2 + 24, 420, 22, 0xf8dce4)
      .setStrokeStyle(3, 0x5d3a29);
    const barFill = this.add
      .rectangle(width / 2 - 205, height / 2 + 24, 4, 14, 0xff7aa2)
      .setOrigin(0, 0.5);

    this.load.on('progress', (val: number) => {
      barFill.width = Math.max(4, 410 * val);
    });

    this.load.image('bakery_bg', 'assets/images/bakery_bg.png');
    this.load.image('counter_fg', 'assets/images/counter_fg.png');
    this.load.image('alba', 'assets/images/alba.png');
    this.load.image('customer_1', 'assets/images/customer_1.png');
    this.load.image('customer_2', 'assets/images/customer_2.png');
    this.load.image('customer_3', 'assets/images/customer_3.png');
    this.load.image('customer_4', 'assets/images/customer_4.png');
    this.load.image('oven', 'assets/images/oven.png');
    this.load.image('station_filling', 'assets/images/station_filling.png');
    this.load.image('station_topping', 'assets/images/station_topping.png');

    this.events.once('shutdown', () => {
      loadingTxt.destroy();
      barBg.destroy();
      barFill.destroy();
    });
  }

  public async create(): Promise<void> {
    await registerAllSvgTextures(this);
    this.scene.start('TitleScene');
  }
}
