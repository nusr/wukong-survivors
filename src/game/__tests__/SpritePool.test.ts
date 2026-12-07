import { describe, it, expect, vi } from "vitest";
import { SpritePool } from "../SpritePool";

const makeSprite = () => {
  const sprite: any = {};
  for (const method of [
    "setTexture",
    "enableBody",
    "disableBody",
    "setAlpha",
    "setScale",
    "setRotation",
    "clearTint",
    "setVelocity",
    "destroy",
  ]) {
    sprite[method] = vi.fn().mockReturnValue(sprite);
  }
  return sprite;
};

describe("SpritePool", () => {
  const setup = () => {
    const create = vi.fn(() => makeSprite());
    const scene: any = { physics: { add: { sprite: create } } };
    return { pool: new SpritePool(scene), create };
  };

  it("creates a sprite when the pool is empty", () => {
    const { pool, create } = setup();
    pool.acquire(1, 2, "wolf");
    expect(create).toHaveBeenCalledWith(1, 2, "wolf");
  });

  it("reuses and resets released sprites instead of creating new ones", () => {
    const { pool, create } = setup();
    const sprite = pool.acquire(0, 0, "wolf");
    pool.release(sprite);
    expect(sprite.disableBody).toHaveBeenCalledWith(true, true);
    expect(pool.size).toBe(1);

    const reused = pool.acquire(5, 6, "bear");
    expect(reused).toBe(sprite);
    expect(create).toHaveBeenCalledTimes(1);
    expect(sprite.setTexture).toHaveBeenCalledWith("bear");
    expect(sprite.enableBody).toHaveBeenCalledWith(true, 5, 6, true, true);
    expect(sprite.clearTint).toHaveBeenCalled();
    expect(pool.size).toBe(0);
  });

  it("destroys pooled sprites on clear", () => {
    const { pool } = setup();
    const sprite = pool.acquire(0, 0, "wolf");
    pool.release(sprite);
    pool.clear();
    expect(sprite.destroy).toHaveBeenCalled();
    expect(pool.size).toBe(0);
  });
});
