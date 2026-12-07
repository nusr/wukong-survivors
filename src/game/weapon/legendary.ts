import Phaser from "phaser";
import type { Player } from "../player";
import type { Enemy } from "../enemy";
import type { GameScene } from "../GameScene";
import { scaleManager } from "../ScaleManager";
import { Weapon, drawLightning } from "./base";

/**
 * Ruyi Staff weapon class
 * Ultimate form of Golden Staff with enhanced power
 * Creates high damage projectiles with piercing capability
 */
export class RuyiStaff extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "ruyi_staff",
    });
    this.piercing = 3; // Can pierce through 3 enemies initially
  }

  /**
   * Apply upgrades when weapon levels up
   * Enhances damage, reduces cool down, increases projectile count, and improves piercing
   */
  protected applyUpgrade(): void {
    // Reduce cool down with a minimum of 500ms
    this.coolDown = Math.max(500, this.coolDown - 50);

    // Add second projectile at level 3
    if (this.level >= 3) this.projectileCount = 2;

    // Further increase piercing capability at max level
    if (this.level >= 5) this.piercing = 5;
  }
}

// Jade Purity Bottle - Suction and damage
export class JadePurityBottle extends Weapon {
  private pullRadius: number;
  private pullStrength: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "jade_purity_bottle",
    });
    this.pullRadius = 200;
    this.pullStrength = 150;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();

    // Create bottle effect
    const bottle = this.scene.add.circle(
      playerPos.x,
      playerPos.y,
      30,
      0x7fffd4,
      0.6,
    );

    enemies.forEach((enemy) => {
      const distance = Phaser.Math.Distance.Between(
        playerPos.x,
        playerPos.y,
        enemy.sprite.x,
        enemy.sprite.y,
      );

      if (distance < this.pullRadius) {
        // Pull enemies towards player
        const angle = Phaser.Math.Angle.Between(
          enemy.sprite.x,
          enemy.sprite.y,
          playerPos.x,
          playerPos.y,
        );

        enemy.knockback(
          Math.cos(angle) * this.pullStrength,
          Math.sin(angle) * this.pullStrength,
          400,
        );

        if (distance < 80) {
          enemy.takeDamage(this.damage);
        }
      }
    });

    this.scene.tweens.add({
      targets: bottle,
      radius: 50,
      alpha: 0,
      duration: 1500,
      onComplete: () => bottle.destroy(),
    });
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.pullRadius = 250;
    if (this.level >= 3) this.pullStrength = 200;
    if (this.level >= 4) this.coolDown = 1800;
    if (this.level >= 5) this.addBaseDamage(5);
  }
}

// Plantain Fan - Wind blast
export class PlantainFan extends Weapon {
  private fanAngle: number;
  private fanRange: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "plantain_fan",
    });
    this.fanAngle = Math.PI / 3;
    this.fanRange = 250;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();

    const nearest = enemies[0];
    if (!nearest) {
      return;
    }

    const targetAngle = Phaser.Math.Angle.Between(
      playerPos.x,
      playerPos.y,
      nearest.sprite.x,
      nearest.sprite.y,
    );

    // Create fan wind effect
    const graphics = this.scene.add.graphics();
    graphics.fillStyle(0x87ceeb, 0.4);
    graphics.slice(
      playerPos.x,
      playerPos.y,
      this.fanRange,
      targetAngle - this.fanAngle / 2,
      targetAngle + this.fanAngle / 2,
      false,
    );
    graphics.fillPath();

    enemies.forEach((enemy) => {
      const distance = Phaser.Math.Distance.Between(
        playerPos.x,
        playerPos.y,
        enemy.sprite.x,
        enemy.sprite.y,
      );
      const angle = Phaser.Math.Angle.Between(
        playerPos.x,
        playerPos.y,
        enemy.sprite.x,
        enemy.sprite.y,
      );

      const angleDiff = Math.abs(Phaser.Math.Angle.Wrap(angle - targetAngle));

      if (distance < this.fanRange && angleDiff < this.fanAngle / 2) {
        enemy.takeDamage(this.damage);

        enemy.knockback(Math.cos(angle) * 400, Math.sin(angle) * 400, 350);
      }
    });

    this.scene.tweens.add({
      targets: graphics,
      alpha: 0,
      duration: 800,
      onComplete: () => graphics.destroy(),
    });
  }

  protected applyUpgrade(): void {
    if (this.level >= 2) this.fanAngle = Math.PI / 2.5;
    if (this.level >= 3) this.fanRange = 300;
    if (this.level >= 4) this.coolDown = 2500;
    if (this.level >= 5) this.fanAngle = Math.PI / 2;
  }
}

