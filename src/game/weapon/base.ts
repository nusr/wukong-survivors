import Phaser from "phaser";
import type { Player } from "../player";
import type { Enemy } from "../enemy";
import type { GameScene } from "../GameScene";
import { scaleManager } from "../ScaleManager";
import type { WeaponType } from "../../types";
import {
  WEAPONS,
  COLLECT_RANGE_BONUS,
  RARITY_SIZE,
  RARITY_DURATION,
  RARITY_SPEED,
  RARITY_DAMAGE,
  RARITY_MAX_LEVEL,
} from "../../constant";

/**
 * Configuration interface for weapon creation
 */
export interface WeaponConfig {
  type: WeaponType;
  isOrb?: boolean;
}

/**
 * Extended projectile sprite with additional weapon-related properties
 */
export interface ProjectileSprite extends Phaser.Physics.Arcade.Sprite {
  damage: number;
  piercing: number;
  distance: number;
  /** Enemies already hit by this projectile (prevents multi-hits per frame) */
  hitEnemies?: Set<Enemy>;
  /** Last hit timestamp per enemy for persistent (orb) hitboxes */
  hitTimes?: WeakMap<Enemy, number>;
  /** Optional on-hit effect such as slow or explosion */
  onHit?: (enemy: Enemy) => void;
}

// Weapon art is drawn pointing up while a rotation of 0 points right,
// so sprites need a quarter-turn to face their travel direction.
const DEFAULT_SPRITE_ANGLE_OFFSET = Math.PI / 2;
const SPRITE_ANGLE_OFFSET: Partial<Record<WeaponType, number>> = {
  plantain_fan: 0,
  xiaotian_hound: 0,
  monkey_hairs: 0,
};

// Round / thrown treasures spin while flying instead of pointing forward
const SPINNING_WEAPONS: ReadonlySet<WeaponType> = new Set<WeaponType>([
  "fireproof_cloak",
  "wind_tamer",
  "wind_fire_wheels",
  "golden_rope",
  "golden_rope_immortal",
  "heaven_earth_circle",
  "diamond_snare",
  "golden_cymbals",
  "spider_silk",
]);

const SPIN_SPEED_DEG = 720;

const PROJECTILE_HIT_RADIUS = 20;
const ORB_HIT_RADIUS = 25;

/** Non-mutating Fisher-Yates shuffle */
export function shuffle<T>(list: readonly T[]): T[] {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Draw a fading jagged lightning bolt between two points */
export function drawLightning(
  scene: GameScene,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  {
    color,
    width,
    duration = 250,
  }: { color: number; width: number; duration?: number },
): void {
  const graphics = scene.add.graphics();
  const segments = 6;
  const jitter = scaleManager.scaleValue(14);
  const points: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    points.push({
      x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * jitter * 2,
      y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * jitter * 2,
    });
  }
  points.push({ x: x2, y: y2 });

  // Wide translucent glow, then a bright core
  [
    { w: width * 3, c: color, a: 0.35 },
    { w: width, c: 0xffffff, a: 1 },
  ].forEach(({ w, c, a }) => {
    graphics.lineStyle(w, c, a);
    graphics.beginPath();
    graphics.moveTo(points[0].x, points[0].y);
    points.slice(1).forEach((p) => graphics.lineTo(p.x, p.y));
    graphics.strokePath();
  });

  scene.tweens.add({
    targets: graphics,
    alpha: 0,
    duration,
    onComplete: () => graphics.destroy(),
  });
}

/**
 * Data structure for orb-type weapon projectiles
 */
export interface OrbData {
  sprite: ProjectileSprite;
  offset: number;
}

/**
 * Abstract base class for all weapons in the game
 * Provides common functionality and defines the interface for weapon implementations
 */
export abstract class Weapon {
  protected scene: GameScene;
  protected player: Player;
  public level: number;
  public maxLevel: number;
  private _damage: number;
  public coolDown: number;
  private lastFired: number;
  public type: WeaponType;
  public orbs: OrbData[] = [];
  protected projectileGroup: Phaser.Physics.Arcade.Group;
  private collectRangeBonus: number = 0;
  public projectileCount: number = 1;
  public projectileSpeed: number;
  public piercing: number = 1;
  public isOrb: boolean = false;
  public rotationSpeed = 0;
  public rotationAngle = 0;
  public rotationRadius = 0;
  public armorBreak = 0;
  protected lastAimAngle = 0;

