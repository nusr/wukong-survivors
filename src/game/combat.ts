import type { Enemy } from "./enemy";
import type { SpatialGrid } from "./SpatialGrid";
import type { Weapon } from "./weapon";

// Minimum time between two hits of the same orb on the same enemy
export const ORB_HIT_INTERVAL = 400;

/**
 * Apply projectile and orb hits for every weapon. Enemies are looked up via
 * the spatial grid so each hitbox only checks enemies in nearby cells.
 */
export function resolveWeaponHits(
  weapons: ReadonlyArray<Pick<Weapon, "projectiles" | "orbs">>,
  grid: SpatialGrid<Enemy>,
  now: number,
): void {
  for (const weapon of weapons) {
    // Copy: destroying a projectile removes it from the live group list
    for (const projectile of weapon.projectiles.slice()) {
      if (!projectile.active) continue;

      // Each projectile hits a given enemy at most once
      grid.forEachInRange(
        projectile.x,
        projectile.y,
        projectile.distance,
        (enemy) => {
          if (enemy.isDead || projectile.hitEnemies?.has(enemy)) return;

          projectile.hitEnemies ??= new Set();
          projectile.hitEnemies.add(enemy);
          projectile.onHit?.(enemy);
          enemy.takeDamage(projectile.damage);

          projectile.piercing--;
          if (projectile.piercing <= 0) {
            projectile.destroy();
            return true;
          }
        },
      );
    }

    // Orbiting weapons: damage ticks per enemy instead of every frame
    for (const { sprite: orb } of weapon.orbs) {
      grid.forEachInRange(orb.x, orb.y, orb.distance, (enemy) => {
        if (enemy.isDead) return;

        orb.hitTimes ??= new WeakMap();
        const lastHit = orb.hitTimes.get(enemy);
        if (lastHit !== undefined && now - lastHit < ORB_HIT_INTERVAL) return;

        orb.hitTimes.set(enemy, now);
        orb.onHit?.(enemy);
        enemy.takeDamage(orb.damage);
      });
    }
  }
}