// Three Pointed Blade - Erlang Shen weapon
export class ThreePointedBlade extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "three_pointed_blade",
    });
    this.projectileCount = 3;
  }

  protected generateProjectileAngle(
    i: number,
    _enemy?: Enemy,
    enemies: Enemy[] = [],
  ): number {
    return this.getAimAngle(enemies) + ((i - 1) * Math.PI) / 6;
  }

  protected applyUpgrade(): void {
    this.coolDown = Math.max(600, this.coolDown - 100);
    if (this.level >= 4) this.projectileCount = 5;
  }
}

// Ginseng Fruit - Special recovery type
export class GinsengFruit extends Weapon {
  private healAmount: number;
  private maxHealthBonus: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "ginseng_fruit",
    });
    this.healAmount = 20;
    this.maxHealthBonus = 0;
  }

  protected fire(enemies: Enemy[]): void {
    // Heal player
    const currentHealth = this.player.health;
    const maxHealth = this.player.maxHealth;
    const newHealth = Math.min(currentHealth + this.healAmount, maxHealth);
    this.player.health = newHealth;

    // Create healing effect
    const playerPos = this.scene.getPlayerPosition();
    const graphics = this.scene.add.graphics();
    graphics.fillStyle(0x90ee90, 0.8);
    graphics.fillCircle(0, 0, scaleManager.scaleValue(40));
    graphics.setPosition(playerPos.x, playerPos.y);

    this.scene.tweens.add({
      targets: graphics,
      scaleX: 2,
      scaleY: 2,
      alpha: 0,
      duration: 1000,
      onComplete: () => graphics.destroy(),
    });

    this.getEnemiesInRange(enemies, scaleManager.scaleValue(100)).forEach(
      (enemy) => {
        enemy.takeDamage(this.damage);
      },
    );
  }

  protected applyUpgrade(): void {
    this.healAmount += 10;
    if (this.level >= 2) this.maxHealthBonus = 20;
    if (this.level >= 3) this.coolDown = 4000;
    if (this.level >= 4) this.maxHealthBonus = 40;
    if (this.level >= 5) this.healAmount = 100;

    // Increase maximum health
    if (this.maxHealthBonus > 0) {
      this.player.maxHealth = this.player.maxHealth + this.maxHealthBonus;
      this.maxHealthBonus = 0; // Only add once when upgrading
    }
  }
}

// Heaven Earth Circle - Nezha's weapon
export class HeavenEarthCircle extends Weapon {
  private circleSpeed: number;
  private returnDelay: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "heaven_earth_circle",
    });
    this.circleSpeed = 450;
    this.returnDelay = 1000;
  }

  protected fire(enemies: Enemy[]): void {
    const targetAngle = this.getAimAngle(enemies);

    const circle = this.createProjectile();
    this.orientProjectile(circle, targetAngle);

    // Fly straight
    circle.setVelocity(
      Math.cos(targetAngle) * this.circleSpeed,
      Math.sin(targetAngle) * this.circleSpeed,
    );

    // Return logic
    let returning = false;
    this.scene.time.delayedCall(this.returnDelay, () => {
      if (circle.active) {
        const checkReturn = () => {
          if (!circle.active) return;

          const currentPlayerPos = this.scene.getPlayerPosition();
          const dx = currentPlayerPos.x - circle.x;
          const dy = currentPlayerPos.y - circle.y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < 30) {
            circle.destroy();
            return;
          }

          if (!returning) {
            returning = true;
            circle.hitEnemies?.clear();
            circle.piercing = Math.max(circle.piercing, this.piercing);
          }

          const returnAngle = Math.atan2(dy, dx);
          circle.setVelocity(
            Math.cos(returnAngle) * this.circleSpeed * 1.2,
            Math.sin(returnAngle) * this.circleSpeed * 1.2,
          );

          this.scene.time.delayedCall(50, checkReturn);
        };
        checkReturn();
      }
    });

    this.scene.time.delayedCall(3000, () => {
      if (circle.active) circle.destroy();
    });
  }

  protected applyUpgrade(): void {
    this.circleSpeed += 50;
    if (this.level >= 5) this.returnDelay = 1500;
  }
}

