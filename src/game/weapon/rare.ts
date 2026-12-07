import Phaser from "phaser";
import type { Player } from "../player";
import type { Enemy } from "../enemy";
import type { GameScene } from "../GameScene";
import { scaleManager } from "../ScaleManager";
import { Weapon, shuffle, drawLightning, type ProjectileSprite } from "./base";

/**
 * Fireproof Cloak weapon class
 * Creates rotating fire orbs around the player that deal damage to nearby enemies
 */
export class FireproofCloak extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "fireproof_cloak",
      isOrb: true,
    });
    this.rotationRadius = 80;
    this.rotationSpeed = 2; // Initial rotation speed

    // Initialize orbs on creation
    this.createOrbs();
  }

  /**
   * Apply upgrades when weapon levels up
   */
  protected applyUpgrade(): void {
    // Level-based upgrades
    if (this.level === 2) {
      // Add second orb at level 2
      this.projectileCount = 2;
      this.createOrbs();
    } else if (this.level === 3) {
      // Increase radius at level 3
      this.rotationRadius = 100;
    } else if (this.level === 4) {
      // Add third orb at level 4
      this.projectileCount = 3;
      this.createOrbs();
    } else if (this.level === 5) {
      // Increase rotation speed at max level
      this.rotationSpeed = 3;
    }
  }
}

/**
 * Fire Lance weapon class
 * Fast piercing spear that travels quickly and can pierce through multiple enemies
 * at higher levels
 */
export class FireLance extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "fire_lance",
    });
    this.piercing = 2; // Can pierce through 2 enemies initially
  }

  /**
   * Apply upgrades when weapon levels up
   * Enhances damage, piercing, speed, and reduces cool down
   */
  protected applyUpgrade(): void {
    // Reduce cool down with a minimum of 600ms
    this.coolDown = Math.max(600, this.coolDown - 150);

    // Increase piercing capability at level 3
    if (this.level >= 3) this.piercing = 3;

    // Increase speed at max level
    if (this.level >= 5) this.projectileSpeed = 600;
  }
}

// Twin Blades - Fast dual strike
export class TwinBlades extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "twin_blades",
    });
    this.projectileCount = 2;
  }

  protected applyUpgrade(): void {
    this.coolDown = Math.max(400, this.coolDown - 100);
    if (this.level >= 5) this.projectileSpeed += 150;
  }
}

// Thunder Drum - Lightning strikes
export class ThunderDrum extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "thunder_drum",
    });
    this.projectileCount = 3;
  }

  protected fire(enemies: Enemy[]): void {
    // Copy before shuffling: the list is shared (sorted by distance) with
    // every other weapon this frame
    const targets = shuffle(enemies).slice(0, this.projectileCount);

    targets.forEach((target) => {
      const { x, y } = target.sprite;
      drawLightning(this.scene, x, y - scaleManager.scaleValue(220), x, y, {
        color: 0xfff27a,
        width: 3,
      });

      const flash = this.scene.add.image(x, y, this.type);
      flash.setDisplaySize(
        scaleManager.scaleValue(48),
        scaleManager.scaleValue(48),
      );

      this.scene.tweens.add({
        targets: flash,
        alpha: 0,
        scale: flash.scale * 1.5,
        duration: 300,
        onComplete: () => flash.destroy(),
      });
      target.takeDamage(this.damage);
      target.applySlow(0.2, 300);
    });
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.projectileCount = 4;
    if (this.level >= 3) this.coolDown = 1300;
    if (this.level >= 4) this.projectileCount = 5;
    if (this.level >= 5) this.addBaseDamage(5);
  }
}

// Ice Needle - Slowing projectiles
export class IceNeedle extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "ice_needle",
    });
    this.projectileCount = 3;
  }

  protected generateProjectileAngle(i: number): number {
    return ((Math.PI * 2) / this.projectileCount) * i;
  }

  protected createProjectile(x?: number): ProjectileSprite {
    const projectile = super.createProjectile(x);
    projectile.onHit = (enemy) => enemy.applySlow(0.5, 1500);
    return projectile;
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.projectileCount = 4;
    if (this.level >= 3) this.coolDown = 700;
    if (this.level >= 4) this.projectileCount = 5;
    if (this.level >= 5) this.projectileSpeed += 100;
  }
}

