import Phaser from "phaser";
import { useSettingStore } from "../store";
import type { GameScene } from "./GameScene";

// Audio types following Vampire Survivors style
export enum SoundEffect {
  PLAYER_HIT = "player_hit",
  PLAYER_DEATH = "player_death",
  PLAYER_FIRE = "player_fire",
  LEVEL_UP = "level_up",
  VICTORY_THEME = "victory_theme",
}

/**
 * Audio Manager - Handles all game audio (music and sound effects)
 * Following Vampire Survivors audio patterns
 */
export class AudioManager {
  private scene: GameScene;
  private sounds = new Map<SoundEffect, Phaser.Sound.BaseSound>();

  constructor(scene: GameScene) {
    this.scene = scene;
  }

  /**
   * Preload all audio assets
   */
  public static preloadAudio(scene: GameScene): void {
    for (const key of Object.values(SoundEffect)) {
      scene.load.audio(key, `assets/audio/${key}.wav`);
    }
  }

  /**
   * Play a sound effect
   */
  public playSfx(effect: SoundEffect): void {
    const { musicEnabled, musicVolume } = useSettingStore.getState();

    if (!musicEnabled || this.sounds.has(effect) || musicVolume === 0) return;

    let sound: Phaser.Sound.BaseSound | undefined;
    try {
      sound = this.scene.sound.add(effect, {
        volume: musicVolume,
      });
      this.sounds.set(effect, sound);
      const currentSound = sound;
      const dispose = () => {
        if (this.sounds.get(effect) !== currentSound) return;
        this.sounds.delete(effect);
        currentSound.stop();
        currentSound.destroy();
      };

      sound.once("complete", dispose);
      sound.once("error", (error: Error) => {
        console.log(`Sound effect error: ${effect}`, error);
        dispose();
      });
      if (this.sounds.get(effect) === sound) sound.play();
    } catch (error) {
      if (sound && this.sounds.get(effect) === sound) {
        this.sounds.delete(effect);
        sound.stop();
        sound.destroy();
      }
      console.log(`Failed to play sound effect: ${effect}`, error);
    }
  }

  public stopMusic(): void {
    for (const sound of this.sounds.values()) {
      sound.stop();
      sound.destroy();
    }
    this.sounds.clear();
  }
}
