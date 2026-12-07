import Phaser from "phaser";
import { Player, type WASDKeys } from "./player";
import { EnemySpawner, type Enemy } from "./enemy";
import { WeaponManager, type UpgradeOption } from "./weapon";
import { ExperienceManager } from "./experience";
import { AudioManager, SoundEffect } from "./AudioManager";
import { VirtualJoystick } from "./VirtualJoystick";
import { useSaveStore, useAppStore, useSettingStore } from "../store";
import {
  ENEMIES_DATA,
  WEAPONS,
  EVENT_MAP,
  PERMANENT_UPGRADES,
  GEM_MAP,
  WORLD_SIZE,
  CHARACTER_SIZE,
  ENEMY_SIZE,
  DEFAULT_SPRITE_SIZE,
  getChapterClearReward,
} from "../constant";
import {
  getCharacterImagePath,
  getEnemyImagePath,
  getWeaponImagePath,
  getMapImagePath,
} from "../util";
import i18n from "../i18n";
import { scaleManager } from "./ScaleManager";
import { RewardSelectionUI } from "./RewardSelectionUI";
import type { RewardOption, ElixirData, WeaponData } from "../types";
import eventBus from "./eventBus";
import { SpatialGrid } from "./SpatialGrid";
import { resolveWeaponHits } from "./combat";
import { Hud } from "./ui/Hud";
import {
  showChoiceMenu,
  showConfirmDialog,
  type ConfirmDialogOptions,
} from "./ui/dialogs";

const REQUIRED_KILLS_FOR_REWARD = 20;
const MAX_KILLS_FOR_REWARD = 30;
// Weapon SVGs are rasterized at a higher resolution so scaled-up
// projectiles and effects stay crisp
const WEAPON_TEXTURE_SIZE = 64;
const MAX_MAP_TEXTURE_SIZE = 4096;
// Distance at which a touching enemy damages the player
const PLAYER_CONTACT_RADIUS = 30;
const PLAYER_INVINCIBILITY_MS = 500;
const ENEMY_GRID_CELL_SIZE = 64;

// Game scene
export class GameScene extends Phaser.Scene {
  private player!: Player;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd?: WASDKeys;
  private enemySpawner?: EnemySpawner;
  private weaponManager?: WeaponManager;
  private experienceManager?: ExperienceManager;
  private rewardUI?: RewardSelectionUI;
  private audioManager?: AudioManager;
  private hud?: Hud;
  private killsSinceLastReward: number = 0;
  // First reward after 20 kills, then every 30 kills
  private killsRequiredForReward: number = REQUIRED_KILLS_FOR_REWARD;
  private isPaused: boolean = false;
  private isGameOver: boolean = false;
  private playerDamageCoolDown: number = 0;
  private killCount = 0;
  private gameTime = 0;
  private virtualJoystick?: VirtualJoystick;
  // Menus requested while another overlay was open, shown once it closes
  private pendingLevelUps = 0;
  private pendingRewards = 0;
  private statsSaved = false;
  private enemyGrid = new SpatialGrid<Enemy>(
    scaleManager.scaleValue(ENEMY_GRID_CELL_SIZE),
    (enemy) => enemy.sprite,
  );

  constructor() {
    super({ key: "GameScene" });
  }

  public getPlayTime() {
    return Math.floor(useSettingStore.getState().gameTime - this.gameTime);
  }

  /** Configured chapter duration in seconds */
  public getRunDuration(): number {
    return useSettingStore.getState().gameTime;
  }

  /** Fraction of the chapter survived so far (0-1) */
  public getRunProgress(): number {
    const duration = this.getRunDuration();
    if (duration <= 0) return 1;
    return Phaser.Math.Clamp(this.getPlayTime() / duration, 0, 1);
  }

  public playPlayerFireSound = () => {
    this.audioManager?.playSfx(SoundEffect.PLAYER_FIRE);
  };

  public getEnemies(): Enemy[] {
    return this.enemySpawner?.getEnemies() ?? [];
  }

  public getPlayerPosition() {
    return {
      x: this.player.sprite.x,
      y: this.player.sprite.y,
    };
  }

