import Phaser from "phaser";
import { scaleManager } from "./ScaleManager";
import {
  ENEMIES_DATA,
  ENEMY_SIZE,
  getChapterScaling,
  type ChapterScaling,
} from "../constant";
import type { EnemyType } from "../types";
import type { GameScene } from "./GameScene";
import type { Position } from "./player";
import { SpritePool } from "./SpritePool";

/**
 * Enemy class represents hostile entities in the game that target the player
 */
export class Enemy {
  public sprite: Phaser.Physics.Arcade.Sprite;
  public type: EnemyType;
  public maxHealth: number;
  public health: number;
  public speed: number;
  public damage: number;
  public expValue: number;
  public goldValue: number;
  public isDead: boolean;
  private scene: GameScene;
  private baseSpeed: number;
  private slowFactor = 1;
  private slowUntil = 0;
  private knockbackUntil = 0;
  private flashTimer?: Phaser.Time.TimerEvent;
  private pool?: SpritePool;
  private released = false;

  /**
   * Create a new enemy instance
   * @param scene Game scene reference
   * @param x Initial x position
   * @param y Initial y position
   * @param enemyType Type of enemy to create
   * @param scaling Chapter difficulty multipliers for health and damage
   * @param pool Optional sprite pool to recycle the sprite through
   */
  constructor(
    scene: GameScene,
    x: number,
    y: number,
    enemyType: EnemyType,
    scaling: Pick<ChapterScaling, "health" | "damage"> = {
      health: 1,
      damage: 1,
    },
    pool?: SpritePool,
  ) {
    this.scene = scene;
    this.pool = pool;
    this.type = enemyType;
    this.isDead = false;

    // Get enemy data from constants
    const enemyData = ENEMIES_DATA[enemyType];

    // Initialize properties from enemy data
    this.maxHealth = Math.round(enemyData.health * scaling.health);
    this.health = this.maxHealth;
    this.speed = enemyData.speed;
    this.baseSpeed = enemyData.speed;
    this.damage = Math.round(enemyData.damage * scaling.damage);
    this.expValue = enemyData.xpValue;
    this.goldValue = enemyData.goldValue;

    // Create (or recycle) the enemy sprite with loaded texture
    if (pool) {
      this.sprite = pool.acquire(x, y, enemyType);
      // A recycled sprite may still be in the white hit-flash tint mode
      this.sprite.setTintMode?.(Phaser.TintModes?.MULTIPLY ?? 0);
    } else {
      this.sprite = scene.physics.add.sprite(x, y, enemyType);
    }

    // Set display size based on enemy rank with responsive scaling
    const baseSize = ENEMY_SIZE[enemyData.rank];
    const displaySize = scaleManager.scaleValue(baseSize);
    this.sprite.setDisplaySize(displaySize, displaySize);

    // Set collision body to match sprite size
    this.sprite.body?.setSize(displaySize, displaySize);
  }

  /**
   * Update enemy behavior - primarily movement towards player
   * @param playerPos Current player position
   */
  public update(playerPos: Position): void {
    if (this.isDead) return;

    const now = this.now();

    // Let knockback / pull effects play out before resuming the chase
    if (now < this.knockbackUntil) return;

    if (this.slowFactor !== 1 && now >= this.slowUntil) {
      this.slowFactor = 1;
      this.speed = this.baseSpeed;
      this.sprite.clearTint();
    }

    // Calculate direction vector towards player
    const dx = playerPos.x - this.sprite.x;
    const dy = playerPos.y - this.sprite.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // Normalize direction vector and apply speed
    if (distance > 0) {
      this.sprite.setVelocity(
        (dx / distance) * this.speed,
        (dy / distance) * this.speed,
      );
    }
  }

  /**
   * Apply damage to the enemy
   * @param damage Amount of damage to apply
   * @returns True if enemy was killed, false otherwise
   */
  public takeDamage(damage: number): boolean {
    if (this.isDead) return false;

    // Reduce health
    this.health -= damage;

    this.flashHit();

    // Check if enemy was killed
    if (this.health <= 0) {
      this.handleDeath();
      return true;
    }
    return false;
  }

  /**
   * Set enemy velocity
   * @param x X component of velocity
   * @param y Y component of velocity
   */
  public setVelocity(x: number, y: number): void {
    if (this.isDead) return;
    if (this.sprite.body && "setVelocity" in this.sprite.body) {
      this.sprite.body.setVelocity(x, y);
    }
  }