  /**
   * Create a new weapon
   * @param scene Game scene reference
   * @param player Player reference
   * @param config Weapon configuration
   */
  constructor(scene: GameScene, player: Player, config: WeaponConfig) {
    const weaponData = WEAPONS[config.type];
    if (!scene.textures.exists(config.type)) {
      console.log(
        `Weapon texture '${config.type}' not found. Please ensure the SVG file is preloaded correctly.`,
      );
    }

    this.scene = scene;
    this.player = player;
    this.level = 1;
    this.maxLevel =
      RARITY_MAX_LEVEL[weaponData.rarity] ?? RARITY_MAX_LEVEL.common;
    this._damage = weaponData.baseDamage ?? 0;
    this.coolDown = weaponData.attackSpeed ?? 0;
    this.lastFired = 0;
    this.type = config.type;
    this.projectileGroup = scene.physics.add.group();
    this.projectileSpeed = RARITY_SPEED[weaponData.rarity] ?? 0;
    this.isOrb = config.isOrb ?? false;
  }

  public get projectiles() {
    return (this.projectileGroup?.getChildren() || []) as ProjectileSprite[];
  }

  public get damage(): number {
    const isCrit =
      this.player.critRate > 0 && Math.random() <= this.player.critRate;

    const damage = this._damage + this.player.attack;

    const finalDamage = isCrit ? damage * 1.5 : damage;

    return finalDamage * (1 + this.armorBreak);
  }

  public set damage(value: number) {
    this._damage = value;
  }

  /**
   * Update weapon logic and handle firing
   * @param time Current game time
   * @param enemies Array of active enemies
   */
  public update(time: number, enemies: Enemy[], delta = 1000 / 60): void {
    if (this.isOrb) {
      this.rotationAngle += this.rotationSpeed * (delta / 1000);
      const playerPos = this.scene.getPlayerPosition();

      const radius = scaleManager.scaleValue(this.rotationRadius);

      // Update each orb's position around the player
      this.orbs.forEach((orb) => {
        const adjustedAngle = this.rotationAngle + orb.offset;
        orb.sprite.x = playerPos.x + Math.cos(adjustedAngle) * radius;
        orb.sprite.y = playerPos.y + Math.sin(adjustedAngle) * radius;
        orb.sprite.rotation = this.spins
          ? (orb.sprite.rotation ?? 0) + 12 * (delta / 1000)
          : adjustedAngle + Math.PI / 2 + this.spriteAngleOffset;
      });
      return;
    }

    if (time - this.lastFired >= this.coolDown) {
      this.scene.playPlayerFireSound();
      this.fire(enemies);
      this.lastFired = time;
    }
  }

  /**
   * Upgrade the weapon if not at max level
   */
  public upgrade(): void {
    if (this.level < this.maxLevel) {
      this.level++;
      this._damage += RARITY_DAMAGE[WEAPONS[this.type].rarity];
      this.applyUpgrade();

      this.orbs.forEach((orb) => {
        orb.sprite.damage = this.damage;
      });
      this.projectiles.forEach((item) => {
        const projectile = item as ProjectileSprite;
        projectile.damage = this.damage;
      });
    }
  }

  /**
   * Apply weapon-specific upgrades - must be implemented by subclasses
   */
  protected abstract applyUpgrade(): void;

  /**
   * Increase the weapon's own base damage without baking in player attack,
   * crit or armor-break multipliers (which the `damage` getter applies).
   */
  protected addBaseDamage(value: number): void {
    this._damage += value;
  }

  protected get spriteAngleOffset(): number {
    return SPRITE_ANGLE_OFFSET[this.type] ?? DEFAULT_SPRITE_ANGLE_OFFSET;
  }

  protected get spins(): boolean {
    return SPINNING_WEAPONS.has(this.type);
  }

  /**
   * Orient a projectile sprite along its travel direction (or start spinning)
   */
  protected orientProjectile(projectile: ProjectileSprite, angle: number) {
    if (this.spins) {
      projectile.setAngularVelocity?.(SPIN_SPEED_DEG);
    } else {
      projectile.setRotation(angle + this.spriteAngleOffset);
    }
  }