  preload(): void {
    // Load audio assets
    AudioManager.preloadAudio(this);

    const commonSize = scaleManager.scaleValue(DEFAULT_SPRITE_SIZE);

    // Load experience gem textures - Buddhist beads and spirit essence
    Object.values(GEM_MAP).forEach((gem) => {
      this.load.svg(gem, `assets/${gem}.svg`, {
        width: commonSize,
        height: commonSize,
      });
    });

    const selectedCharacter = useAppStore.getState().getSelectCharacter();

    const characterSize = scaleManager.scaleValue(
      CHARACTER_SIZE[selectedCharacter.rank],
    );

    this.load.svg(
      selectedCharacter.id,
      getCharacterImagePath(selectedCharacter.id),
      {
        width: characterSize,
        height: characterSize,
      },
    );

    const selectMap = useAppStore.getState().getSelectMap();

    Object.values(ENEMIES_DATA).forEach((enemy) => {
      if (enemy.chapter === selectMap.id) {
        const size = scaleManager.scaleValue(ENEMY_SIZE[enemy.rank]);
        this.load.svg(enemy.id, getEnemyImagePath(enemy.id), {
          width: size,
          height: size,
        });
      }
    });

    const weaponSize = scaleManager.scaleValue(WEAPON_TEXTURE_SIZE);
    Object.values(WEAPONS).forEach((weapon) => {
      this.load.svg(weapon.id, getWeaponImagePath(weapon.id), {
        width: weaponSize,
        height: weaponSize,
      });
    });

    const worldSize = scaleManager.scaleValue(WORLD_SIZE);
    const mapTextureSize = Math.min(worldSize, MAX_MAP_TEXTURE_SIZE);

    this.load.svg(selectMap.id, getMapImagePath(selectMap.id), {
      width: mapTextureSize,
      height: mapTextureSize,
    });
  }

  /** Reset per-run state; `create` runs again on every scene restart */
  private resetRunState(): void {
    this.killCount = 0;
    this.killsSinceLastReward = 0;
    this.killsRequiredForReward = REQUIRED_KILLS_FOR_REWARD;
    this.isPaused = false;
    this.isGameOver = false;
    this.playerDamageCoolDown = 0;
    this.pendingLevelUps = 0;
    this.pendingRewards = 0;
    this.statsSaved = false;
    this.gameTime = useSettingStore.getState().gameTime;
  }

  public create(): void {
    this.resetRunState();

    // Initialize audio manager
    this.audioManager = new AudioManager(this);

    // Listeners on shared emitters must be removed when the scene stops,
    // otherwise they pile up across restarts and game sessions
    eventBus.on(EVENT_MAP.SHOW_END_GAME_MODAL, this.requestEndGame);
    this.scale.on("resize", this.handleResize, this);
    this.events?.once(Phaser.Scenes.Events.SHUTDOWN, this.cleanup, this);
    this.events?.once(Phaser.Scenes.Events.DESTROY, this.cleanup, this);

    const worldSize = scaleManager.scaleValue(WORLD_SIZE);

    const worldX = Math.floor(worldSize / 2);

    // Set world bounds
    this.physics.world.setBounds(-worldX, -worldX, worldSize, worldSize);

    // Load and display chapter map background
    const selectedMap = useAppStore.getState().getSelectMap();

    // Add the map image as background
    const mapImage = this.add.image(0, 0, selectedMap.id);
    mapImage.setOrigin(0.5, 0.5);
    mapImage.setDisplaySize(worldSize, worldSize);
    mapImage.setDepth(-2);

    // Get selected character
    const character = useAppStore.getState().getSelectCharacter();

    // Create player and apply character attributes and permanent upgrades
    this.player = new Player(this, 0, 0, character.id);

    // Apply character base attributes
    this.player.maxHealth = character.stats.baseHealth;
    this.player.health = character.stats.baseHealth;
    this.player.speed = character.stats.baseSpeed;
    this.player.luck = character.stats.baseLuck;
    this.player.armor = character.stats.baseArmor;
    this.player.attack = character.stats.baseDamage;

    // Apply permanent upgrades
    const state = useSaveStore.getState();
    PERMANENT_UPGRADES.forEach((upgrade) => {
      const level = state[upgrade.id] || 0;
      if (level > 0) {
        const effect = upgrade.effect(level);
        this.player.upgrade(upgrade.id, effect, effect);
      }
    });

    // Input controls
    const cursors = this.input.keyboard?.createCursorKeys();
    if (cursors) {
      this.cursors = cursors;
    }
    this.wasd = {
      w: this.input.keyboard?.addKey("W"),
      a: this.input.keyboard?.addKey("A"),
      s: this.input.keyboard?.addKey("S"),
      d: this.input.keyboard?.addKey("D"),
    };

    // Initialize virtual joystick for touch devices
    if (this.sys.game.device.input.touch) {
      const padding = scaleManager.UIScaleValue(20);
      const joystickRadius = scaleManager.UIScaleValue(60);
      this.virtualJoystick = new VirtualJoystick(
        this,
        padding + joystickRadius,
        this.cameras.main.height - padding - joystickRadius,
      );
      this.virtualJoystick.show();
    }

    // Create enemy spawner with available enemies from selected map
    this.enemySpawner = new EnemySpawner(
      this,
      selectedMap.availableEnemies,
      selectedMap.difficulty,
    );

    // Create weapon manager and add the character's starting weapon
    this.weaponManager = new WeaponManager(this, this.player);
    const startingWeaponId = character.startingWeapon;
    this.weaponManager.addWeapon(
      this.weaponManager.getWeaponById(startingWeaponId),
    );
    useAppStore.getState().addWeapon(startingWeaponId);

    // Create experience manager
    this.experienceManager = new ExperienceManager(this, this.player);

    // Create reward UI
    this.rewardUI = new RewardSelectionUI(this);

    // Create UI
    this.createUI();
  }