  /**
   * Push the enemy with a velocity that is not overridden by its chase AI
   * until the duration elapses.
   */
  public knockback(vx: number, vy: number, duration = 250): void {
    if (this.isDead) return;
    this.setVelocity(vx, vy);
    this.knockbackUntil = Math.max(this.knockbackUntil, this.now() + duration);
  }

  /**
   * Slow the enemy. The strongest active slow wins and slows never stack
   * into a permanent speed loss.
   * @param factor Speed multiplier (0 = frozen, 1 = no slow)
   */
  public applySlow(factor: number, duration: number): void {
    if (this.isDead) return;
    const now = this.now();
    const clamped = Phaser.Math.Clamp(factor, 0, 1);
    if (now >= this.slowUntil || clamped <= this.slowFactor) {
      this.slowFactor = clamped;
    }
    this.slowUntil = Math.max(this.slowUntil, now + duration);
    this.speed = this.baseSpeed * this.slowFactor;
    if (this.slowFactor < 1 && !this.isDead) {
      this.sprite.setTint(0x88ccff);
    }
  }

  public get isSlowed(): boolean {
    return this.slowFactor < 1 && this.now() < this.slowUntil;
  }

  private now(): number {
    return this.scene.time?.now ?? 0;
  }

  private flashHit(): void {
    const sprite = this.sprite;
    sprite.setTintMode?.(Phaser.TintModes?.FILL ?? 1);
    sprite.setTint(0xffffff);
    this.flashTimer?.remove();
    this.flashTimer = this.scene.time.delayedCall(60, () => {
      if (this.isDead) return;
      sprite.setTintMode?.(Phaser.TintModes?.MULTIPLY ?? 0);
      if (this.isSlowed) {
        sprite.setTint(0x88ccff);
      } else {
        sprite.clearTint();
      }
    });
  }

  /**
   * Handle enemy death logic
   */
  private handleDeath(): void {
    if (this.isDead) return;
    this.isDead = true;
    this.flashTimer?.remove();

    // Spawn experience points at enemy position
    this.scene.spawnExperience(this.sprite.x, this.sprite.y, this.expValue);
    this.scene.onEnemyKilled(this);

    this.releaseSprite();
  }

  /**
   * Return the sprite to the pool (or destroy it when not pooled). Safe to
   * call more than once so a recycled sprite is never released twice.
   */
  private releaseSprite(): void {
    if (this.released) return;
    this.released = true;
    if (this.pool) {
      this.pool.release(this.sprite);
    } else {
      this.sprite?.destroy();
    }
  }

  /**
   * Explicitly destroy the enemy
   */
  public destroy(): void {
    this.flashTimer?.remove();
    this.releaseSprite();
  }
}

/**
 * EnemySpawner class handles spawning and managing enemy waves following Vampire Survivors style spawning rules
 */
export class EnemySpawner {
  private scene: GameScene;
  private enemies: Enemy[];
  private spawnTimer: number;
  private spawnInterval: number;
  private baseSpawnInterval: number;
  private enemiesPerWave: number;
  private maxEnemiesOnScreen: number;
  private difficultyTimer: number;
  private availableEnemies: EnemyType[];
  private minSpawnDistance: number;
  private maxSpawnDistance: number;
  private difficulty: number;
  private rampInterval: number;
  private pool: SpritePool;
  private minions: EnemyType[];
  private elites: EnemyType[];

  /**
   * Create a new enemy spawner
   * @param scene Game scene reference
   * @param availableEnemies Array of enemy types that can be spawned
   * @param difficulty Chapter difficulty (1-6)
   */
  constructor(
    scene: GameScene,
    availableEnemies: EnemyType[],
    difficulty: number = 1,
  ) {
    this.scene = scene;
    this.enemies = [];
    this.spawnTimer = 0;
    this.baseSpawnInterval = 1500; // Base spawn interval: 1.5 seconds
    this.spawnInterval = this.baseSpawnInterval;
    this.enemiesPerWave = 2; // Start with 2 enemies per wave
    this.maxEnemiesOnScreen = 100; // Max enemies on screen at once
    this.difficultyTimer = 0;
    this.difficulty = difficulty;
    // 60 ramps per run: every 30s for the default 30-minute chapter
    this.rampInterval = Math.max(
      1000,
      (scene.getRunDuration?.() ?? 1800) * (1000 / 60),
    );
    this.pool = new SpritePool(scene);
    this.availableEnemies =
      availableEnemies.length > 0 ? availableEnemies : ["wolf_minion"];
    this.minions = this.availableEnemies.filter(
      (type) => ENEMIES_DATA[type].rank === "minion",
    );
    this.elites = this.availableEnemies.filter(
      (type) => ENEMIES_DATA[type].rank === "elite",
    );

    // Spawn distance from player (just outside visible screen)
    this.minSpawnDistance = 500; // Minimum spawn distance
    this.maxSpawnDistance = 700; // Maximum spawn distance
  }