// Golden Rope - Binding weapon
export class GoldenRope extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "golden_rope",
    });
    this.projectileCount = 2;
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.projectileCount = 3;
    if (this.level >= 4) this.projectileCount = 4;
    if (this.level >= 5) this.coolDown = 1000;
  }
}

// Seven Star Sword - Daoist weapon
export class SevenStarSword extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "seven_star_sword",
      isOrb: true,
    });
    this.projectileCount = 3;
    this.rotationRadius = 90;
    this.createOrbs();
  }

  public update(time: number): void {
    const playerPos = this.scene.getPlayerPosition();
    const rotation = (time / 1000) * 3;

    const radius = scaleManager.scaleValue(this.rotationRadius);

    this.orbs.forEach((orb) => {
      const angle = rotation + orb.offset;
      orb.sprite.x = playerPos.x + Math.cos(angle) * radius;
      orb.sprite.y = playerPos.y + Math.sin(angle) * radius;
      orb.sprite.setRotation(angle + Math.PI / 2);
    });
  }
  protected applyUpgrade(): void {
    this.rotationRadius += 10;
    if (this.level >= 3) {
      this.projectileCount = 5;
      this.createOrbs();
    }
    if (this.level >= 5) {
      this.projectileCount = 7;
      this.createOrbs();
    }
  }
}

// Demon Revealing Mirror - Monster Revealing Mirror
export class DemonRevealingMirror extends Weapon {
  private revealRadius: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "demon_revealing_mirror",
    });
    this.revealRadius = scaleManager.scaleValue(200);
    this.armorBreak = 0.5;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();

    // Create demon mirror aura
    const graphics = this.scene.add.graphics();
    graphics.lineStyle(3, 0xffffff, 1);
    graphics.strokeCircle(0, 0, this.revealRadius);
    graphics.setPosition(playerPos.x, playerPos.y);

    this.getEnemiesInRange(enemies, this.revealRadius).forEach((enemy) => {
      enemy.takeDamage(this.damage);

      // Weakness marking effect
      const marker = this.scene.add.graphics();
      marker.lineStyle(2, 0xff0000, 1);
      marker.strokeCircle(0, 0, 20);
      marker.setPosition(enemy.sprite.x, enemy.sprite.y - 30);

      this.scene.tweens.add({
        targets: marker,
        alpha: 0,
        y: enemy.sprite.y - 50,
        duration: 1000,
        onComplete: () => marker.destroy(),
      });
    });

    this.scene.tweens.add({
      targets: graphics,
      scaleX: 1.3,
      scaleY: 1.3,
      alpha: 0,
      duration: 800,
      onComplete: () => graphics.destroy(),
    });
  }

  protected applyUpgrade(): void {
    this.revealRadius += scaleManager.scaleValue(25);
    if (this.level >= 2) this.armorBreak = 0.6;
    if (this.level >= 3) this.armorBreak = 0.7;
    if (this.level >= 5) this.armorBreak = 0.8;
  }
}

// Dragon Scale Sword - White Dragon Horse's weapon
export class DragonScaleSword extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "dragon_scale_sword",
    });
  }

  protected applyUpgrade(): void {
    this.projectileSpeed += 50;
    if (this.level >= 2) this.projectileCount = 2;
    if (this.level >= 4) this.projectileCount = 3;
    if (this.level >= 5) {
      this.projectileCount = 3;
      this.coolDown = 900;
    }
  }
}