  private cleanup(): void {
    eventBus.off(EVENT_MAP.SHOW_END_GAME_MODAL, this.requestEndGame);
    this.scale?.off?.("resize", this.handleResize, this);
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    const width = gameSize.width;
    const height = gameSize.height;

    // Update scale manager
    scaleManager.updateScale();

    // Update camera bounds
    const worldSize = scaleManager.scaleValue(WORLD_SIZE);
    const worldX = Math.floor(worldSize / 2);
    this.cameras.main.setBounds(-worldX, -worldX, worldSize, worldSize);
    this.cameras.main.setZoom(scaleManager.getCameraZoom());

    // Update UI positions and sizes
    this.updateUILayout(width);

    // Update virtual joystick position and size
    if (this.virtualJoystick && this.sys.game.device.input.touch) {
      this.virtualJoystick.updateSize();
      const padding = scaleManager.UIScaleValue(20);
      const joystickRadius = scaleManager.UIScaleValue(60);
      this.virtualJoystick.setPosition(
        padding + joystickRadius,
        height - padding - joystickRadius,
      );
    }
  }

  private updateUILayout(width: number): void {
    this.hud?.layout(width);
  }

  private createUI(): void {
    this.hud = new Hud(this);
    this.hud.create(this.requestEndGame);

    // Emit event to indicate game initialization is complete
    eventBus.emit(EVENT_MAP.GAME_INITIALIZED);
  }

  private updateUI(): void {
    this.hud?.update({
      health: this.player.health,
      maxHealth: this.player.maxHealth,
      experience: this.player.experience,
      experienceToNextLevel: this.player.experienceToNextLevel,
      level: this.player.level,
      timeLeft: this.gameTime,
      gold: useSaveStore.getState().totalGold,
    });
  }

  /** Persist kills and play time exactly once per run */
  private saveRunStats(): void {
    if (this.statsSaved) return;
    this.statsSaved = true;
    useSaveStore.getState().addKills(this.killCount);
    useSaveStore.getState().updatePlayTime(this.getPlayTime());
  }

  /** Esc key / close button: ask before leaving the run */
  private requestEndGame = (): void => {
    // Ignore while another overlay (reward, level-up, dialog) is open
    if (this.isGameOver || this.isPaused) return;

    this.showModal({
      title: i18n.t("game.endGameTitle"),
      titleColor: "#ff0000",
      description: i18n.t("game.endGameDesc"),
      cancelText: i18n.t("shop.cancel"),
      onCancel: () => {
        this.audioManager?.stopMusic();
        this.resume();
      },
      okText: i18n.t("game.endGame"),
      onOk: () => {
        this.saveRunStats();
        this.audioManager?.stopMusic();
        eventBus.emit(EVENT_MAP.BACK_TO_HOME);
      },
    });
  };

  public update(time: number, delta: number): void {
    if (this.isPaused || this.isGameOver) return;

    // Update game time (countdown)
    this.gameTime -= delta / 1000;

    // Check for victory when time runs out
    if (this.gameTime <= 0) {
      this.showVictory();
      return;
    }

    // Update player with joystick input
    const joystickInput = this.virtualJoystick?.getInput();
    this.player.update(this.cursors, this.wasd, joystickInput);

    // Update enemies
    const playerPos = this.getPlayerPosition();
    this.enemySpawner?.update(time, delta, playerPos);

    // Fetch the living enemies once and share them for this frame
    const enemies = this.getEnemies();

    // Update weapons
    this.weaponManager?.update(time, enemies, delta);

    // Update experience
    this.experienceManager?.update();

    // A level-up menu may have paused the game; resolve hits after it closes
    if (!this.isPaused) {
      this.checkCollisions(delta, enemies);
    }

    // Update UI
    this.updateUI();
  }

