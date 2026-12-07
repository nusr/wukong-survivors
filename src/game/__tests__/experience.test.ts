import { vi, describe, it, expect, beforeEach } from "vitest";
import { ExperienceManager, CollectibleItem } from "../experience";
import { useSaveStore } from "../../store";
import { MOCK_SCENE } from "./util";

describe("CollectibleItem", () => {
  let collectible: CollectibleItem;

  beforeEach(() => {
    useSaveStore.getState().resetAll();

    // Create collectible
    collectible = new CollectibleItem(MOCK_SCENE, 100, 100, "gem", 10);
  });

  it("should create collectible with correct properties", () => {
    expect(collectible.type).toBe("gem");
    expect(collectible.value).toBe(10);
    expect(collectible.sprite).toBeDefined();
  });

  it("should create coin with correct texture", () => {
    // Create a coin collectible
    const coin = new CollectibleItem(MOCK_SCENE, 100, 100, "coin");

    expect(coin.type).toBe("coin");
    expect(coin.value).toBe(0);
  });

  it("should create gem with correct texture based on value", () => {
    // Create gems with different values
    const lowGem = new CollectibleItem(MOCK_SCENE, 100, 100, "gem", 2);
    const mediumGem = new CollectibleItem(MOCK_SCENE, 100, 100, "gem", 3);
    const highGem = new CollectibleItem(MOCK_SCENE, 100, 100, "gem", 5);

    expect(lowGem.type).toBe("gem");
    expect(mediumGem.type).toBe("gem");
    expect(highGem.type).toBe("gem");
  });

  it("should return true when player is in collect range", () => {
    const playerPos = { x: 100, y: 100 };
    const result = collectible.update(playerPos);
    expect(result).toBe(true);
  });

  it("should return false when player is outside collect range", () => {
    const playerPos = { x: 1000, y: 1000 };
    const result = collectible.update(playerPos);
    expect(result).toBe(false);
  });

  it("should handle coin collection and add gold", () => {
    // Create coin
    const coin = new CollectibleItem(MOCK_SCENE, 100, 100, "coin", 10);

    // Call collect method
    coin.collect();

    // Verify gold was added
    expect(useSaveStore.getState().totalGold).toBe(10);

    // Verify sprite.destroy was called via onComplete callback
    expect(coin.sprite.destroy).toHaveBeenCalled();
  });

  it("should destroy collectible when destroy method is called", () => {
    // Create mock destroy function
    const mockDestroy = vi.fn();
    collectible.sprite.destroy = mockDestroy;
    collectible.sprite.scene = MOCK_SCENE; // Ensure scene exists for the condition check

    // Call destroy method
    collectible.destroy();

    // Verify destroy was called
    expect(mockDestroy).toHaveBeenCalled();
  });

  it("should activate magnetic attraction within magnet range", () => {
    // Position the collectible 150 pixels away (within magnet range but outside collect range)
    collectible.sprite.x = 200;
    collectible.sprite.y = 200;

    // Update with player at (100, 100)
    const playerPos = { x: 100, y: 100 };
    const result = collectible.update(playerPos, 0, 1.5); // 150% magnet bonus

    // Verify item is not collected yet
    expect(result).toBe(false);

    // Check internal state (using any type since it's a private property)
    expect((collectible as any).magnetized).toBe(true);

    // Verify velocity was set for magnetic attraction
    expect(collectible.sprite.setVelocity).toHaveBeenCalled();
  });
});

