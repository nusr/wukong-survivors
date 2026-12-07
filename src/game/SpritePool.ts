import type Phaser from "phaser";

type Sprite = Phaser.Physics.Arcade.Sprite;

/**
 * Recycles arcade sprites for short-lived objects (enemies, drops) to avoid
 * constant allocation and garbage-collection pauses during busy waves.
 */
export class SpritePool {
  private free: Sprite[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  public acquire(x: number, y: number, texture: string): Sprite {
    const sprite = this.free.pop();
    if (!sprite) {
      return this.scene.physics.add.sprite(x, y, texture);
    }

    sprite.setTexture(texture);
    sprite.enableBody(true, x, y, true, true);
    sprite.setAlpha(1);
    sprite.setScale(1);
    sprite.setRotation(0);
    sprite.clearTint();
    sprite.setVelocity(0, 0);
    return sprite;
  }

  public release(sprite: Sprite): void {
    sprite.disableBody(true, true);
    this.free.push(sprite);
  }

  public get size(): number {
    return this.free.length;
  }

  public clear(): void {
    this.free.forEach((sprite) => sprite.destroy());
    this.free = [];
  }
}