  private checkCollisions(
    delta: number,
    enemies: Enemy[] = this.getEnemies(),
  ): void {
    this.enemyGrid.rebuild(enemies);

    // Player and enemy collision
    this.playerDamageCoolDown = Math.max(0, this.playerDamageCoolDown - delta);
    if (this.playerDamageCoolDown <= 0) {
      const { x, y } = this.getPlayerPosition();
      let attacker: Enemy | undefined;
      this.enemyGrid.forEachInRange(
        x,
        y,
        scaleManager.scaleValue(PLAYER_CONTACT_RADIUS),
        (enemy) => {
          if (enemy.isDead) return;
          attacker = enemy;
          return true;
        },
      );

      if (attacker) {
        this.player.takeDamage(attacker.damage);
        this.audioManager?.playSfx(SoundEffect.PLAYER_HIT);
        this.playerDamageCoolDown = PLAYER_INVINCIBILITY_MS;
      }
    }

    // Weapon and enemy collision
    resolveWeaponHits(
      this.weaponManager?.getWeapons() ?? [],
      this.enemyGrid,
      this.time.now,
    );
  }

  /**
   * Called by every enemy on death, regardless of which weapon killed it,
   * so area/aura weapons also count towards kills, gold and rewards.
   */
  public onEnemyKilled(enemy: Enemy): void {
    const { x, y } = enemy.sprite;
    this.killCount++;
    this.killsSinceLastReward++;
    this.spawnGoldCoin(x, y, enemy.goldValue);
    this.playDeathEffect(x, y, ENEMIES_DATA[enemy.type].color);
    this.checkRewardTrigger();
  }

  private playDeathEffect(x: number, y: number, color: string): void {
    const tint = Number.parseInt(color.replace("#", ""), 16) || 0xffffff;
    const puff = this.add.circle(x, y, scaleManager.scaleValue(10), tint, 0.7);
    puff.setDepth(-1);
    this.tweens.add({
      targets: puff,
      scale: 2.5,
      alpha: 0,
      duration: 300,
      ease: "Quad.easeOut",
      onComplete: () => puff.destroy(),
    });
  }

  private spawnGoldCoin(x: number, y: number, value: number): void {
    const dropRate = 0.1 + this.player.luck * 0.02;
    if (Math.random() < dropRate) {
      this.experienceManager?.spawnCoin(x, y, value);
    }
  }

  public spawnExperience(x: number, y: number, value: number): void {
    this.experienceManager?.spawnGem(x, y, value);
  }

  private checkRewardTrigger(): void {
    if (this.killsSinceLastReward >= this.killsRequiredForReward) {
      this.killsSinceLastReward = 0;
      // Increase required kills for next reward to make game more challenging
      this.killsRequiredForReward = Math.min(
        MAX_KILLS_FOR_REWARD,
        this.killsRequiredForReward + REQUIRED_KILLS_FOR_REWARD,
      );
      this.showRewardSelection();
    }
  }

  public pause() {
    this.isPaused = true;
    this.physics.pause();
  }

  public resume() {
    this.isPaused = false;
    this.physics.resume();
    this.showPendingMenu();
  }

  /** Show the next queued reward / level-up menu, if any */
  private showPendingMenu(): void {
    if (this.isGameOver) return;
    if (this.pendingRewards > 0) {
      this.pendingRewards--;
      this.showRewardSelection();
    } else if (this.pendingLevelUps > 0) {
      this.pendingLevelUps--;
      this.showLevelUpMenu();
    }
  }

  private showRewardSelection(): void {
    if (this.isGameOver) return;
    // Never stack overlays: queue it until the current one is closed
    if (this.isPaused || this.rewardUI?.isVisible()) {
      this.pendingRewards++;
      return;
    }
    this.audioManager?.playSfx(SoundEffect.LEVEL_UP);
    this.pause();

    this.rewardUI?.show((option: RewardOption) => {
      this.handleRewardSelection(option);
      this.resume();
    });
  }

