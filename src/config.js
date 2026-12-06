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
      width: 34,
      height: 56,
      moveSpeed: 345,
      groundAccel: 2650,
      groundDecel: 2400,
      airAccel: 1850,
      gravity: 1420,
      maxFallSpeed: 880,
      jumpVelocity: -670,
      jumpCutMultiplier: 0.5,
      coyoteTime: 0.11,
      jumpBufferTime: 0.12,
      stepInterval: 0.22,
      maxIntegrity: 100,
      hazardDamage: 34,
      invulnDuration: 1.25,
      recoveryDelay: 4.0,
      recoveryRate: 11,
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
    musicEnabled: true,
    sfxVolume: 0.8,
    musicVolume: 0.45,
  });

  GYROFORGE.GAME_STATES = GAME_STATES;
  GYROFORGE.THEME = THEME;
  GYROFORGE.GAME_CONFIG = GAME_CONFIG;
  GYROFORGE.DEFAULT_SETTINGS = DEFAULT_SETTINGS;
})(window);
