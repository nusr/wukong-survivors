import Phaser from "phaser";
import type { Player } from "../player";
import type { Enemy } from "../enemy";
import type { GameScene } from "../GameScene";
import { scaleManager } from "../ScaleManager";
import { Weapon, type ProjectileSprite } from "./base";

// Wind Tamer - Area damage pearl
export class WindTamer extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "wind_tamer",
      isOrb: true,
    });
    this.rotationSpeed = 2;
    this.rotationRadius = 60;
    this.createOrbs();
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.rotationSpeed = 3;
    if (this.level >= 3) {
      this.rotationRadius = 80;
    }
    if (this.level >= 4) this.rotationSpeed = 4;
    if (this.level >= 5) {
      this.projectileCount = 2;
      this.createOrbs();
    }
  }
}

// Violet Bell - Sound wave weapon
export class VioletBell extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "violet_bell",
    });
    this.projectileCount = 3;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();
    const angles = [];

    for (let i = 0; i < this.projectileCount; i++) {
      angles.push((Math.PI * 2 * i) / this.projectileCount);
    }

    angles.forEach(() => {
      const wave = this.scene.add.circle(
        playerPos.x,
        playerPos.y,
        20,
        0x9370db,
        0.3,
      );

      this.scene.tweens.add({
        targets: wave,
        radius: 150,
        alpha: 0,
        duration: 1000,
        ease: "Power2",
        onUpdate: () => {
          enemies.forEach((enemy) => {
            const dist = Phaser.Math.Distance.Between(
              wave.x,
              wave.y,
              enemy.sprite.x,
              enemy.sprite.y,
            );
            if (dist <= wave.radius && dist >= wave.radius - 20) {
              enemy.takeDamage(this.damage);
            }
          });
        },
        onComplete: () => wave.destroy(),
      });
    });
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.projectileCount = 4;
    if (this.level >= 3) this.coolDown = 1200;
    if (this.level >= 4) this.projectileCount = 5;
    if (this.level >= 5) this.coolDown = 1000;
  }
}

// Mace - Heavy damage weapon
export class Mace extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "mace",
    });
  }

  protected applyUpgrade(): void {
    if (this.level >= 3) this.coolDown = 1500;
    if (this.level >= 5) this.addBaseDamage(5);
  }
}

// Bull Horns - Charge attack
export class BullHorns extends Weapon {
  private chargeRadius: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "bull_horns",
    });
    this.chargeRadius = 150;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();

    // Create charge effect
    const circle = this.scene.add.circle(
      playerPos.x,
      playerPos.y,
      this.chargeRadius,
      0x8b0000,
      0.3,
    );

    this.getEnemiesInRange(enemies, this.chargeRadius).forEach((enemy) => {
      enemy.takeDamage(this.damage);
      const angle = Phaser.Math.Angle.Between(
        playerPos.x,
        playerPos.y,
        enemy.sprite.x,
        enemy.sprite.y,
      );
      enemy.knockback(Math.cos(angle) * 300, Math.sin(angle) * 300);
    });

    this.scene.tweens.add({
      targets: circle,
      alpha: 0,
      duration: 500,
      onComplete: () => circle.destroy(),
    });
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.chargeRadius = 180;
    if (this.level >= 3) this.coolDown = 2000;
    if (this.level >= 4) this.chargeRadius = 200;
    if (this.level >= 5) this.addBaseDamage(5);
  }
}

// Wind Fire Wheels - Dual spinning wheels
export class WindFireWheels extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "wind_fire_wheels",
      isOrb: true,
    });
    this.projectileCount = 2;
    this.rotationRadius = 70;
    this.rotationSpeed = 4;
    this.createOrbs();
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.rotationSpeed = 5;
    if (this.level >= 3) this.rotationRadius = 90;
    if (this.level >= 4) this.rotationSpeed = 6;
    if (this.level >= 5) {
      this.projectileCount = 3;
      this.createOrbs();
    }
  }
}

