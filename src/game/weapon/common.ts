import type { Player } from "../player";
import type { GameScene } from "../GameScene";
import { Weapon } from "./base";

/**
 * Golden Staff weapon class
 * Fires auto-targeting magic missiles at the closest enemy
 */
export class GoldenStaff extends Weapon {
  constructor(scene: GameScene, player: Player) {
    super(scene, player, {
      type: "golden_staff",
    });
  }

  /**
   * Apply upgrades when weapon levels up
   */
  protected applyUpgrade(): void {
    // Decrease cool down with each level (capped at 300ms)
    this.coolDown = Math.max(300, this.coolDown - 100);

    // Increase piercing at specific levels
    if (this.level >= 3) {
      this.piercing = 2; // Can pierce through 2 enemies at level 3
    }
    if (this.level >= 5) {
      this.piercing = 3; // Can pierce through 3 enemies at max level
    }
  }
}
