/**
 * GYROFORGE — 5-Level Architecture & Mechanical Forge Chamber Definitions
 * Strictly structured for exactly 5 playable levels.
 */
(function initLevels(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});
  const { GAME_CONFIG } = GYROFORGE;

  const WORLD_W = GAME_CONFIG.worldWidth;
  const WORLD_H = GAME_CONFIG.worldHeight;

  const LEVELS = Object.freeze([
    Object.freeze({
      id: 1,
      roman: 'I',
      name: 'Ignition Foundry',
      subtitle: 'Calibrate the primary gyro-core and attune three foundry relays.',
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#ff9b36',
      glowColor: 'rgba(255, 155, 54, 0.17)',
      spawn: { x: 220, y: 450 },
      gears: [
        { x: 240, y: 200, radius: 120, teeth: 16, speed: 0.28, layer: 'back', metal: 'iron' },
        { x: 430, y: 270, radius: 84, teeth: 12, speed: -0.4, layer: 'back', metal: 'brass' },
        { x: 1320, y: 690, radius: 145, teeth: 18, speed: 0.22, layer: 'back', metal: 'iron' },
        { x: 1260, y: 230, radius: 105, teeth: 14, speed: -0.32, layer: 'back', metal: 'copper' },
        { x: 800, y: 450, radius: 138, teeth: 18, speed: -0.25, layer: 'mid', metal: 'brass' },
      ],
      gyroscopes: [
        { x: 800, y: 450, radius: 105, speed: 0.42, accent: '#ff9b36' },
      ],
      platforms: [
        { x: 430, y: 210, w: 190, h: 48, metal: 'brass' },
        { x: 980, y: 640, w: 190, h: 48, metal: 'copper' },
      ],
      pillars: [
        { x: 640, y: 310, w: 46, h: 190 },
      ],
      conveyors: [
        { x: 260, y: 650, w: 320, h: 56, dirX: 1, dirY: 0, speed: 240 },
        { x: 960, y: 200, w: 320, h: 56, dirX: -1, dirY: 0, speed: 240 },
      ],
      furnaces: [
        { x: 180, y: 80, w: 180, h: 32 },
        { x: 1220, y: 80, w: 180, h: 32 },
      ],
      nodes: [
        { x: 420, y: 760, radius: 22 },
        { x: 800, y: 160, radius: 22 },
        { x: 1360, y: 450, radius: 22 },
      ],
      vents: [
        { x: 120, y: 840, angle: -Math.PI / 2 },
        { x: 1480, y: 840, angle: -Math.PI / 2 },
      ],
    }),

    Object.freeze({
      id: 2,
      roman: 'II',
      name: 'Brass Pendulum',
      subtitle: 'Thread twin iron bulkheads while the bronze escapement turns.',
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#dbb05c',
      glowColor: 'rgba(219, 176, 92, 0.17)',
      spawn: { x: 180, y: 200 },
      gears: [
        { x: 800, y: 450, radius: 180, teeth: 22, speed: 0.2, layer: 'back', metal: 'brass' },
        { x: 380, y: 660, radius: 112, teeth: 14, speed: -0.34, layer: 'back', metal: 'copper' },
        { x: 1240, y: 240, radius: 118, teeth: 14, speed: -0.3, layer: 'back', metal: 'iron' },
        { x: 800, y: 280, radius: 72, teeth: 10, speed: -0.52, layer: 'mid', metal: 'brass' },
      ],
      gyroscopes: [
        { x: 800, y: 280, radius: 120, speed: -0.38, accent: '#dbb05c' },
      ],
      platforms: [
        { x: 350, y: 360, w: 210, h: 48, metal: 'iron' },
        { x: 1040, y: 490, w: 210, h: 48, metal: 'brass' },
      ],
      pillars: [
        { x: 520, y: 90, w: 46, h: 220 },
        { x: 1040, y: 90, w: 46, h: 220 },
        { x: 780, y: 540, w: 46, h: 250 },
      ],
      conveyors: [
        { x: 160, y: 510, w: 58, h: 230, dirX: 0, dirY: 1, speed: 230 },
        { x: 1380, y: 180, w: 58, h: 250, dirX: 0, dirY: -1, speed: 230 },
      ],
      furnaces: [
        { x: 640, y: 80, w: 320, h: 32 },
      ],
      nodes: [
        { x: 260, y: 780, radius: 22 },
        { x: 800, y: 150, radius: 22 },
        { x: 1360, y: 760, radius: 22 },
        { x: 1360, y: 130, radius: 22 },
      ],
      vents: [
        { x: 460, y: 850, angle: -Math.PI / 2 },
        { x: 1140, y: 850, angle: -Math.PI / 2 },
      ],
    }),

    Object.freeze({
      id: 3,
      roman: 'III',
      name: 'Aether Conduit',
      subtitle: 'Channel pressurized aether across four turbine manifolds.',
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#4de8e0',
      glowColor: 'rgba(77, 232, 224, 0.17)',
      spawn: { x: 800, y: 450 },
      gears: [
        { x: 340, y: 240, radius: 122, teeth: 16, speed: 0.34, layer: 'back', metal: 'iron' },
        { x: 1260, y: 240, radius: 122, teeth: 16, speed: -0.34, layer: 'back', metal: 'iron' },
        { x: 340, y: 660, radius: 122, teeth: 16, speed: -0.34, layer: 'back', metal: 'copper' },
        { x: 1260, y: 660, radius: 122, teeth: 16, speed: 0.34, layer: 'back', metal: 'copper' },
      ],
      gyroscopes: [
        { x: 800, y: 450, radius: 95, speed: 0.55, accent: '#4de8e0' },
        { x: 210, y: 450, radius: 75, speed: -0.45, accent: '#4de8e0' },
        { x: 1390, y: 450, radius: 75, speed: -0.45, accent: '#4de8e0' },
      ],
      platforms: [
        { x: 420, y: 280, w: 220, h: 44, metal: 'copper' },
        { x: 960, y: 280, w: 220, h: 44, metal: 'copper' },
        { x: 420, y: 576, w: 220, h: 44, metal: 'brass' },
        { x: 960, y: 576, w: 220, h: 44, metal: 'brass' },
      ],
      pillars: [
        { x: 310, y: 390, w: 44, h: 120 },
        { x: 1246, y: 390, w: 44, h: 120 },
      ],
      conveyors: [
        { x: 670, y: 145, w: 260, h: 52, dirX: 1, dirY: 0, speed: 260 },
        { x: 670, y: 705, w: 260, h: 52, dirX: -1, dirY: 0, speed: 260 },
      ],
      furnaces: [
        { x: 700, y: 76, w: 200, h: 28 },
        { x: 700, y: 796, w: 200, h: 28 },
      ],
      nodes: [
        { x: 185, y: 165, radius: 22 },
        { x: 1415, y: 165, radius: 22 },
        { x: 185, y: 735, radius: 22 },
        { x: 1415, y: 735, radius: 22 },
      ],
      vents: [
        { x: 800, y: 850, angle: -Math.PI / 2 },
        { x: 96, y: 450, angle: 0 },
        { x: 1504, y: 450, angle: Math.PI },
      ],
    }),

    Object.freeze({
      id: 4,
      roman: 'IV',
      name: 'Clockwork Crucible',
      subtitle: 'Navigate staggered furnace baffles in the high-pressure core.',
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#e87846',
      glowColor: 'rgba(232, 120, 70, 0.18)',
      spawn: { x: 165, y: 730 },
      gears: [
        { x: 540, y: 450, radius: 155, teeth: 18, speed: 0.28, layer: 'back', metal: 'copper' },
        { x: 800, y: 240, radius: 110, teeth: 14, speed: -0.42, layer: 'back', metal: 'brass' },
        { x: 1180, y: 450, radius: 155, teeth: 18, speed: 0.28, layer: 'back', metal: 'copper' },
        { x: 800, y: 660, radius: 110, teeth: 14, speed: -0.42, layer: 'mid', metal: 'iron' },
      ],
      gyroscopes: [
        { x: 540, y: 450, radius: 92, speed: 0.45, accent: '#e87846' },
        { x: 1180, y: 450, radius: 92, speed: -0.45, accent: '#e87846' },
      ],
      platforms: [
        { x: 520, y: 690, w: 180, h: 44, metal: 'iron' },
        { x: 900, y: 165, w: 180, h: 44, metal: 'copper' },
      ],
      pillars: [
        { x: 360, y: 120, w: 42, h: 410 },
        { x: 690, y: 330, w: 42, h: 320 },
        { x: 1030, y: 240, w: 42, h: 430 },
        { x: 1300, y: 120, w: 42, h: 390 },
      ],
      conveyors: [
        { x: 140, y: 390, w: 56, h: 220, dirX: 0, dirY: -1, speed: 250 },
        { x: 460, y: 220, w: 200, h: 52, dirX: 1, dirY: 0, speed: 250 },
        { x: 790, y: 540, w: 200, h: 52, dirX: 1, dirY: 0, speed: 250 },
      ],
      furnaces: [
        { x: 220, y: 78, w: 220, h: 30 },
        { x: 1120, y: 78, w: 220, h: 30 },
      ],
      nodes: [
        { x: 200, y: 150, radius: 21 },
        { x: 540, y: 785, radius: 21 },
        { x: 860, y: 150, radius: 21 },
        { x: 1180, y: 760, radius: 21 },
        { x: 1445, y: 170, radius: 21 },
      ],
      vents: [
        { x: 260, y: 850, angle: -Math.PI / 2 },
        { x: 800, y: 850, angle: -Math.PI / 2 },
        { x: 1340, y: 850, angle: -Math.PI / 2 },
      ],
    }),

    Object.freeze({
      id: 5,
      roman: 'V',
      name: 'The Gyrocore',
      subtitle: 'Harmonize all five astral nodes inside the master flywheel.',
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#7cf5ea',
      glowColor: 'rgba(124, 245, 234, 0.18)',
      spawn: { x: 800, y: 775 },
      gears: [
        { x: 800, y: 450, radius: 260, teeth: 32, speed: 0.16, layer: 'back', metal: 'brass' },
        { x: 800, y: 450, radius: 172, teeth: 22, speed: -0.26, layer: 'back', metal: 'iron' },
        { x: 250, y: 240, radius: 112, teeth: 14, speed: 0.35, layer: 'back', metal: 'copper' },
        { x: 1350, y: 240, radius: 112, teeth: 14, speed: -0.35, layer: 'back', metal: 'copper' },
        { x: 800, y: 450, radius: 88, teeth: 12, speed: 0.5, layer: 'mid', metal: 'brass' },
      ],
      gyroscopes: [
        { x: 800, y: 450, radius: 145, speed: 0.48, accent: '#7cf5ea' },
        { x: 250, y: 680, radius: 80, speed: -0.52, accent: '#ff9b36' },
        { x: 1350, y: 680, radius: 80, speed: -0.52, accent: '#ff9b36' },
      ],
      platforms: [
        { x: 500, y: 240, w: 170, h: 42, metal: 'brass' },
        { x: 930, y: 240, w: 170, h: 42, metal: 'brass' },
        { x: 670, y: 630, w: 260, h: 42, metal: 'copper' },
      ],
      pillars: [
        { x: 350, y: 380, w: 42, h: 170 },
        { x: 1208, y: 380, w: 42, h: 170 },
      ],
      conveyors: [
        { x: 140, y: 220, w: 56, h: 250, dirX: 0, dirY: 1, speed: 260 },
        { x: 1404, y: 220, w: 56, h: 250, dirX: 0, dirY: 1, speed: 260 },
        { x: 680, y: 115, w: 240, h: 50, dirX: 1, dirY: 0, speed: 240 },
      ],
      furnaces: [
        { x: 400, y: 78, w: 220, h: 28 },
        { x: 980, y: 78, w: 220, h: 28 },
      ],
      nodes: [
        { x: 800, y: 220, radius: 22 },
        { x: 245, y: 260, radius: 22 },
        { x: 1355, y: 260, radius: 22 },
        { x: 435, y: 720, radius: 22 },
        { x: 1165, y: 720, radius: 22 },
      ],
      vents: [
        { x: 130, y: 845, angle: -Math.PI / 2 },
        { x: 800, y: 850, angle: -Math.PI / 2 },
        { x: 1470, y: 845, angle: -Math.PI / 2 },
      ],
    }),
  ]);

  function validateLevelArchitecture() {
    if (!Array.isArray(LEVELS) || LEVELS.length !== GAME_CONFIG.totalLevels) {
      throw new Error(
        `GYROFORGE requires exactly ${GAME_CONFIG.totalLevels} levels, found ${LEVELS?.length ?? 0}.`
      );
    }
    LEVELS.forEach((level, index) => {
      if (level.id !== index + 1) {
        throw new Error(`Level at index ${index} has mismatched id ${level.id}.`);
      }
      if (!level.nodes || level.nodes.length === 0) {
        throw new Error(`Level ${level.id} must define at least one Aether Node.`);
      }
    });
    return true;
  }

  function getLevelCount() {
    return LEVELS.length;
  }

  function getLevelByIndex(index) {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, index));
    return LEVELS[clamped];
  }

  GYROFORGE.LEVELS = LEVELS;
  GYROFORGE.validateLevelArchitecture = validateLevelArchitecture;
  GYROFORGE.getLevelCount = getLevelCount;
  GYROFORGE.getLevelByIndex = getLevelByIndex;
})(window);
