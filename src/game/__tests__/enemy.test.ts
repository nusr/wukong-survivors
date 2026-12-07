import { describe, it, expect, vi, beforeEach } from "vitest";
import { Enemy, EnemySpawner } from "../enemy";
import { ENEMIES_DATA } from "../../constant";
import type { EnemyType } from "../../types";

describe("Enemy", () => {
  let mockScene: any;
  let mockPlayerPos: { x: number; y: number };
  let enemy: Enemy;
  let enemyType: EnemyType = "wolf_minion";

  beforeEach(() => {
    vi.clearAllMocks();

    mockPlayerPos = { x: 100, y: 100 };

    // Use a valid enemy type that exists in ENEMIES_DATA
    enemyType = "wolf_minion";

    // Mock scene
    mockScene = {
      physics: {
        add: {
          sprite: vi.fn().mockReturnValue({
            setDisplaySize: vi.fn(),
            setVelocity: vi.fn(), // Added for direct sprite.setVelocity call
            body: {
              setSize: vi.fn(),
              setVelocity: vi.fn(),
            },
            setTint: vi.fn(),
            clearTint: vi.fn(),
            destroy: vi.fn(),
            x: 0,
            y: 0,
            scene: mockScene, // Added scene reference
          }),
        },
      },
      time: {
        now: 0,
        delayedCall: vi.fn((_delay, callback) => callback()),
      },
      spawnExperience: vi.fn(),
      onEnemyKilled: vi.fn(),
    };

    enemy = new Enemy(mockScene, 0, 0, enemyType);
  });

  it("should initialize with correct properties", () => {
    expect(enemy.type).toBe(enemyType);
    expect(enemy.maxHealth).toBe(ENEMIES_DATA[enemyType].health);
    expect(enemy.health).toBe(enemy.maxHealth);
    expect(enemy.speed).toBe(ENEMIES_DATA[enemyType].speed);
    expect(enemy.damage).toBe(ENEMIES_DATA[enemyType].damage);
    expect(enemy.expValue).toBe(ENEMIES_DATA[enemyType].xpValue);
    expect(enemy.goldValue).toBe(ENEMIES_DATA[enemyType].goldValue);
    expect(enemy.isDead).toBe(false);
  });

  it("should update movement towards player", () => {
    // Set enemy position away from player
    enemy.sprite.x = 50;
    enemy.sprite.y = 50;
    mockPlayerPos = { x: 100, y: 100 };

    enemy.update(mockPlayerPos);

    // Verify velocity is set towards player
    expect(enemy.sprite.setVelocity).toHaveBeenCalled();
    const velocityArgs = (enemy.sprite.setVelocity as any).mock.calls[0];
    expect(velocityArgs[0]).toBeGreaterThan(0);
    expect(velocityArgs[1]).toBeGreaterThan(0);
  });

  it("should not update if dead", () => {
    enemy.isDead = true;
    const mockSetVelocity = vi.fn();
    enemy.sprite.body = { setVelocity: mockSetVelocity } as any;

    enemy.update(mockPlayerPos);

    expect(mockSetVelocity).not.toHaveBeenCalled();
  });

  it("should take damage and not die", () => {
    const initialHealth = enemy.health;
    const damage = 10;

    const result = enemy.takeDamage(damage);

    expect(enemy.health).toBe(initialHealth - damage);
    expect(result).toBe(false);
    expect(enemy.isDead).toBe(false);
    expect(enemy.sprite.setTint).toHaveBeenCalled();
    expect(enemy.sprite.clearTint).toHaveBeenCalled();
  });

  it("should die when health reaches zero", () => {
    enemy.health = 10;
    const damage = 20;

    const result = enemy.takeDamage(damage);

    expect(enemy.isDead).toBe(true);
    expect(result).toBe(true);
    expect(mockScene.spawnExperience).toHaveBeenCalled();
    expect(mockScene.onEnemyKilled).toHaveBeenCalledWith(enemy);
    expect(enemy.sprite.destroy).toHaveBeenCalled();
  });

  it("should report each death only once", () => {
    enemy.takeDamage(enemy.health + 1);
    enemy.takeDamage(10);

    expect(mockScene.onEnemyKilled).toHaveBeenCalledTimes(1);
  });

  it("should not chase the player while knocked back", () => {
    mockScene.time.now = 1000;
    enemy.knockback(300, 0, 250);
    (enemy.sprite.setVelocity as any).mockClear();

    mockScene.time.now = 1100;
    enemy.update({ x: 500, y: 500 });
    expect(enemy.sprite.setVelocity).not.toHaveBeenCalled();

    mockScene.time.now = 1300;
    enemy.update({ x: 500, y: 500 });
    expect(enemy.sprite.setVelocity).toHaveBeenCalled();
  });

  it("should not stack slows into a permanent speed loss", () => {
    const baseSpeed = enemy.speed;
    mockScene.time.now = 0;

    enemy.applySlow(0.5, 1000);
    enemy.applySlow(0.5, 1000);
    expect(enemy.speed).toBe(baseSpeed * 0.5);

    mockScene.time.now = 1500;
    enemy.update({ x: 500, y: 500 });
    expect(enemy.speed).toBe(baseSpeed);
  });

  it("should keep the strongest active slow", () => {
    const baseSpeed = enemy.speed;
    mockScene.time.now = 0;

    enemy.applySlow(0, 1000);
    enemy.applySlow(0.5, 500);

    expect(enemy.speed).toBe(0);
    expect(enemy.speed).toBeLessThan(baseSpeed);
  });

  it("should set velocity correctly", () => {
    const mockSetVelocity = vi.fn();
    enemy.sprite.body = { setVelocity: mockSetVelocity } as any;

    enemy.setVelocity(50, 100);

    expect(mockSetVelocity).toHaveBeenCalledWith(50, 100);
  });

  it("should handle setVelocity when body is undefined", () => {
    // @ts-expect-error just for test
    enemy.sprite.body = undefined;

    // Should not throw error
    expect(() => enemy.setVelocity(50, 100)).not.toThrow();
  });

  it("should return a pooled sprite on death and release it only once", () => {
    const pool = {
      acquire: vi.fn(() => mockScene.physics.add.sprite()),
      release: vi.fn(),
    };
    const pooled = new Enemy(
      mockScene,
      0,
      0,
      enemyType,
      undefined,
      pool as any,
    );

    expect(pool.acquire).toHaveBeenCalledWith(0, 0, enemyType);
    pooled.takeDamage(pooled.maxHealth);
    pooled.destroy();

    expect(pool.release).toHaveBeenCalledTimes(1);
    expect(pooled.sprite.destroy).not.toHaveBeenCalled();
  });

  it("should ignore velocity changes once dead", () => {
    enemy.takeDamage(enemy.maxHealth);
    enemy.setVelocity(10, 10);
    expect((enemy.sprite.body as any).setVelocity).not.toHaveBeenCalled();
  });

  it("should destroy enemy correctly", () => {
    enemy.destroy();

    expect(enemy.sprite.destroy).toHaveBeenCalled();
  });
});