  private handleRewardSelection(option: RewardOption): void {
    if (option.type === "weapon") {
      const weaponData = option.data as WeaponData;

      const WeaponClass = this.weaponManager?.getWeaponById(weaponData.id);
      if (!WeaponClass) {
        return;
      }

      // Add weapon to manager if not already owned
      if (!this.weaponManager?.hasWeapon(WeaponClass)) {
        this.weaponManager?.addWeapon(WeaponClass);
        // Save to store
        useAppStore.getState().addWeapon(weaponData.id);
      } else {
        // If already owned, upgrade it
        const weapon = this.weaponManager?.getWeapon(WeaponClass);
        weapon?.upgrade();
      }

      return;
    }

    if (option.type === "elixir") {
      // Apply elixir effects
      const elixir = option.data as ElixirData;

      if (elixir.id === "jade_dew") {
        this.player.health = Math.min(
          this.player.maxHealth,
          this.player.health + this.player.maxHealth * elixir.effect.value,
        );
      } else {
        const effect = elixir.effect.value;
        this.player.upgrade(elixir.effect.type, effect, effect);
      }
    }
  }

  public showLevelUpMenu(): void {
    if (this.isGameOver) {
      return;
    }
    // Never stack overlays: queue it until the current one is closed
    if (this.isPaused) {
      this.pendingLevelUps++;
      return;
    }

    // Get upgrade options
    const options = this.weaponManager?.getUpgradeOptions() || [];

    if (options.length === 0) {
      return;
    }

    this.audioManager?.playSfx(SoundEffect.LEVEL_UP);

    // Auto-select: skip building a menu that would be destroyed immediately
    if (useSettingStore.getState().enableAutoSelect) {
      const index = Math.floor(Math.random() * options.length);
      this.selectUpgrade(options[index]);
      return;
    }

    this.pause();
    showChoiceMenu(this, i18n.t("game.levelUp"), options, (option) =>
      this.selectUpgrade(option),
    );
  }

  public selectUpgrade(option: UpgradeOption): void {
    if (option.type === "upgrade" && option.weapon) {
      option.weapon.upgrade();
    } else if (option.type === "new" && option.weaponClass) {
      this.weaponManager?.addWeapon(option.weaponClass);
    }

    this.resume();
  }

  private showModal(options: ConfirmDialogOptions) {
    this.pause();
    return showConfirmDialog(this, options);
  }

  private getEndGameDesc() {
    return `${i18n.t("stats.survivalTime")}: ${this.getPlayTime()}\n${i18n.t(
      "stats.kills",
    )}: ${this.killCount}\n${i18n.t("stats.level")}: ${this.player.level}\n${i18n.t("stats.gold")}: ${useSaveStore.getState().totalGold}`;
  }

  public async showVictory(): Promise<void> {
    if (this.isGameOver) return;
    this.isGameOver = true;

    this.audioManager?.playSfx(SoundEffect.VICTORY_THEME);

    // Collect all remaining items with animation
    await this.experienceManager?.collectAllItems();

    // Save game data
    this.saveRunStats();

    // Reward the clear (more for the first one), then unlock content
    const selectedMap = useAppStore.getState().getSelectMap();
    const save = useSaveStore.getState();
    const firstClear = !save.completedChapters.includes(selectedMap.id);
    const reward = getChapterClearReward(selectedMap.difficulty, firstClear);
    save.addGold(reward);
    save.completeChapter([selectedMap.id]);

    this.showModal({
      title: i18n.t("game.chapterComplete"),
      titleColor: "#00ff00",
      description: `${i18n.t(
        firstClear ? "maps.firstClearReward" : "maps.clearReward",
      )}: +${reward}\n${this.getEndGameDesc()}`,
      cancelText: i18n.t("game.backToHome"),
      onCancel: () => {
        this.audioManager?.stopMusic();
        eventBus.emit(EVENT_MAP.BACK_TO_HOME);
      },
      okText: i18n.t("game.restart"),
      onOk: () => {
        this.audioManager?.stopMusic();
        this.scene.restart();
      },
    });
  }

  public gameOver(): void {
    if (this.isGameOver) return;
    this.isGameOver = true;

    this.audioManager?.playSfx(SoundEffect.PLAYER_DEATH);

    // Save game data
    this.saveRunStats();

    this.showModal({
      title: i18n.t("game.gameOver"),
      titleColor: "#ff0000",
      description: this.getEndGameDesc(),
      cancelText: i18n.t("game.backToHome"),
      onCancel: () => {
        this.audioManager?.stopMusic();
        eventBus.emit(EVENT_MAP.BACK_TO_HOME);
      },
      okText: i18n.t("game.restart"),
      onOk: () => {
        this.audioManager?.stopMusic();
        this.scene.restart();
      },
    });
  }
}