  /**
   * Direction to attack in: movement direction while moving, otherwise the
   * nearest enemy, otherwise the last direction used.
   */
  protected getAimAngle(enemies: Enemy[] = []): number {
    const velocity = this.player.sprite.body?.velocity;
    if (velocity && (velocity.x !== 0 || velocity.y !== 0)) {
      this.lastAimAngle = Math.atan2(velocity.y, velocity.x);
    } else if (enemies[0]) {
      const playerPos = this.scene.getPlayerPosition();
      this.lastAimAngle = Phaser.Math.Angle.Between(
        playerPos.x,
        playerPos.y,
        enemies[0].sprite.x,
        enemies[0].sprite.y,
      );
    }
    return this.lastAimAngle;
  }

  /**
   * Get all enemies within a specified range of the player
   */
  protected getEnemiesInRange(enemies: Enemy[], range: number): Enemy[] {
    if (enemies.length === 0) return [];

    const playerPos = this.scene.getPlayerPosition();
    const rangeSq = range * range;

    return enemies.filter((enemy) => {
      const dx = enemy.sprite.x - playerPos.x;
      const dy = enemy.sprite.y - playerPos.y;
      return dx * dx + dy * dy <= rangeSq;
    });
  }

  /**
   * Get the player's movement angle based on velocity
   * Returns 0 if player is not moving
   * @returns Angle in radians
   */
  protected getPlayerAngle(): number {
    const velocity = this.player.sprite.body?.velocity;
    return velocity && (velocity.x !== 0 || velocity.y !== 0)
      ? Math.atan2(velocity.y, velocity.x)
      : 0;
  }

  protected createProjectile(x?: number): ProjectileSprite {
    const playerPos = this.scene.getPlayerPosition();

    const weaponData = WEAPONS[this.type];

    const projectileSize = scaleManager.scaleValue(
      RARITY_SIZE[weaponData.rarity],
    );

    let projectile: ProjectileSprite;

    // Hit radius scales with the screen like the sprites themselves
    let distance = scaleManager.scaleValue(PROJECTILE_HIT_RADIUS);

    if (this.isOrb) {
      distance = scaleManager.scaleValue(ORB_HIT_RADIUS);
      projectile = this.scene.physics.add.sprite(
        0,
        0,
        this.type,
      ) as ProjectileSprite;
    } else {
      projectile = this.projectileGroup.create(
        x ?? playerPos.x,
        playerPos.y,
        this.type,
      ) as ProjectileSprite;
    }

    projectile.setCircle(projectileSize / 2);
    projectile.setDisplaySize(projectileSize, projectileSize);
    projectile.damage = this.damage;
    projectile.piercing = this.piercing;
    projectile.distance = distance;

    return projectile;
  }

  protected createOrbs(): void {
    if (this.orbs.length === this.projectileCount) {
      return;
    }

    this.scene.playPlayerFireSound();

    this.orbs.forEach((orb) => orb.sprite.destroy());
    this.orbs = [];

    for (let i = 0; i < this.projectileCount; i++) {
      const orb = this.createProjectile();
      this.orbs.push({
        sprite: orb,
        offset: ((Math.PI * 2) / this.projectileCount) * i,
      });
    }
  }

  protected generateProjectileAngle(
    _index: number,
    enemy?: Enemy,
    enemies: Enemy[] = [],
  ): number {
    if (!enemy) {
      return this.getAimAngle(enemies);
    }
    const playerPos = this.scene.getPlayerPosition();
    return Phaser.Math.Angle.Between(
      playerPos.x,
      playerPos.y,
      enemy.sprite.x,
      enemy.sprite.y,
    );
  }

  // Fire the weapon
  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();
    const weaponData = WEAPONS[this.type];
    const duration = RARITY_DURATION[weaponData.rarity];

    for (let i = 0; i < this.projectileCount; i++) {
      const angle = this.generateProjectileAngle(
        i,
        enemies[i] ?? enemies[0],
        enemies,
      );
      const projectile = this.createProjectile(
        playerPos.x + (i === 0 ? -10 : 10),
      );

      projectile.setVelocity(
        Math.cos(angle) * this.projectileSpeed,
        Math.sin(angle) * this.projectileSpeed,
      );
      this.orientProjectile(projectile, angle);

      this.scene.time.delayedCall(duration, () => {
        if (projectile.active) projectile.destroy();
      });
    }
  }

  protected updateCollectRange(): void {
    this.player.collectRange -= this.collectRangeBonus;

    this.collectRangeBonus = COLLECT_RANGE_BONUS * this.level;

    this.player.collectRange += this.collectRangeBonus;
  }

  public destroy(): void {
    this.projectileGroup.clear(true, true);
    this.orbs.forEach((orb: OrbData) => orb.sprite.destroy());
  }
}