// Purple Gold Gourd - Golden/Silver Horn's weapon
export class PurpleGoldGourd extends Weapon {
  private absorbRadius: number;
  private absorbDuration: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "purple_gold_gourd",
    });
    this.absorbRadius = scaleManager.scaleValue(180);
    this.absorbDuration = 2000;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();

    // Create absorption effect
    const graphics = this.scene.add.graphics();
    graphics.lineStyle(4, 0x9932cc, 1);
    graphics.strokeCircle(0, 0, this.absorbRadius);
    graphics.setPosition(playerPos.x, playerPos.y);

    this.getEnemiesInRange(enemies, this.absorbRadius).forEach((enemy) => {
      enemy.takeDamage(this.damage);

      const angle = Phaser.Math.Angle.Between(
        enemy.sprite.x,
        enemy.sprite.y,
        playerPos.x,
        playerPos.y,
      );
      enemy.knockback(Math.cos(angle) * 200, Math.sin(angle) * 200, 400);
    });

    this.scene.tweens.add({
      targets: graphics,
      scaleX: 0.5,
      scaleY: 0.5,
      alpha: 0,
      duration: this.absorbDuration,
      onComplete: () => graphics.destroy(),
    });
  }

  protected applyUpgrade(): void {
    this.absorbRadius += scaleManager.scaleValue(20);
    if (this.level >= 3) this.absorbDuration = 1500;
    if (this.level >= 5) this.coolDown = 2800;

    // Increase collect range bonus with each level
    this.updateCollectRange();
  }
}

// Sea Calming Needle - Ocean Pacifying Needle (Golden Cudgel's ultimate form)
export class SeaCalmingNeedle extends Weapon {
  private sweepRange: number;
  private sweepAngle: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "sea_calming_needle",
    });
    this.sweepRange = scaleManager.scaleValue(300);
    this.sweepAngle = Math.PI; // 180 degrees
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();
    const targetAngle = this.getAimAngle(enemies);

    // Create huge sweeping effect matching the damaged area
    const graphics = this.scene.add.graphics();
    graphics.fillStyle(0xffd700, 0.45);

    const startAngle = targetAngle - this.sweepAngle / 2;
    const endAngle = targetAngle + this.sweepAngle / 2;

    graphics.slice(0, 0, this.sweepRange, startAngle, endAngle, false);
    graphics.fillPath();
    graphics.lineStyle(4, 0xfff8dc, 0.9);
    graphics.beginPath();
    graphics.arc(0, 0, this.sweepRange, startAngle, endAngle, false);
    graphics.strokePath();
    graphics.setPosition(playerPos.x, playerPos.y);

    enemies.forEach((enemy) => {
      const distance = Phaser.Math.Distance.Between(
        playerPos.x,
        playerPos.y,
        enemy.sprite.x,
        enemy.sprite.y,
      );
      const angle = Phaser.Math.Angle.Between(
        playerPos.x,
        playerPos.y,
        enemy.sprite.x,
        enemy.sprite.y,
      );

      const angleDiff = Math.abs(Phaser.Math.Angle.Wrap(angle - targetAngle));

      if (distance < this.sweepRange && angleDiff < this.sweepAngle / 2) {
        enemy.takeDamage(this.damage);

        enemy.knockback(Math.cos(angle) * 600, Math.sin(angle) * 600, 300);
      }
    });

    this.scene.tweens.add({
      targets: graphics,
      alpha: 0,
      scaleX: 1.2,
      scaleY: 1.2,
      duration: 600,
      onComplete: () => graphics.destroy(),
    });
  }

  protected applyUpgrade(): void {
    this.sweepRange += scaleManager.scaleValue(30);
    if (this.level >= 3) this.sweepAngle = Math.PI * 1.2;
    if (this.level >= 5) this.coolDown = 1500;
  }
}