  /**
   * Update spawner logic and all active enemies
   * @param _time Current game time
   * @param delta Time since last update in milliseconds
   * @param playerPos Current player position
   */
  public update(_time: number, delta: number, playerPos: Position): void {
    // Drop dead enemies (in place) and update the living ones
    let alive = 0;
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      enemy.update(playerPos);
      this.enemies[alive++] = enemy;
    }
    this.enemies.length = alive;

    // Handle enemy spawning if below max limit
    if (this.enemies.length < this.maxEnemiesOnScreen) {
      this.spawnTimer += delta;
      if (this.spawnTimer >= this.spawnInterval) {
        this.spawnTimer = 0;
        this.spawnWave(playerPos);
      }
    }

    // Increase difficulty over time (Vampire Survivors style)
    this.difficultyTimer += delta;
    if (this.difficultyTimer >= this.rampInterval) {
      this.difficultyTimer = 0;
      this.increaseDifficulty();
    }
  }

  /**
   * Increase game difficulty by adjusting spawn parameters
   */
  private increaseDifficulty(): void {
    // Increase enemies per wave (capped at 10)
    this.enemiesPerWave = Math.min(10, this.enemiesPerWave + 1);

    // Decrease spawn interval for faster spawning (minimum 500ms)
    this.spawnInterval = Math.max(500, this.spawnInterval - 100);

    // Increase max enemies on screen (capped at 300)
    this.maxEnemiesOnScreen = Math.min(300, this.maxEnemiesOnScreen + 20);
  }

  /**
   * Spawn a wave of enemies based on current game state
   * @param playerPos Current player position
   */
  private spawnWave(playerPos: Position): void {
    const { waveSize } = this.getScaling();

    // Ensure we don't exceed max enemies on screen
    const spawnCount = Math.min(
      this.enemiesPerWave * waveSize,
      this.maxEnemiesOnScreen - this.enemies.length,
    );

    // Spawn each enemy in the wave
    for (let i = 0; i < spawnCount; i++) {
      this.spawnEnemy(playerPos);
    }
  }

  /**
   * Spawn a single enemy at a random position around the player
   * @param playerPos Current player position
   */
  private spawnEnemy(playerPos: Position): void {
    // Calculate random spawn position outside visible screen
    const angle = Math.random() * Math.PI * 2; // Random angle around player

    // Random distance between min and max spawn distance
    const distance =
      this.minSpawnDistance +
      Math.random() * (this.maxSpawnDistance - this.minSpawnDistance);

    // Calculate spawn coordinates
    const x = playerPos.x + Math.cos(angle) * distance;
    const y = playerPos.y + Math.sin(angle) * distance;

    // Select appropriate enemy type based on game progression
    const enemyType = this.selectEnemyType();

    // Create and add enemy
    const enemy = new Enemy(
      this.scene,
      x,
      y,
      enemyType,
      this.getScaling(),
      this.pool,
    );
    this.enemies.push(enemy);
  }

  /**
   * Select enemy type based on game time and difficulty
   * @returns EnemyType to spawn
   */
  private selectEnemyType(): EnemyType {
    const { eliteChance } = this.getScaling();

    const { minions, elites } = this;

    // Decide whether to spawn elite or minion
    const spawnElite = elites.length > 0 && Math.random() < eliteChance;

    // Select appropriate enemy pool based on decision
    const pool = spawnElite
      ? elites
      : minions.length > 0
        ? minions
        : this.availableEnemies;

    // Randomly select from the determined pool
    return pool[Math.floor(Math.random() * pool.length)];
  }

  private getScaling(): ChapterScaling {
    return getChapterScaling(
      this.difficulty,
      this.scene.getRunProgress?.() ?? 0,
    );
  }

  /**
   * Get all active (non-dead) enemies
   * @returns Array of active enemies
   */
  public getEnemies(): Enemy[] {
    return this.enemies.filter((enemy) => !enemy.isDead);
  }

  /**
   * Clear all enemies from the spawner
   */
  public clear(): void {
    // Destroy all enemy sprites
    this.enemies.forEach((enemy) => enemy.destroy());
    // Clear the enemy array
    this.enemies = [];
    this.pool.clear();
  }
}
