import type { Player } from "../player";
import type { Enemy } from "../enemy";
import type { GameScene } from "../GameScene";
import type { WeaponType } from "../../types";
import i18n from "../../i18n";
import { MAX_SELECT_SIZE, ENABLE_DEBUG } from "../../constant";
import { Weapon, shuffle } from "./base";
import { GoldenStaff } from "./common";
import {
  FireproofCloak,
  FireLance,
  TwinBlades,
  ThunderDrum,
  IceNeedle,
  GoldenRope,
  SevenStarSword,
  DemonRevealingMirror,
  DragonScaleSword,
  SpiderSilk,
  XiaotianHound,
} from "./rare";
import {
  WindTamer,
  VioletBell,
  Mace,
  BullHorns,
  WindFireWheels,
  NineRingStaff,
  CrescentBlade,
  IronCudgel,
  RedArmillarySash,
  GoldenRopeImmortal,
  DragonStaff,
  DiamondSnare,
  NineToothRake,
  SamadhiFire,
  MonkeyHairs,
} from "./epic";
import {
  RuyiStaff,
  JadePurityBottle,
  PlantainFan,
  ThreePointedBlade,
  GinsengFruit,
  HeavenEarthCircle,
  PurpleGoldGourd,
  SeaCalmingNeedle,
  EightTrigramsFurnace,
  SevenTreasureTree,
  ImmortalSlayingBlade,
  ExquisitePagoda,
  GoldenCymbals,
  LotusLantern,
} from "./legendary";

// Weapon types
export type WeaponClass = new (scene: GameScene, player: Player) => Weapon;
export interface UpgradeOption {
  type: "upgrade" | "new";
  weapon?: Weapon;
  weaponClass?: WeaponClass;
  name: string;
  description: string;
}

export const WEAPON_MAP: Record<WeaponType, WeaponClass> = {
  golden_staff: GoldenStaff,
  fireproof_cloak: FireproofCloak,
  ruyi_staff: RuyiStaff,
  fire_lance: FireLance,
  wind_tamer: WindTamer,
  violet_bell: VioletBell,
  twin_blades: TwinBlades,
  mace: Mace,
  bull_horns: BullHorns,
  thunder_drum: ThunderDrum,
  ice_needle: IceNeedle,
  wind_fire_wheels: WindFireWheels,
  jade_purity_bottle: JadePurityBottle,
  golden_rope: GoldenRope,
  plantain_fan: PlantainFan,
  three_pointed_blade: ThreePointedBlade,
  nine_ring_staff: NineRingStaff,
  crescent_blade: CrescentBlade,
  iron_cudgel: IronCudgel,
  seven_star_sword: SevenStarSword,
  ginseng_fruit: GinsengFruit,
  heaven_earth_circle: HeavenEarthCircle,
  red_armillary_sash: RedArmillarySash,
  purple_gold_gourd: PurpleGoldGourd,
  golden_rope_immortal: GoldenRopeImmortal,
  demon_revealing_mirror: DemonRevealingMirror,
  sea_calming_needle: SeaCalmingNeedle,
  eight_trigrams_furnace: EightTrigramsFurnace,
  dragon_staff: DragonStaff,
  seven_treasure_tree: SevenTreasureTree,
  immortal_slaying_blade: ImmortalSlayingBlade,
  diamond_snare: DiamondSnare,
  exquisite_pagoda: ExquisitePagoda,
  nine_tooth_rake: NineToothRake,
  dragon_scale_sword: DragonScaleSword,
  samadhi_fire: SamadhiFire,
  golden_cymbals: GoldenCymbals,
  spider_silk: SpiderSilk,
  lotus_lantern: LotusLantern,
  monkey_hairs: MonkeyHairs,
  xiaotian_hound: XiaotianHound,
};

// Weapon Manager
export class WeaponManager {
  private scene: GameScene;
  private player: Player;
  private weapons: Weapon[];
  private distanceEntries: { enemy: Enemy; distSq: number }[] = [];

  constructor(scene: GameScene, player: Player) {
    this.scene = scene;
    this.player = player;
    this.weapons = [];
  }

  public update(time: number, enemies: Enemy[], delta = 1000 / 60): void {
    const { x, y } = this.player.sprite;
    let count = 0;
    for (const enemy of enemies) {
      if (enemy.isDead) continue;
      const dx = enemy.sprite.x - x;
      const dy = enemy.sprite.y - y;
      const distSq = dx * dx + dy * dy;
      const entry = this.distanceEntries[count];
      if (entry) {
        entry.enemy = enemy;
        entry.distSq = distSq;
      } else {
        this.distanceEntries.push({ enemy, distSq });
      }
      count++;
    }
    this.distanceEntries.length = count;
    this.distanceEntries.sort((a, b) => a.distSq - b.distSq);
    const sortedEnemies: Enemy[] = [];
    for (let i = 0; i < count; i++) {
      sortedEnemies.push(this.distanceEntries[i].enemy);
    }

    this.weapons.forEach((weapon) => {
      weapon.update(time, sortedEnemies, delta);
    });
  }

  public addWeapon(WeaponClass: WeaponClass): Weapon {
    const weapon = new WeaponClass(this.scene, this.player);
    this.weapons.push(weapon);
    if (ENABLE_DEBUG) {
      console.log("addWeapon", weapon);
    }

    return weapon;
  }

  public hasWeapon(WeaponClass: WeaponClass): boolean {
    return this.weapons.some((weapon) => weapon instanceof WeaponClass);
  }

  public getWeapon(WeaponClass: WeaponClass): Weapon | undefined {
    return this.weapons.find((weapon) => weapon instanceof WeaponClass);
  }

  public getWeaponById(id: WeaponType): WeaponClass {
    return WEAPON_MAP[id] || GoldenStaff;
  }

  /**
   * Get all weapons managed by this manager
   * @returns Array of all weapons
   */
  public getWeapons(): Weapon[] {
    return this.weapons;
  }

  public getUpgradeOptions(): UpgradeOption[] {
    const options: UpgradeOption[] = [];

    // Upgrade options for existing weapons
    this.weapons.forEach((weapon) => {
      if (weapon.level < weapon.maxLevel) {
        const name = i18n.t(`weapons.${weapon.type}.name`);
        options.push({
          type: "upgrade",
          weapon: weapon,
          name: i18n.t("weapons.upgradeToLevel", {
            name,
            level: weapon.level + 1,
          }),
          description: i18n.t("weapons.upgrade", { name }),
        });
      }
    });

    // New weapon options
    Object.entries(WEAPON_MAP).forEach(([type, weaponClass]) => {
      if (!this.hasWeapon(weaponClass)) {
        options.push({
          type: "new",
          weaponClass: weaponClass,
          name: i18n.t(`weapons.${type}.name`),
          description: i18n.t(`weapons.${type}.description`),
        });
      }
    });

    // Randomly select 3 options (unbiased, unlike sort with a random key)
    return shuffle(options).slice(0, MAX_SELECT_SIZE);
  }

  public clear(): void {
    this.weapons.forEach((weapon) => {
      weapon.destroy();
    });
    this.weapons = [];
  }
}