// Nine Ring Staff - Tang Monk/Sha Monk's weapon
export class NineRingStaff extends Weapon {
  private soundWaveRadius: number;
  private stunDuration: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "nine_ring_staff",
    });
    this.soundWaveRadius = scaleManager.scaleValue(150);
    this.stunDuration = 1000;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();

    // Create sound wave circle effect
    const graphics = this.scene.add.graphics();
    graphics.lineStyle(4, 0xffd700, 1);
    graphics.strokeCircle(0, 0, this.soundWaveRadius);
    graphics.setPosition(playerPos.x, playerPos.y);

    this.getEnemiesInRange(enemies, this.soundWaveRadius).forEach((enemy) => {
      enemy.takeDamage(this.damage);
      enemy.applySlow(0.3, this.stunDuration);
    });

    // Sound wave spreading animation
    this.scene.tweens.add({
      targets: graphics,
      scaleX: 1.5,
      scaleY: 1.5,
      alpha: 0,
      duration: 500,
      onComplete: () => graphics.destroy(),
    });
  }

  protected applyUpgrade(): void {
    this.soundWaveRadius += scaleManager.scaleValue(20);
    if (this.level >= 3) this.stunDuration = 1500;
    if (this.level >= 5) this.coolDown = 1200;
  }
}

// Crescent Blade - Sha Monk's crescent shovel
export class CrescentBlade extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "crescent_blade",
    });
    this.projectileCount = 2;
  }

  protected generateProjectileAngle(
    i: number,
    _enemy?: Enemy,
    enemies: Enemy[] = [],
  ): number {
    const spread = Math.PI / 4;
    const center = (this.projectileCount - 1) / 2;
    return this.getAimAngle(enemies) + (i - center) * spread;
  }

  protected applyUpgrade(): void {
    this.projectileSpeed += 30;
    if (this.level >= 3) this.projectileCount = 3;
    if (this.level >= 5) this.projectileCount = 4;
  }
}

// Iron Cudgel - Bull Demon King's weapon
export class IronCudgel extends Weapon {
  private smashRadius: number;
  private knockbackForce: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "iron_cudgel",
    });
    this.smashRadius = scaleManager.scaleValue(120);
    this.knockbackForce = 500;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();

    // Heavy strike on the ground, creating a huge shockwave
    const graphics = this.scene.add.graphics();
    graphics.fillStyle(0x8b4513, 0.6);
    graphics.fillCircle(0, 0, this.smashRadius);
    graphics.setPosition(playerPos.x, playerPos.y);

    this.getEnemiesInRange(enemies, this.smashRadius).forEach((enemy) => {
      enemy.takeDamage(this.damage);

      const angle = Phaser.Math.Angle.Between(
        playerPos.x,
        playerPos.y,
        enemy.sprite.x,
        enemy.sprite.y,
      );
      enemy.knockback(
        Math.cos(angle) * this.knockbackForce,
        Math.sin(angle) * this.knockbackForce,
      );
    });

    this.scene.tweens.add({
      targets: graphics,
      scaleX: 1.8,
      scaleY: 1.8,
      alpha: 0,
      duration: 600,
      onComplete: () => graphics.destroy(),
    });
  }

  protected applyUpgrade(): void {
    this.smashRadius += scaleManager.scaleValue(15);
    this.knockbackForce += 50;
    if (this.level >= 5) this.coolDown = 1700;
  }
}

// Red Armillary Sash - Nezha's weapon
export class RedArmillarySash extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "red_armillary_sash",
    });
    this.projectileCount = 3;
  }

  protected generateProjectileAngle(
    i: number,
    _enemy?: Enemy,
    enemies: Enemy[] = [],
  ): number {
    const center = (this.projectileCount - 1) / 2;
    return this.getAimAngle(enemies) + ((i - center) * Math.PI) / 4;
  }

  protected applyUpgrade(): void {
    this.projectileSpeed += 25;
    if (this.level >= 3) this.projectileCount = 4;
    if (this.level >= 5) this.projectileCount = 5;
  }
}