// Spider Silk - Silk Cave webs that ensnare and slow enemies
export class SpiderSilk extends Weapon {
  private webRadius: number;
  private webDuration: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "spider_silk",
    });
    this.webRadius = 60;
    this.webDuration = 2000;
  }

  protected createProjectile(x?: number): ProjectileSprite {
    const projectile = super.createProjectile(x);
    projectile.onHit = (enemy) => this.spinWeb(enemy.sprite.x, enemy.sprite.y);
    return projectile;
  }

  private spinWeb(x: number, y: number): void {
    const radius = scaleManager.scaleValue(this.webRadius);
    const web = this.scene.add.graphics();
    web.setPosition(x, y);
    web.setDepth(-1);
    web.lineStyle(1.5, 0xf5f5f5, 0.8);
    const spokes = 8;
    for (let i = 0; i < spokes; i++) {
      const a = (Math.PI * 2 * i) / spokes;
      web.lineBetween(0, 0, Math.cos(a) * radius, Math.sin(a) * radius);
    }
    [0.35, 0.65, 1].forEach((r) => {
      web.beginPath();
      for (let i = 0; i <= spokes; i++) {
        const a = (Math.PI * 2 * i) / spokes;
        const px = Math.cos(a) * radius * r;
        const py = Math.sin(a) * radius * r;
        if (i === 0) web.moveTo(px, py);
        else web.lineTo(px, py);
      }
      web.strokePath();
    });

    const enemies = this.scene.getEnemies();
    enemies.forEach((enemy) => {
      const dist = Phaser.Math.Distance.Between(
        x,
        y,
        enemy.sprite.x,
        enemy.sprite.y,
      );
      if (dist <= radius) enemy.applySlow(0.4, this.webDuration);
    });

    this.scene.tweens.add({
      targets: web,
      alpha: 0,
      delay: this.webDuration - 400,
      duration: 400,
      onComplete: () => web.destroy(),
    });
  }

  protected applyUpgrade(): void {
    this.webRadius += 8;
    if (this.level >= 2) this.projectileCount = 2;
    if (this.level >= 4) this.webDuration = 2800;
    if (this.level >= 5) this.projectileCount = 3;
    if (this.level >= 6) this.coolDown = Math.max(700, this.coolDown - 300);
  }
}

const HOUND_SIZE = 44;

// Xiaotian Hound - Erlang Shen's celestial hound hunts enemies on its own
export class XiaotianHound extends Weapon {
  private houndSpeed: number;
  private leashRange = 420;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "xiaotian_hound",
      isOrb: true,
    });
    this.houndSpeed = 260;
    this.summonHounds();
  }

  private summonHounds(): void {
    this.createOrbs();
    const { x, y } = this.scene.getPlayerPosition();
    const size = scaleManager.scaleValue(HOUND_SIZE);
    this.orbs.forEach(({ sprite }) => {
      sprite.x = x;
      sprite.y = y;
      sprite.setDisplaySize(size, size);
    });
  }

  public update(_time: number, enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();
    const leash = scaleManager.scaleValue(this.leashRange);

    this.orbs.forEach(({ sprite: hound, offset }, index) => {
      const distToPlayer = Phaser.Math.Distance.Between(
        hound.x,
        hound.y,
        playerPos.x,
        playerPos.y,
      );

      // Each hound picks a different nearby enemy, but never strays too far
      const target =
        distToPlayer > leash ? undefined : (enemies[index] ?? enemies[0]);
      const goal = target
        ? { x: target.sprite.x, y: target.sprite.y }
        : {
            x: playerPos.x + Math.cos(offset) * scaleManager.scaleValue(50),
            y: playerPos.y + Math.sin(offset) * scaleManager.scaleValue(50),
          };

      const dist = Phaser.Math.Distance.Between(
        hound.x,
        hound.y,
        goal.x,
        goal.y,
      );
      if (dist < 4) {
        hound.setVelocity(0, 0);
        return;
      }
      const speed = target ? this.houndSpeed : this.houndSpeed * 1.4;
      const angle = Phaser.Math.Angle.Between(hound.x, hound.y, goal.x, goal.y);
      hound.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
      hound.setFlipX(Math.cos(angle) < 0);
    });
  }

  protected applyUpgrade(): void {
    this.houndSpeed += 25;
    if (this.level >= 3) this.leashRange = 520;
    if (this.level >= 5) {
      this.projectileCount = 2;
      this.summonHounds();
    }
  }
}
