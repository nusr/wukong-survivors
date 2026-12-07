import { describe, it, expect, vi } from "vitest";
import { Hud, getTimeColor, type HudState } from "../ui/Hud";

const chainable = () => {
  const obj: any = { width: 0, height: 0 };
  for (const method of [
    "setOrigin",
    "setPosition",
    "setSize",
    "setFontSize",
    "setText",
    "setColor",
    "setStrokeStyle",
    "setInteractive",
    "setFillStyle",
    "setScrollFactor",
    "setDepth",
    "add",
    "on",
  ]) {
    obj[method] = vi.fn().mockReturnValue(obj);
  }
  return obj;
};

const createScene = () => {
  const texts: any[] = [];
  const rectangles: any[] = [];
  const scene: any = {
    cameras: { main: { width: 1280 } },
    add: {
      rectangle: vi.fn(() => {
        const r = chainable();
        rectangles.push(r);
        return r;
      }),
      text: vi.fn(() => {
        const t = chainable();
        texts.push(t);
        return t;
      }),
      container: vi.fn(() => chainable()),
    },
  };
  return { scene, texts, rectangles };
};

const state: HudState = {
  health: 50,
  maxHealth: 100,
  experience: 1,
  experienceToNextLevel: 10,
  level: 2,
  timeLeft: 600.4,
  gold: 7,
};

describe("Hud", () => {
  it("only re-renders text when the displayed value changes", () => {
    const { scene, texts } = createScene();
    const hud = new Hud(scene);
    hud.create(vi.fn());
    const [levelText, timeText, goldText] = texts;

    hud.update(state);
    hud.update({ ...state, timeLeft: 600.1 });

    expect(levelText.setText).toHaveBeenCalledTimes(1);
    expect(timeText.setText).toHaveBeenCalledTimes(1);
    expect(timeText.setColor).toHaveBeenCalledTimes(1);
    expect(goldText.setText).toHaveBeenCalledTimes(1);

    hud.update({ ...state, timeLeft: 59.5, gold: 8, level: 3 });
    expect(levelText.setText).toHaveBeenCalledTimes(2);
    expect(timeText.setText).toHaveBeenCalledTimes(2);
    expect(timeText.setColor).toHaveBeenLastCalledWith("#ff0000");
    expect(goldText.setText).toHaveBeenLastCalledWith("Gold: 8");
  });

  it("scales the health bar with remaining health", () => {
    const { scene, rectangles } = createScene();
    const hud = new Hud(scene);
    hud.create(vi.fn());
    const healthBar = rectangles[1];

    hud.update(state);
    const fullWidth = healthBar.width * 2;
    hud.update({ ...state, health: 25 });
    expect(healthBar.width).toBeCloseTo(fullWidth / 4);
  });

  it("wires the close button to the callback", () => {
    const { scene, rectangles } = createScene();
    const onClose = vi.fn();
    new Hud(scene).create(onClose);
    const closeButton = rectangles[4];
    expect(closeButton.on).toHaveBeenCalledWith("pointerdown", onClose);
  });

  it("colours the timer by remaining time", () => {
    expect(getTimeColor(30)).toBe("#ff0000");
    expect(getTimeColor(200)).toBe("#ffff00");
    expect(getTimeColor(900)).toBe("#ffffff");
  });
});
