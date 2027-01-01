import type { AudioPlayer } from "expo-audio";
import {
  GAMEPLAY_MUSIC_VOLUME,
  LOBBY_MUSIC_VOLUME,
  SFX_VOLUME,
} from "@/core/config";
import captureSfx from "../../assets/sfx/capture.wav";
import killSfx from "../../assets/sfx/kill.wav";
import deathSfx from "../../assets/sfx/death.wav";
import tickSfx from "../../assets/sfx/tick.wav";
import victorySfx from "../../assets/sfx/victory.wav";
import defeatSfx from "../../assets/sfx/defeat.wav";
import powerupSfx from "../../assets/sfx/powerup.wav";
import freezeSfx from "../../assets/sfx/freeze.wav";
import shieldSfx from "../../assets/sfx/shield.wav";
import speedSfx from "../../assets/sfx/speed.wav";
import countdownGoSfx from "../../assets/sfx/countdown_go.wav";
import comboSfx from "../../assets/sfx/combo.wav";
import warningTickSfx from "../../assets/sfx/warning_tick.wav";
import lobbyMusic from "../../assets/music/lobby.mp3";
import gameplayMusic from "../../assets/music/gameplay.mp3";

type ExpoAudioModule = typeof import("expo-audio");

export type SfxName =
  | "capture"
  | "kill"
  | "death"
  | "tick"
  | "victory"
  | "defeat"
  | "powerup"
  | "freeze"
  | "shield"
  | "speed"
  | "countdown_go"
  | "combo"
  | "warning_tick";

const SFX_SOURCES: Record<SfxName, number> = {
  capture: captureSfx,
  kill: killSfx,
  death: deathSfx,
  tick: tickSfx,
  victory: victorySfx,
  defeat: defeatSfx,
  powerup: powerupSfx,
  freeze: freezeSfx,
  shield: shieldSfx,
  speed: speedSfx,
  countdown_go: countdownGoSfx,
  combo: comboSfx,
  warning_tick: warningTickSfx,
};

export type MusicTrack = "lobby" | "gameplay";

const MUSIC_SOURCES: Record<MusicTrack, number> = {
  lobby: lobbyMusic,
  gameplay: gameplayMusic,
};

let cachedAudio: ExpoAudioModule | null | undefined;
let audioModeConfigured = false;
const players = new Map<SfxName, AudioPlayer>();
const hasPlayedOnce = new Set<SfxName>();
const musicPlayers = new Map<MusicTrack, AudioPlayer>();
let activeMusicTrack: MusicTrack = "lobby";
const MUSIC_VOLUMES: Record<MusicTrack, number> = {
  lobby: LOBBY_MUSIC_VOLUME,
  gameplay: GAMEPLAY_MUSIC_VOLUME,
};

function getAudioModule(): ExpoAudioModule | null {
  if (cachedAudio !== undefined) {
    return cachedAudio;
  }
  try {
    // Lazy-load so older dev builds without the native module don't crash on startup.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedAudio = require("expo-audio") as ExpoAudioModule;
  } catch {
    cachedAudio = null;
  }
  return cachedAudio;
}

function ensureAudioMode(): void {
  if (audioModeConfigured) {
    return;
  }
  const ExpoAudio = getAudioModule();
  if (!ExpoAudio) {
    return;
  }
  audioModeConfigured = true;
  void ExpoAudio.setAudioModeAsync({
    playsInSilentMode: true,
    interruptionMode: "mixWithOthers",
  }).catch(() => {});
}

function getPlayer(name: SfxName): AudioPlayer | null {
  let player = players.get(name);
  if (player) {
    return player;
  }
  const ExpoAudio = getAudioModule();
  if (!ExpoAudio) {
    return null;
  }
  try {
    ensureAudioMode();
    player = ExpoAudio.createAudioPlayer(SFX_SOURCES[name]);
    player.volume = SFX_VOLUME;
    players.set(name, player);
    return player;
  } catch {
    return null;
  }
}

/**
 * Plays a lightweight pre-bundled sound effect when sound is enabled.
 * Safe no-op if audio fails on an unsupported device or simulator.
 */
export function playSfx(name: SfxName, enabled: boolean): void {
  if (!enabled) {
    return;
  }
  const player = getPlayer(name);
  if (!player) {
    return;
  }
  try {
    player.volume = SFX_VOLUME;
    if (!hasPlayedOnce.has(name)) {
      hasPlayedOnce.add(name);
      player.play();
      return;
    }
    void player
      .seekTo(0)
      .then(() => {
        player.play();
      })
      .catch(() => {
        player.play();
      });
  } catch {
    // Ignore transient playback failures so gameplay is never interrupted
  }
}

export function preloadSfx(): void {
  ensureAudioMode();
  (Object.keys(SFX_SOURCES) as SfxName[]).forEach((name) => {
    getPlayer(name);
  });
}

function getMusicPlayer(track: MusicTrack): AudioPlayer | null {
  const existing = musicPlayers.get(track);
  if (existing) {
    return existing;
  }
  const ExpoAudio = getAudioModule();
  if (!ExpoAudio) {
    return null;
  }
  try {
    ensureAudioMode();
    const player = ExpoAudio.createAudioPlayer(MUSIC_SOURCES[track]);
    player.loop = true;
    player.volume = MUSIC_VOLUMES[track];
    musicPlayers.set(track, player);
    return player;
  } catch {
    return null;
  }
}

/**
 * Switches which looping background track should play ("lobby" or "gameplay").
 */
export function setMusicTrack(track: MusicTrack, enabled: boolean): void {
  if (activeMusicTrack === track) {
    syncMusic(enabled);
    return;
  }
  const prev = musicPlayers.get(activeMusicTrack);
  if (prev) {
    try {
      prev.pause();
    } catch {
      // Ignore transient errors
    }
  }
  activeMusicTrack = track;
  syncMusic(enabled);
}

/**
 * Starts or pauses the active looping background music according to the sound toggle.
 * Safe no-op on older dev builds without expo-audio.
 */
export function syncMusic(enabled: boolean): void {
  const player = enabled
    ? getMusicPlayer(activeMusicTrack)
    : musicPlayers.get(activeMusicTrack);
  if (!player) {
    return;
  }
  try {
    if (enabled) {
      player.loop = true;
      player.volume = MUSIC_VOLUMES[activeMusicTrack];
      player.play();
    } else {
      player.pause();
    }
  } catch {
    // Ignore transient playback errors
  }
}

export function pauseMusic(): void {
  musicPlayers.forEach((player) => {
    try {
      player.pause();
    } catch {
      // Ignore transient errors
    }
  });
}
