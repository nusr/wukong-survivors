import type Phaser from "phaser";
import i18n from "../../i18n";
import { formatTime } from "../../util";
import { scaleManager } from "../ScaleManager";

export interface HudState {
  health: number;
  maxHealth: number;
  experience: number;
  experienceToNextLevel: number;
  level: number;
  /** Remaining chapter time in seconds */
  timeLeft: number;
  gold: number;
}

const BAR_WIDTH = 200;
const BAR_HEIGHT = 20;
const EXP_BAR_HEIGHT = 15;
const PADDING = 20;
const BAR_GAP = 5;
const CLOSE_BUTTON_WIDTH = 60;
const CLOSE_BUTTON_HEIGHT = 40;
const BUTTON_COLOR = 0x333333;
const BUTTON_HOVER_COLOR = 0x555555;

export const getTimeColor = (timeLeft: number) => {
  if (timeLeft < 60) return "#ff0000";
  if (timeLeft < 300) return "#ffff00";
  return "#ffffff";
};

/**
 * In-game heads-up display (health / exp bars, level, timer, gold and the
 * close button). Objects are only touched when their value changes, because
 * every setText / setColor re-renders the text texture.
 */
export class Hud {
  private healthBarBg!: Phaser.GameObjects.Rectangle;
  private healthBar!: Phaser.GameObjects.Rectangle;
  private expBarBg!: Phaser.GameObjects.Rectangle;
  private expBar!: Phaser.GameObjects.Rectangle;
  private levelText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private goldText!: Phaser.GameObjects.Text;
  private closeButton!: Phaser.GameObjects.Rectangle;
  private closeButtonText!: Phaser.GameObjects.Text;

  private forceRefresh = true;
  private lastHealthRatio?: number;
  private lastExpRatio?: number;
  private lastLevel?: number;
  private lastSecond?: number;
  private lastTimeColor?: string;
  private lastGold?: number;

  constructor(private readonly scene: Phaser.Scene) {}