// Golden Rope Immortal - Immortality Binding Rope (Taishang Laojun)
export class GoldenRopeImmortal extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "golden_rope_immortal",
    });
    this.projectileCount = 3;
  }

  protected applyUpgrade(): void {
    this.projectileSpeed += 30;
    if (this.level >= 3) this.projectileCount = 4;
    if (this.level >= 5) this.projectileCount = 5;
  }
}

// Dragon Staff - Guanyin's weapon
export class DragonStaff extends Weapon {
  private tornadoRadius: number;
  private pullStrength: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "dragon_staff",
    });
    this.tornadoRadius = scaleManager.scaleValue(220);
    this.pullStrength = 150;
  }

  protected fire(enemies: Enemy[]): void {
    const closestEnemy = enemies[0];
    if (!closestEnemy) return;

    const targetX = closestEnemy.sprite.x;
    const targetY = closestEnemy.sprite.y;

    // Create tornado
    const tornado = this.scene.add.graphics();
    tornado.setPosition(targetX, targetY);

    // Draw tornado spiral
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + this.scene.time.now * 0.01;
      const radius = this.tornadoRadius * (1 - i / 10);
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;

      tornado.fillStyle(0x00ffff, 0.4 - i * 0.05);
      tornado.fillCircle(x, y, 25);
    }

    // Tornado effect - continuous damage and pulling
    const tornadoDuration = 3000;
    const damageInterval = 300;
    const damageTicks = tornadoDuration / damageInterval;

    this.scene.time.addEvent({
      delay: damageInterval,
      repeat: damageTicks - 1,
      callback: () => {
        enemies.forEach((enemy) => {
          const distance = Phaser.Math.Distance.Between(
            targetX,
            targetY,
            enemy.sprite.x,
            enemy.sprite.y,
          );

          if (distance < this.tornadoRadius) {
            enemy.takeDamage(this.damage / damageTicks);

            // Pull towards center
            const angle = Phaser.Math.Angle.Between(
              enemy.sprite.x,
              enemy.sprite.y,
              targetX,
              targetY,
            );

            enemy.knockback(
              Math.cos(angle) * this.pullStrength,
              Math.sin(angle) * this.pullStrength,
              damageInterval,
            );
          }
        });
      },
    });

    this.scene.tweens.add({
      targets: tornado,
      rotation: Math.PI * 6,
      alpha: 0,
      duration: tornadoDuration,
      onComplete: () => tornado.destroy(),
    });
  }

  protected applyUpgrade(): void {
    this.tornadoRadius += scaleManager.scaleValue(30);
    if (this.level >= 3) this.pullStrength = 200;
    if (this.level >= 5) this.coolDown = 1800;
  }
}

// Diamond Snare - Supreme Elder's weapon
export class DiamondSnare extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "diamond_snare",
    });
    this.armorBreak = 0.5; // Ignore 50% defense
  }

  protected applyUpgrade(): void {
    this.projectileSpeed += 50;
    if (this.level >= 2) this.armorBreak = 0.6;
    if (this.level >= 3) this.armorBreak = 0.7;
    if (this.level >= 5) this.armorBreak = 1.0; // Level 5 ignores all defense

    this.updateCollectRange();
  }
}

// Nine Tooth Rake - Zhu Bajie's weapon
export class NineToothRake extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "nine_tooth_rake",
    });
    this.projectileCount = 4;
  }

  protected applyUpgrade(): void {
    this.projectileSpeed += 20;
    this.projectileCount = this.level + 4;
    if (this.level >= 5) this.coolDown = 1200;
  }
}

