import Phaser from "phaser";
import { Player } from "./player";
import { scaleManager } from "./ScaleManager";
import {
  GEM_MAP,
  DEFAULT_COLLECT_RADIUS,
  DEFAULT_MAGNET_RADIUS,
  DEFAULT_SPRITE_SIZE,
} from "../constant";
import { useSaveStore } from "../store";
import type { GameScene } from "./GameScene";
import { SpritePool } from "./SpritePool";

interface Position {
  x: number;
  y: number;
}

export type CollectibleType = "coin" | "gem";

// Collectible item base class
export class CollectibleItem {
  public sprite: Phaser.Physics.Arcade.Sprite;
  public type: CollectibleType;
  public value: number;
  private scene: GameScene;
  private magnetized: boolean;
  private collectRadius: number;
  private magnetRadius: number;
  private pool?: SpritePool;
  private released = false;

  constructor(
    scene: GameScene,
    x: number,
    y: number,
    type: CollectibleType,
    value: number = 0,
    pool?: SpritePool,
  ) {
    this.scene = scene;
    this.pool = pool;
    this.type = type;
    this.value = value;
    this.magnetized = false;
    this.collectRadius = DEFAULT_COLLECT_RADIUS;
    this.magnetRadius = DEFAULT_MAGNET_RADIUS;

    // Determine texture based on type and value
    let textureName: string;
    if (type === "coin") {
      textureName = GEM_MAP.coin;
    } else {
      // Gem texture based on value
      if (value >= 5) {
        textureName = GEM_MAP.gemHigh;
      } else if (value >= 3) {
        textureName = GEM_MAP.gemMedium;
      } else {
        textureName = GEM_MAP.gemLow;
      }
    }

    // Create sprite with responsive scaling
    const itemSize = scaleManager.scaleValue(DEFAULT_SPRITE_SIZE);
    this.sprite = pool
      ? pool.acquire(x, y, textureName)
      : scene.physics.add.sprite(x, y, textureName);
    this.sprite.setDisplaySize(itemSize, itemSize);
    // Set collision body to match sprite size
    this.sprite.body?.setSize(itemSize, itemSize);
  }

  public update(
    playerPos: Position,
    collectRangeBonus: number = 0,
    magnetBonus: number = 0,
  ): boolean {
    const dx = playerPos.x - this.sprite.x;
    const dy = playerPos.y - this.sprite.y;
    const distanceSquared = dx * dx + dy * dy;

    const collectBonusFactor = 1 + collectRangeBonus;
    const magnetBonusFactor = 1 + magnetBonus;

    // Adjust ranges based on bonuses
    const adjustedCollectRadius = scaleManager.scaleValue(
      this.collectRadius * collectBonusFactor,
    );
    const adjustedMagnetRadius = scaleManager.scaleValue(
      this.magnetRadius * magnetBonusFactor,
    );

    // Collected
    if (distanceSquared < adjustedCollectRadius * adjustedCollectRadius) {
      return true; // Return true to indicate collection
    }

    // Magnetic attraction
    if (distanceSquared < adjustedMagnetRadius * adjustedMagnetRadius) {
      this.magnetized = true;
    }

    if (this.magnetized) {
      const speed = 300;
      const distance = Math.sqrt(distanceSquared);
      this.sprite.setVelocity((dx / distance) * speed, (dy / distance) * speed);
    }

    return false;
  }

  public collect(recordGold = true): void {
    // Collection animation
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      scale: 1.5,
      duration: 200,
      onComplete: () => {
        this.destroy();
      },
    });

    // Handle coin collection immediately
    if (this.type === "coin" && recordGold) {
      useSaveStore.getState().addGold(this.value);
    }
  }

  public destroy(): void {
    if (this.released) return;
    this.released = true;
    if (this.pool) {
      this.pool.release(this.sprite);
    } else {
      this.sprite?.destroy();
    }
  }
}

// Experience manager
export class ExperienceManager {
  private scene: GameScene;
  private player: Player;
  private collectibles: CollectibleItem[] = [];
  private pool: SpritePool;

  constructor(scene: GameScene, player: Player) {
    this.scene = scene;
    this.player = player;
    this.pool = new SpritePool(scene);
  }

  // Update all collectibles (gems and coins)
  public update(): void {
    const playerPos = this.scene.getPlayerPosition();
    const collectRangeBonus = this.player?.collectRange || 0;
    const magnetBonus = this.player?.magnetBonus || 0;
    let remainingStart = this.collectibles.length;
    let collectedGold = 0;
    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const collectible = this.collectibles[i];
      if (collectible.update(playerPos, collectRangeBonus, magnetBonus)) {
        // Item collected
        if (collectible.type === "gem") {
          this.player.addExperience(collectible.value);
        }
        if (collectible.type === "coin") collectedGold += collectible.value;
        collectible.collect(false);
      } else {
        this.collectibles[--remainingStart] = collectible;
      }
    }
    if (remainingStart > 0) {
      this.collectibles.copyWithin(0, remainingStart);
      this.collectibles.length -= remainingStart;
    }
    if (collectedGold > 0) useSaveStore.getState().addGold(collectedGold);
  }

  // Spawn a gem at specified position with given value
  public spawnGem(x: number, y: number, value: number): void {
    const gem = new CollectibleItem(this.scene, x, y, "gem", value, this.pool);
    this.collectibles.push(gem);
  }

  // Spawn a gold coin at specified position with given value
  public spawnCoin(x: number, y: number, value: number): void {
    const coin = new CollectibleItem(
      this.scene,
      x,
      y,
      "coin",
      value,
      this.pool,
    );
    this.collectibles.push(coin);
  }

  // Clear all collectibles
  public clear(): void {
    for (const collectible of this.collectibles) {
      collectible.destroy();
    }
    this.collectibles = [];
    this.pool.clear();
  }

  // Collect all remaining items with animation
  public collectAllItems(): Promise<void> {
    if (this.collectibles.length === 0) {
      return Promise.resolve();
    }

    let completedCount = 0;
    let collectedGold = 0;
    // Take ownership so the regular update loop can't collect them twice
    const items = this.collectibles;
    this.collectibles = [];
    const totalCollectibles = items.length;
    const playerPos = this.scene.getPlayerPosition();

    return new Promise((resolve) => {
      for (const collectible of items) {
        this.scene.tweens.add({
          targets: collectible.sprite,
          x: playerPos.x,
          y: playerPos.y,
          scale: 1.5,
          duration: 2000,
          ease: Phaser.Math.Easing.Quadratic.InOut,
          onComplete: () => {
            // Collect the item after animation completes
            if (collectible.type === "gem") {
              this.player.addExperience(collectible.value);
            } else {
              collectedGold += collectible.value;
            }
            collectible.collect(false);

            // Check if all animations are completed
            completedCount++;
            if (completedCount === totalCollectibles) {
              if (collectedGold > 0) {
                useSaveStore.getState().addGold(collectedGold);
              }
              resolve();
            }
          },
        });
      }
    });
  }
}
