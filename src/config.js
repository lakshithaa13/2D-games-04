/**
 * GYROFORGE — Centralized Configuration & Steampunk Theme Constants
 */
(function initConfig(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  const GAME_STATES = Object.freeze({
    MENU: 'MENU',
    LEVEL_SELECT: 'LEVEL_SELECT',
    SETTINGS: 'SETTINGS',
    EXITED: 'EXITED',
    PLAYING: 'PLAYING',
    PAUSED: 'PAUSED',
    LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  });

  const THEME = Object.freeze({
    obsidian: '#090b0f',
    ironDark: '#12161d',
    ironPlate: '#1a202a',
    ironEdge: '#2e3645',
    brassDark: '#5b411b',
    brassMid: '#9f7531',
    brassBright: '#dbb05c',
    brassHighlight: '#f6d88c',
    copperDark: '#5b2a19',
    copperMid: '#a75632',
    copperBright: '#d47c50',
    amberGlow: '#ff9b36',
    aetherCyan: '#4de8e0',
    aetherDeep: '#107f8a',
    ivory: '#efe7d6',
  });

  const GAME_CONFIG = Object.freeze({
    logicalWidth: 1280,
    logicalHeight: 720,
    worldWidth: 1600,
    worldHeight: 900,
    arenaPadding: 40,
    maxDeltaSeconds: 0.05,
    totalLevels: 5,

    player: Object.freeze({
      radius: 20,
      acceleration: 1280,
      maxSpeed: 460,
      damping: 4.2,
      pulseSpeed: 540,
      pulseCooldown: 0.75,
      trailInterval: 0.025,
    }),

    particles: Object.freeze({
      maxCount: 260,
      steamRate: 0.14,
      emberRate: 0.18,
    }),
  });

  const DEFAULT_SETTINGS = Object.freeze({
    steamFx: 'full', // 'full' | 'reduced' | 'off'
    glowQuality: 'high', // 'high' | 'standard'
    pointerControl: true,
    soundEnabled: true,
  });

  GYROFORGE.GAME_STATES = GAME_STATES;
  GYROFORGE.THEME = THEME;
  GYROFORGE.GAME_CONFIG = GAME_CONFIG;
  GYROFORGE.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
})(window);