// Eight Trigrams Furnace - Supreme Elder's weapon
export class EightTrigramsFurnace extends Weapon {
  private furnaceRadius: number;
  private burnDuration: number;
  private burnDamagePerTick: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "eight_trigrams_furnace",
    });
    this.furnaceRadius = scaleManager.scaleValue(250);
    this.burnDuration = 5000; // 5 seconds burning duration
    this.burnDamagePerTick = 5;
  }

  protected fire(enemies: Enemy[]): void {
    const playerPos = this.scene.getPlayerPosition();

    // Create Eight Trigrams Furnace effect - eight fire pillars
    const furnaceGraphics = this.scene.add.graphics();
    furnaceGraphics.setPosition(playerPos.x, playerPos.y);

    // Draw flames in eight directions
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const x = Math.cos(angle) * this.furnaceRadius;
      const y = Math.sin(angle) * this.furnaceRadius;

      furnaceGraphics.fillStyle(0xff6600, 0.7);
      furnaceGraphics.fillCircle(x, y, 30);
    }

    // Center flame
    furnaceGraphics.fillStyle(0xff0000, 0.5);
    furnaceGraphics.fillCircle(0, 0, this.furnaceRadius);

    this.getEnemiesInRange(enemies, this.furnaceRadius).forEach((enemy) => {
      enemy.takeDamage(this.damage);

      // Apply continuous burning effect
      const maxBurnTicks = Math.floor(this.burnDuration / 500);

      this.scene.time.addEvent({
        delay: 500,
        repeat: maxBurnTicks - 1,
        callback: () => {
          enemy.takeDamage(this.burnDamagePerTick);
        },
      });
    });

    this.scene.tweens.add({
      targets: furnaceGraphics,
      alpha: 0,
      scaleX: 1.3,
      scaleY: 1.3,
      duration: 1500,
      onComplete: () => furnaceGraphics.destroy(),
    });
  }

  protected applyUpgrade(): void {
    this.burnDamagePerTick += 2;
    if (this.level >= 3) this.furnaceRadius = scaleManager.scaleValue(300);
    if (this.level >= 5) this.burnDuration = 7000;
  }
}

// Seven Treasure Tree - Zhunti's magical tree
export class SevenTreasureTree extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "seven_treasure_tree",
    });
    this.projectileCount = 7;
  }

  protected applyUpgrade(): void {
    this.projectileSpeed += 40;
    if (this.level >= 3) this.projectileCount = 8;
    if (this.level >= 5) this.coolDown = 2500;
  }
}

// Immortal Slaying Blade - Lu Ya's weapon
export class ImmortalSlayingBlade extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "immortal_slaying_blade",
    });
  }

  protected fire(enemies: Enemy[]): void {
    let target: Enemy = enemies[0];
    for (const item of enemies) {
      if (item.health > target.health) {
        target = item;
      }
    }

    if (!target) return;

    super.fire([target]);
  }

  protected applyUpgrade(): void {
    this.projectileSpeed += 50;
    if (this.level >= 5) this.coolDown = 3000;
  }
}

// Exquisite Pagoda - Li Jing's Pagoda
export class ExquisitePagoda extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "exquisite_pagoda",
    });
  }

  protected applyUpgrade(): void {
    if (this.level >= 3) this.projectileSpeed = 250;
    if (this.level >= 5) this.projectileCount = 2;
  }
}

