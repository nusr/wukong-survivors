import type Phaser from "phaser";
import { scaleManager } from "../ScaleManager";

type DialogObject = Phaser.GameObjects.Rectangle | Phaser.GameObjects.Text;

const BUTTON_COLOR = 0x333333;
const BUTTON_HOVER_COLOR = 0x555555;

export interface Dialog {
  destroy: () => void;
}

interface ButtonConfig {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  depth: number;
  onClick: () => void;
  /** Optional second line rendered under the label */
  description?: string;
}

/** Fixed-to-camera rectangle button with hover feedback and label(s) */
export function createButton(
  scene: Phaser.Scene,
  { x, y, width, height, label, depth, onClick, description }: ButtonConfig,
): DialogObject[] {
  const button = scene.add
    .rectangle(x, y, width, height, BUTTON_COLOR)
    .setStrokeStyle(3, 0xffffff)
    .setInteractive({ useHandCursor: true })
    .setScrollFactor(0)
    .setDepth(depth);

  button.on("pointerover", () => button.setFillStyle(BUTTON_HOVER_COLOR));
  button.on("pointerout", () => button.setFillStyle(BUTTON_COLOR));
  button.on("pointerdown", onClick);

  const lineOffset = description ? scaleManager.UIScaleValue(15) : 0;
  const labelText = scene.add
    .text(x, y - lineOffset, label, {
      fontSize: scaleManager.getNameSize(),
      fontFamily: scaleManager.getDefaultFont(),
      color: "#ffffff",
      fontStyle: "bold",
    })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(depth + 1);

  const objects: DialogObject[] = [button, labelText];

  if (description) {
    objects.push(
      scene.add
        .text(x, y + lineOffset, description, {
          fontSize: scaleManager.getDescSize(),
          fontFamily: scaleManager.getDefaultFont(),
          color: "#cccccc",
          wordWrap: { width: width - 20 },
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(depth + 1),
    );
  }

  return objects;
}

function createOverlay(scene: Phaser.Scene, alpha: number, depth: number) {
  const { width, height } = scene.cameras.main;
  return scene.add
    .rectangle(width / 2, height / 2, width, height, 0x000000, alpha)
    .setScrollFactor(0)
    .setDepth(depth);
}

function createTitle(
  scene: Phaser.Scene,
  y: number,
  title: string,
  color: string,
  strokeThickness: number,
  depth: number,
) {
  return scene.add
    .text(scene.cameras.main.width / 2, y, title, {
      fontSize: scaleManager.getTitleSize(),
      fontFamily: scaleManager.getDefaultFont(),
      color,
      fontStyle: "bold",
      stroke: "#000000",
      strokeThickness,
    })
    .setOrigin(0.5)
    .setScrollFactor(0)
    .setDepth(depth);
}

const toDialog = (objects: DialogObject[]): Dialog => {
  let destroyed = false;
  return {
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      objects.forEach((item) => item.destroy());
    },
  };
};

export interface ConfirmDialogOptions {
  title: string;
  titleColor: string;
  description?: string;
  okText: string;
  onOk: () => void;
  cancelText: string;
  onCancel: () => void;
}

/** Full-screen modal with a title, optional description and two buttons */
export function showConfirmDialog(
  scene: Phaser.Scene,
  options: ConfirmDialogOptions,
): Dialog {
  const centerX = scene.cameras.main.width / 2;
  const centerY = scene.cameras.main.height / 2;
  const depth = scaleManager.getZIndex();
  // Reserve depths for the overlay, the content and the button labels
  scaleManager.getZIndex();
  scaleManager.getZIndex();

  const objects: DialogObject[] = [
    createOverlay(scene, 0.9, depth),
    createTitle(
      scene,
      centerY - scaleManager.UIScaleValue(100),
      options.title,
      options.titleColor,
      6,
      depth + 1,
    ),
  ];

  if (options.description) {
    objects.push(
      scene.add
        .text(centerX, centerY, options.description, {
          fontSize: scaleManager.getNameSize(),
          fontFamily: scaleManager.getDefaultFont(),
          color: "#ffffff",
          align: "center",
          stroke: "#000000",
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(depth + 1),
    );
  }

  const dialog = toDialog(objects);
  const offsetX = scaleManager.UIScaleValue(110);
  const buttonY = centerY + scaleManager.UIScaleValue(120);
  const buttonSize = {
    width: scaleManager.UIScaleValue(180),
    height: scaleManager.UIScaleValue(60),
    depth: depth + 1,
  };

  objects.push(
    ...createButton(scene, {
      ...buttonSize,
      x: centerX - offsetX,
      y: buttonY,
      label: options.okText,
      onClick: () => {
        dialog.destroy();
        options.onOk();
      },
    }),
    ...createButton(scene, {
      ...buttonSize,
      x: centerX + offsetX,
      y: buttonY,
      label: options.cancelText,
      onClick: () => {
        dialog.destroy();
        options.onCancel();
      },
    }),
  );

  return dialog;
}

export interface ChoiceOption {
  name: string;
  description: string;
}

/** Vertical list of choices (used by the level-up menu) */
export function showChoiceMenu<T extends ChoiceOption>(
  scene: Phaser.Scene,
  title: string,
  options: readonly T[],
  onSelect: (option: T) => void,
): Dialog {
  const centerX = scene.cameras.main.width / 2;
  const centerY = scene.cameras.main.height / 2;
  const depth = scaleManager.getZIndex();
  scaleManager.getZIndex();
  scaleManager.getZIndex();

  const objects: DialogObject[] = [
    createOverlay(scene, 0.8, depth),
    createTitle(
      scene,
      centerY - scaleManager.UIScaleValue(150),
      title,
      "#ffff00",
      4,
      depth + 1,
    ),
  ];
  const dialog = toDialog(objects);

  const width = Math.min(
    scaleManager.UIScaleValue(500),
    scene.cameras.main.width - 40,
  );

  options.forEach((option, index) => {
    objects.push(
      ...createButton(scene, {
        x: centerX,
        y:
          centerY -
          scaleManager.UIScaleValue(50) +
          index * scaleManager.UIScaleValue(100),
        width,
        height: scaleManager.UIScaleValue(80),
        depth: depth + 1,
        label: option.name,
        description: option.description,
        onClick: () => {
          dialog.destroy();
          onSelect(option);
        },
      }),
    );
  });

  return dialog;
}