describe("EnemySpawner", () => {
  let mockScene: any;
  let mockPlayerPos: { x: number; y: number };
  let enemySpawner: EnemySpawner;
  let availableEnemies: EnemyType[] = ["wolf_minion", "bear_elite"];

  beforeEach(() => {
    vi.clearAllMocks();

    mockPlayerPos = { x: 100, y: 100 };

    // Use valid enemy types that exist in ENEMIES_DATA
    availableEnemies = [
      "wolf_minion",
      "ghost_minion",
      "bear_elite",
      "snake_elite",
    ];

    // Mock scene
    mockScene = {
      getPlayTime: vi.fn().mockReturnValue(0),
      getRunProgress: vi.fn().mockReturnValue(0),
      getRunDuration: vi.fn().mockReturnValue(1800),
      spawnExperience: vi.fn(),
      physics: {
        add: {
          sprite: vi.fn().mockReturnValue({
            setDisplaySize: vi.fn(),
            body: {
              setSize: vi.fn(),
              setVelocity: vi.fn(),
            },
            setTint: vi.fn(),
            clearTint: vi.fn(),
            destroy: vi.fn(),
            x: 0,
            y: 0,
          }),
        },
      },
    };

    enemySpawner = new EnemySpawner(mockScene, availableEnemies);
  });

  it("should initialize with correct properties", () => {
    expect(enemySpawner.getEnemies()).toHaveLength(0);
  });

  it("should update and spawn enemies when spawn timer expires", () => {
    // Mock the spawnWave method to track calls
    const spawnWaveSpy = vi.spyOn(enemySpawner as any, "spawnWave");

    // Set spawnTimer to match spawnInterval to trigger spawn
    enemySpawner["spawnTimer"] = enemySpawner["spawnInterval"];

    // Call update with delta time
    enemySpawner.update(0, 100, mockPlayerPos);

    // Check that spawnWave was called
    expect(spawnWaveSpy).toHaveBeenCalledWith(mockPlayerPos);
    // Check that spawnTimer was reset
    expect(enemySpawner["spawnTimer"]).toBe(0);
  });

  it("should spawn wave of enemies based on current game state", () => {
    // Mock the spawnEnemy method to track calls
    const spawnEnemySpy = vi.spyOn(enemySpawner as any, "spawnEnemy");

    // Set up conditions for spawning
    enemySpawner["enemiesPerWave"] = 3;
    enemySpawner["maxEnemiesOnScreen"] = 10;
    enemySpawner["enemies"] = []; // No existing enemies

    // Call spawnWave
    enemySpawner["spawnWave"](mockPlayerPos);

    // Check that spawnEnemy was called the correct number of times
    expect(spawnEnemySpy).toHaveBeenCalledTimes(3);
    expect(spawnEnemySpy).toHaveBeenCalledWith(mockPlayerPos);
  });

  it("should not spawn more enemies than max allowed on screen", () => {
    // Mock the spawnEnemy method to track calls
    const spawnEnemySpy = vi.spyOn(enemySpawner as any, "spawnEnemy");

    // Set up conditions for limited spawning
    enemySpawner["enemiesPerWave"] = 5;
    enemySpawner["maxEnemiesOnScreen"] = 3;
    enemySpawner["enemies"] = []; // No existing enemies

    // Call spawnWave
    enemySpawner["spawnWave"](mockPlayerPos);

    // Check that spawnEnemy was called only maxEnemiesOnScreen times
    expect(spawnEnemySpy).toHaveBeenCalledTimes(3);
  });

  it("should spawn enemy at random position around player", () => {
    // Record the initial number of enemies
    const initialEnemyCount = enemySpawner["enemies"].length;

    // Mock the selectEnemyType method to return a known type
    const mockEnemyType = "wolf_minion";
    const selectEnemyTypeSpy = vi
      .spyOn(enemySpawner as any, "selectEnemyType")
      .mockReturnValue(mockEnemyType);

    // Call spawnEnemy
    enemySpawner["spawnEnemy"](mockPlayerPos);

    // Check that an enemy was added to the array
    expect(enemySpawner["enemies"].length).toBe(initialEnemyCount + 1);

    // Verify selectEnemyType was called
    expect(selectEnemyTypeSpy).toHaveBeenCalled();
  });

  it("should increase difficulty over time", () => {
    // Access private properties using bracket notation
    const initialSpawnInterval = enemySpawner["spawnInterval"];
    const initialEnemiesPerWave = enemySpawner["enemiesPerWave"];
    const initialMaxEnemies = enemySpawner["maxEnemiesOnScreen"];

    // Call increaseDifficulty directly (it's private but we can access it)
    enemySpawner["increaseDifficulty"]();

    expect(enemySpawner["spawnInterval"]).toBeLessThan(initialSpawnInterval);
    expect(enemySpawner["enemiesPerWave"]).toBeGreaterThan(
      initialEnemiesPerWave,
    );
    expect(enemySpawner["maxEnemiesOnScreen"]).toBeGreaterThan(
      initialMaxEnemies,
    );
  });

  it("should spawn elites late in the run", () => {
    mockScene.getRunProgress = vi.fn().mockReturnValue(1);
    const random = vi.spyOn(Math, "random").mockReturnValue(0.1);

    const spawner = new EnemySpawner(mockScene, availableEnemies, 3);
    const enemyType = spawner["selectEnemyType"]();

    expect(ENEMIES_DATA[enemyType].rank).toBe("elite");
    random.mockRestore();
  });

  it("should spawn minions at the start of the run", () => {
    mockScene.getRunProgress = vi.fn().mockReturnValue(0);
    const random = vi.spyOn(Math, "random").mockReturnValue(0.1);

    const spawner = new EnemySpawner(mockScene, availableEnemies, 6);
    const enemyType = spawner["selectEnemyType"]();

    expect(ENEMIES_DATA[enemyType].rank).toBe("minion");
    random.mockRestore();
  });

  it("should scale enemy stats with chapter difficulty and run progress", () => {
    mockScene.getRunProgress = vi.fn().mockReturnValue(1);
    const easy = new EnemySpawner(mockScene, ["wolf_minion"], 1);
    const hard = new EnemySpawner(mockScene, ["wolf_minion"], 6);

    easy["spawnEnemy"]({ x: 0, y: 0 });
    hard["spawnEnemy"]({ x: 0, y: 0 });

    const base = ENEMIES_DATA.wolf_minion.health;
    const easyHp = easy.getEnemies()[0].maxHealth;
    const hardHp = hard.getEnemies()[0].maxHealth;
    expect(easyHp).toBeGreaterThan(base);
    expect(hardHp).toBeGreaterThan(easyHp);
  });

  it("should compress the difficulty ramp for shorter chapters", () => {
    mockScene.getRunDuration = vi.fn().mockReturnValue(300);
    const spawner = new EnemySpawner(mockScene, availableEnemies);

    spawner.update(0, 5000, mockPlayerPos);

    expect(spawner["enemiesPerWave"]).toBe(3);
  });

  it("should clear all enemies", () => {
    // Add some mock enemies
    const mockEnemy1 = {
      isDead: false,
      destroy: vi.fn(),
    };
    const mockEnemy2 = {
      isDead: false,
      destroy: vi.fn(),
    };

    // @ts-expect-error just for test
    enemySpawner["enemies"] = [mockEnemy1, mockEnemy2];

    enemySpawner.clear();

    expect(mockEnemy1.destroy).toHaveBeenCalled();
    expect(mockEnemy2.destroy).toHaveBeenCalled();
    expect(enemySpawner.getEnemies()).toHaveLength(0);
  });

  it("should get only active enemies", () => {
    // Add some mock enemies with mixed alive/dead status
    const mockEnemy1 = { isDead: false };
    const mockEnemy2 = { isDead: true };
    const mockEnemy3 = { isDead: false };

    // @ts-expect-error just for test
    enemySpawner["enemies"] = [mockEnemy1, mockEnemy2, mockEnemy3];

    const activeEnemies = enemySpawner.getEnemies();

    expect(activeEnemies).toHaveLength(2);
    expect(activeEnemies).toContain(mockEnemy1);
    expect(activeEnemies).toContain(mockEnemy3);
  });
});