// Golden Cymbals - Yellow Brow King's cymbals trap and stun enemies
export class GoldenCymbals extends Weapon {
  private trapRadius: number;
  private stunDuration: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "golden_cymbals",
    });
    this.trapRadius = 90;
    this.stunDuration = 1200;
  }

  protected fire(enemies: Enemy[]): void {
    const targets = enemies.slice(0, this.projectileCount);
    targets.forEach((target) =>
      this.clash(target.sprite.x, target.sprite.y, enemies),
    );
  }

  private clash(x: number, y: number, enemies: Enemy[]): void {
    const radius = scaleManager.scaleValue(this.trapRadius);
    const size = scaleManager.scaleValue(40);
    const halves = [-1, 1].map((side) => {
      const cymbal = this.scene.add.image(
        x + side * radius * 1.5,
        y,
        this.type,
      );
      cymbal.setDisplaySize(size, size);
      return cymbal;
    });

    this.scene.tweens.add({
      targets: halves,
      x,
      duration: 220,
      ease: "Quad.easeIn",
      onComplete: () => {
        halves.forEach((h) => h.destroy());

        const ring = this.scene.add.graphics();
        ring.setPosition(x, y);
        ring.fillStyle(0xffd700, 0.25);
        ring.fillCircle(0, 0, radius);
        ring.lineStyle(4, 0xffec8b, 1);
        ring.strokeCircle(0, 0, radius);
        this.scene.tweens.add({
          targets: ring,
          alpha: 0,
          scaleX: 1.3,
          scaleY: 1.3,
          duration: 450,
          onComplete: () => ring.destroy(),
        });

        enemies.forEach((enemy) => {
          if (enemy.isDead) return;
          const dist = Phaser.Math.Distance.Between(
            x,
            y,
            enemy.sprite.x,
            enemy.sprite.y,
          );
          if (dist <= radius) {
            enemy.takeDamage(this.damage);
            enemy.applySlow(0, this.stunDuration);
          }
        });
      },
    });
  }

  protected applyUpgrade(): void {
    this.trapRadius += 12;
    if (this.level >= 3) this.stunDuration = 1600;
    if (this.level >= 4) this.projectileCount = 2;
    if (this.level >= 6) this.coolDown = Math.max(2200, this.coolDown - 600);
    if (this.level >= 8) this.projectileCount = 3;
  }
}

// Lotus Lantern - holy light that chains between enemies
export class LotusLantern extends Weapon {
  private chainCount: number;
  private chainRange: number;

  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "lotus_lantern",
    });
    this.chainCount = 4;
    this.chainRange = 160;
  }

  protected fire(enemies: Enemy[]): void {
    const first = enemies[0];
    if (!first) return;

    const range = scaleManager.scaleValue(this.chainRange);
    const hit = new Set<Enemy>();
    let from = this.scene.getPlayerPosition();
    let target: Enemy | undefined = first;
    let damage = this.damage;

    for (let i = 0; i < this.chainCount && target; i++) {
      drawLightning(
        this.scene,
        from.x,
        from.y,
        target.sprite.x,
        target.sprite.y,
        { color: 0xffc0cb, width: 3 },
      );
      hit.add(target);
      from = { x: target.sprite.x, y: target.sprite.y };
      target.takeDamage(damage);
      damage *= 0.85;

      target = this.findNextTarget(from, enemies, hit, range);
    }
  }

  private findNextTarget(
    from: { x: number; y: number },
    enemies: Enemy[],
    exclude: Set<Enemy>,
    range: number,
  ): Enemy | undefined {
    let best: Enemy | undefined;
    let bestDist = range;
    for (const enemy of enemies) {
      if (enemy.isDead || exclude.has(enemy)) continue;
      const dist = Phaser.Math.Distance.Between(
        from.x,
        from.y,
        enemy.sprite.x,
        enemy.sprite.y,
      );
      if (dist <= bestDist) {
        best = enemy;
        bestDist = dist;
      }
    }
    return best;
  }

  protected applyUpgrade(): void {
    this.chainCount++;
    this.chainRange += 15;
    if (this.level >= 5) this.coolDown = Math.max(900, this.coolDown - 400);
  }
}