// Samadhi Fire - Red Boy's True Fire of Samadhi, leaves burning fields
export class SamadhiFire extends Weapon {
  private fieldRadius: number;
  private fieldDuration: number;
  private tickInterval = 400;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "samadhi_fire",
    });
    this.fieldRadius = 70;
    this.fieldDuration = 2500;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();
    const targets = enemies.slice(0, this.projectileCount);
    if (targets.length === 0) {
      this.igniteField(playerPos.x, playerPos.y, enemies);
      return;
    }
    targets.forEach((target) =>
      this.igniteField(target.sprite.x, target.sprite.y, enemies),
    );
  }

  private igniteField(x: number, y: number, enemies: Enemy[]): void {
    const radius = scaleManager.scaleValue(this.fieldRadius);

    const field = this.scene.add.graphics();
    field.setPosition(x, y);
    field.setDepth(-1);
    field.fillStyle(0x8b0000, 0.35);
    field.fillCircle(0, 0, radius);
    field.fillStyle(0xff4500, 0.35);
    field.fillCircle(0, 0, radius * 0.75);
    field.fillStyle(0xffd700, 0.3);
    field.fillCircle(0, 0, radius * 0.4);

    const flame = this.scene.add.image(x, y, this.type);
    flame.setDisplaySize(radius, radius);
    flame.setAlpha(0.9);

    const ticks = Math.max(
      1,
      Math.floor(this.fieldDuration / this.tickInterval),
    );
    const damage = this.damage * 0.5;
    this.scene.time.addEvent({
      delay: this.tickInterval,
      repeat: ticks - 1,
      callback: () => {
        enemies.forEach((enemy) => {
          if (enemy.isDead) return;
          const dist = Phaser.Math.Distance.Between(
            x,
            y,
            enemy.sprite.x,
            enemy.sprite.y,
          );
          if (dist <= radius) enemy.takeDamage(damage);
        });
      },
    });

    // Flicker, then fade out
    this.scene.tweens.add({
      targets: flame,
      scale: flame.scale * 1.15,
      yoyo: true,
      repeat: -1,
      duration: 180,
    });
    this.scene.tweens.add({
      targets: [field, flame],
      alpha: 0,
      delay: this.fieldDuration - 400,
      duration: 400,
      onComplete: () => {
        field.destroy();
        flame.destroy();
      },
    });
  }

  protected applyUpgrade(): void {
    this.fieldRadius += 10;
    if (this.level >= 3) this.projectileCount = 2;
    if (this.level >= 4) this.fieldDuration = 3500;
    if (this.level >= 6) this.projectileCount = 3;
  }
}

// Monkey Hairs - Wukong plucks hairs that become homing clones
export class MonkeyHairs extends Weapon {
  private targets = new WeakMap<ProjectileSprite, Enemy>();

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "monkey_hairs",
    });
    this.projectileCount = 2;
  }

  public update(time: number, enemies: Enemy[], delta = 1000 / 60): void {
    super.update(time, enemies, delta);

    // Steer each clone toward its (re-acquired if needed) target
    this.projectiles.forEach((clone) => {
      if (!clone.active) return;
      let target = this.targets.get(clone);
      if (!target || target.isDead) {
        target = enemies.find((e) => !e.isDead && !clone.hitEnemies?.has(e));
        if (!target) return;
        this.targets.set(clone, target);
      }
      const angle = Phaser.Math.Angle.Between(
        clone.x,
        clone.y,
        target.sprite.x,
        target.sprite.y,
      );
      clone.setVelocity(
        Math.cos(angle) * this.projectileSpeed,
        Math.sin(angle) * this.projectileSpeed,
      );
      clone.setFlipX(Math.cos(angle) < 0);
    });
  }

  protected fire(enemies: Enemy[]): void {
    super.fire(enemies);
    const clones = this.projectiles.slice(-this.projectileCount);
    clones.forEach((clone, i) => {
      clone.setRotation(0);
      const target = enemies[i] ?? enemies[0];
      if (target) this.targets.set(clone, target);
    });
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.projectileCount = 3;
    if (this.level >= 3) this.piercing = 2;
    if (this.level >= 4) this.projectileCount = 4;
    if (this.level >= 5) this.projectileSpeed += 60;
    if (this.level >= 6) this.projectileCount = 5;
    if (this.level >= 7) this.piercing = 3;
  }
}