  public create(onClose: () => void): void {
    const { scene } = this;
    const textStyle = {
      fontFamily: scaleManager.getDefaultFont(),
      color: "#ffffff",
      stroke: "#000000",
    };

    this.healthBarBg = scene.add
      .rectangle(0, 0, 0, 0, 0x000000, 0.7)
      .setOrigin(0, 0);
    this.healthBar = scene.add.rectangle(0, 0, 0, 0, 0xff0000).setOrigin(0, 0);
    this.expBarBg = scene.add
      .rectangle(0, 0, 0, 0, 0x000000, 0.7)
      .setOrigin(0, 0);
    this.expBar = scene.add.rectangle(0, 0, 0, 0, 0x00ff00).setOrigin(0, 0);

    this.levelText = scene.add.text(0, 0, "", {
      ...textStyle,
      fontStyle: "bold",
      strokeThickness: 3,
    });

    this.timeText = scene.add
      .text(0, 0, "", { ...textStyle, fontStyle: "bold", strokeThickness: 3 })
      .setOrigin(0.5, 0);

    this.goldText = scene.add
      .text(0, 0, "", { ...textStyle, strokeThickness: 2 })
      .setOrigin(0.5, 0);

    // Created at its real size: the interactive hit area is sized from it
    this.closeButton = scene.add
      .rectangle(
        0,
        0,
        scaleManager.UIScaleValue(CLOSE_BUTTON_WIDTH),
        scaleManager.UIScaleValue(CLOSE_BUTTON_HEIGHT),
        BUTTON_COLOR,
        0.7,
      )
      .setStrokeStyle(3, 0xffffff)
      .setInteractive({ useHandCursor: true });
    this.closeButtonText = scene.add
      .text(0, 0, "X", {
        fontFamily: scaleManager.getDefaultFont(),
        color: "#ffffff",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    this.closeButton.on("pointerover", () =>
      this.closeButton.setFillStyle(BUTTON_HOVER_COLOR),
    );
    this.closeButton.on("pointerout", () =>
      this.closeButton.setFillStyle(BUTTON_COLOR),
    );
    this.closeButton.on("pointerdown", onClose);

    scene.add
      .container(0, 0)
      .setScrollFactor(0)
      .setDepth(scaleManager.getZIndex())
      .add([
        this.healthBarBg,
        this.healthBar,
        this.expBarBg,
        this.expBar,
        this.levelText,
        this.timeText,
        this.goldText,
        this.closeButton,
        this.closeButtonText,
      ]);

    this.layout(scene.cameras.main.width);
  }

  /** Position and size every element for the given viewport width */
  public layout(width: number): void {
    const padding = scaleManager.UIScaleValue(PADDING);
    const barWidth = scaleManager.UIScaleValue(BAR_WIDTH);
    const barHeight = scaleManager.UIScaleValue(BAR_HEIGHT);
    const expBarHeight = scaleManager.UIScaleValue(EXP_BAR_HEIGHT);
    const expBarY = padding + barHeight + scaleManager.UIScaleValue(BAR_GAP);
    const isMobile = scaleManager.isMobile();

    this.healthBarBg.setPosition(padding, padding);
    this.healthBarBg.setSize(barWidth, barHeight);
    this.healthBar.setPosition(padding, padding);
    this.healthBar.height = barHeight;

    this.expBarBg.setPosition(padding, expBarY);
    this.expBarBg.setSize(barWidth, expBarHeight);
    this.expBar.setPosition(padding, expBarY);
    this.expBar.height = expBarHeight;

    this.levelText.setPosition(
      padding + barWidth + scaleManager.UIScaleValue(10),
      padding,
    );
    this.levelText.setFontSize(scaleManager.getNameSize());

    const timeX = isMobile
      ? width - padding - scaleManager.UIScaleValue(40)
      : width / 2;
    this.timeText.setPosition(
      timeX,
      padding - scaleManager.UIScaleValue(16) / 4,
    );
    this.timeText.setFontSize(scaleManager.getNameSize());

    this.goldText.setPosition(timeX, expBarY);
    this.goldText.setFontSize(scaleManager.getDescSize());

    const buttonWidth = scaleManager.UIScaleValue(CLOSE_BUTTON_WIDTH);
    const buttonHeight = scaleManager.UIScaleValue(CLOSE_BUTTON_HEIGHT);
    const x = isMobile ? timeX : width - padding - buttonWidth / 2;
    const y = isMobile
      ? expBarY + expBarHeight * 2 + buttonHeight / 2
      : padding + buttonHeight / 2;
    this.closeButton.setPosition(x, y);
    this.closeButton.setSize(buttonWidth, buttonHeight);
    this.closeButtonText.setPosition(x, y);
    this.closeButtonText.setFontSize(scaleManager.getNameSize());

    // Bar widths depend on the UI scale, so redraw them on the next update
    this.forceRefresh = true;
  }

  public update(state: HudState): void {
    const barWidth = scaleManager.UIScaleValue(BAR_WIDTH);
    const force = this.forceRefresh;
    this.forceRefresh = false;

    const healthRatio = Math.max(0, state.health / state.maxHealth);
    if (force || healthRatio !== this.lastHealthRatio) {
      this.lastHealthRatio = healthRatio;
      this.healthBar.width = barWidth * healthRatio;
    }

    const expRatio = state.experience / state.experienceToNextLevel;
    if (force || expRatio !== this.lastExpRatio) {
      this.lastExpRatio = expRatio;
      this.expBar.width = barWidth * expRatio;
    }

    if (state.level !== this.lastLevel) {
      this.lastLevel = state.level;
      this.levelText.setText(i18n.t("game.level", { level: state.level }));
    }

    const second = Math.floor(state.timeLeft);
    if (second !== this.lastSecond) {
      this.lastSecond = second;
      this.timeText.setText(formatTime(state.timeLeft));
    }

    const color = getTimeColor(state.timeLeft);
    if (color !== this.lastTimeColor) {
      this.lastTimeColor = color;
      this.timeText.setColor(color);
    }

    if (state.gold !== this.lastGold) {
      this.lastGold = state.gold;
      this.goldText.setText(`${i18n.t("stats.gold")}: ${state.gold}`);
    }
  }
}