describe("ExperienceManager", () => {
  let experienceManager: ExperienceManager;

  let mockPlayer: any;

  beforeEach(() => {
    useSaveStore.getState().resetAll();

    // Create mock player
    mockPlayer = {
      addExperience: vi.fn(),
      collectRangeBonus: 0,
      magnetBonus: 0,
    };

    // Create experience manager with both scene and player
    experienceManager = new ExperienceManager(MOCK_SCENE, mockPlayer);
  });

  it("should initialize with empty collectibles array", () => {
    expect((experienceManager as any).collectibles).toEqual([]);
  });

  it("should spawn gems using spawnGem method", () => {
    // Spawn a gem
    experienceManager.spawnGem(100, 100, 5);

    // Verify gem was created
    const collectibles = (experienceManager as any).collectibles;
    expect(collectibles.length).toBe(1);
    expect(collectibles[0]).toBeInstanceOf(CollectibleItem);
    expect(collectibles[0].type).toBe("gem");
    expect(collectibles[0].value).toBe(5);
  });

  it("should spawn coins using spawnCoin method", () => {
    // Spawn a coin
    experienceManager.spawnCoin(200, 200, 1);

    // Verify coin was created
    const collectibles = (experienceManager as any).collectibles;
    expect(collectibles.length).toBe(1);
    expect(collectibles[0]).toBeInstanceOf(CollectibleItem);
    expect(collectibles[0].type).toBe("coin");
  });

  it("should update all collectibles", () => {
    // Spawn two collectibles
    experienceManager.spawnGem(100, 100, 5);
    experienceManager.spawnCoin(200, 200, 1);

    // Mock update method of collectibles
    const collectibles = (experienceManager as any).collectibles;
    collectibles[0].update = vi.fn().mockReturnValue(false);
    collectibles[1].update = vi.fn().mockReturnValue(false);

    // Update experience manager
    experienceManager.update();

    // Verify both collectibles were updated
    expect(collectibles[0].update).toHaveBeenCalled();
    expect(collectibles[1].update).toHaveBeenCalled();
  });

  it("should remove collected gems from collectibles array", () => {
    // Spawn a gem
    experienceManager.spawnGem(100, 100, 5);

    // Get reference to the collectible from the array
    const collectibles = (experienceManager as any).collectibles;
    const mockCollect = vi.fn();

    // Mock update to return true (collected)
    collectibles[0].update = vi.fn().mockReturnValue(true);
    collectibles[0].collect = mockCollect;

    // Update experience manager
    experienceManager.update();

    // Verify gem was removed
    expect((experienceManager as any).collectibles.length).toBe(0);
    expect(mockPlayer.addExperience).toHaveBeenCalledWith(5);
    expect(mockCollect).toHaveBeenCalled();
  });

  it("should remove collected coins from collectibles array", () => {
    // Spawn a coin
    experienceManager.spawnCoin(100, 100, 1);

    // Get reference to the collectible from the array
    const collectibles = (experienceManager as any).collectibles;
    const mockCollect = vi.fn();

    // Mock update to return true (collected)
    collectibles[0].update = vi.fn().mockReturnValue(true);
    collectibles[0].collect = mockCollect;

    // Update experience manager
    experienceManager.update();

    // Verify coin was removed
    expect((experienceManager as any).collectibles.length).toBe(0);
    expect(mockCollect).toHaveBeenCalled();
  });

  it("persists coins collected in the same frame once and keeps other drops", () => {
    experienceManager.spawnCoin(100, 100, 2);
    experienceManager.spawnGem(100, 100, 3);
    experienceManager.spawnCoin(100, 100, 5);
    const items = (experienceManager as any).collectibles;
    const gem = items[1];
    items[0].update = vi.fn().mockReturnValue(true);
    items[1].update = vi.fn().mockReturnValue(false);
    items[2].update = vi.fn().mockReturnValue(true);
    items[0].collect = vi.fn();
    items[2].collect = vi.fn();
    const addGold = vi.spyOn(useSaveStore.getState(), "addGold");

    experienceManager.update();

    expect(addGold).toHaveBeenCalledTimes(1);
    expect(addGold).toHaveBeenCalledWith(7);
    expect(useSaveStore.getState().totalGold).toBe(7);
    expect((experienceManager as any).collectibles).toEqual([gem]);
    addGold.mockRestore();
  });

  it("should clear all collectibles with clear method", () => {
    // Spawn three collectibles
    experienceManager.spawnGem(100, 100, 5);
    experienceManager.spawnGem(200, 200, 10);
    experienceManager.spawnCoin(300, 300, 1);

    // Mock destroy method for each collectible
    const collectibles = (experienceManager as any).collectibles;
    collectibles[0].destroy = vi.fn();
    collectibles[1].destroy = vi.fn();
    collectibles[2].destroy = vi.fn();

    // Clear all items
    experienceManager.clear();

    // Verify all items were destroyed and array is empty
    expect(collectibles[0].destroy).toHaveBeenCalled();
    expect(collectibles[1].destroy).toHaveBeenCalled();
    expect(collectibles[2].destroy).toHaveBeenCalled();
    expect((experienceManager as any).collectibles.length).toBe(0);
  });

  it("should collect all items with collectAllItems method", async () => {
    // Spawn three collectibles
    experienceManager.spawnGem(100, 100, 5);
    experienceManager.spawnGem(200, 200, 10);
    experienceManager.spawnCoin(300, 300, 1);

    // Save original collectibles
    const collectibles = [...(experienceManager as any).collectibles];

    // Mock collect method for each collectible
    collectibles[0].collect = vi.fn();
    collectibles[1].collect = vi.fn();
    collectibles[2].collect = vi.fn();

    // Mock tweens with onComplete
    MOCK_SCENE.tweens.add.mockImplementation((config: any) => {
      if (config.onComplete) {
        config.onComplete();
      }
      return { play: vi.fn() };
    });

    // Collect all items
    await experienceManager.collectAllItems();

    // Verify addExperience was called for gems
    expect(mockPlayer.addExperience).toHaveBeenCalledTimes(2);
    expect(mockPlayer.addExperience).toHaveBeenNthCalledWith(1, 5);
    expect(mockPlayer.addExperience).toHaveBeenNthCalledWith(2, 10);

    // Verify collect was called for all items
    expect(collectibles[0].collect).toHaveBeenCalled();
    expect(collectibles[1].collect).toHaveBeenCalled();
    expect(collectibles[2].collect).toHaveBeenCalled();

    // Verify tweens were created for all items
    expect(MOCK_SCENE.tweens.add).toHaveBeenCalledTimes(3);
  });

  it("should return immediately when no collectibles to collect", async () => {
    // Mock tweens
    const mockTweensAdd = vi.fn();
    MOCK_SCENE.tweens.add = mockTweensAdd;

    // Collect all items (none should exist)
    await experienceManager.collectAllItems();

    // Verify no tweens were created
    expect(mockTweensAdd).not.toHaveBeenCalled();
  });

  it("persists coins collected at victory in a single update", async () => {
    experienceManager.spawnCoin(100, 100, 2);
    experienceManager.spawnCoin(200, 200, 5);
    const items = (experienceManager as any).collectibles;
    items.forEach((item: CollectibleItem) => { item.collect = vi.fn(); });
    const addGold = vi.spyOn(useSaveStore.getState(), "addGold");
    MOCK_SCENE.tweens.add.mockImplementation((config: any) => {
      config.onComplete();
    });

    await experienceManager.collectAllItems();

    expect(addGold).toHaveBeenCalledTimes(1);
    expect(addGold).toHaveBeenCalledWith(7);
    expect(useSaveStore.getState().totalGold).toBe(7);
    addGold.mockRestore();
  });
});
