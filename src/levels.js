/**
 * GYROFORGE — 5-Level Architecture & Chamber Definitions
 * Strictly structured for exactly 5 playable levels.
 */
(function initLevels(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});
  const { GAME_CONFIG } = GYROFORGE;

  const LEVELS = Object.freeze([
    Object.freeze({
      id: 1,
      roman: 'I',
      name: 'Ignition Foundry',
      subtitle: 'Calibrate the primary gyro-core and attune three foundry relays.',
      accentColor: '#ff9b36',
      glowColor: 'rgba(255, 155, 54, 0.16)',
      spawn: { x: 200, y: 360 },
      gears: [
        { x: 230, y: 180, radius: 110, teeth: 14, speed: 0.28, layer: 'back', metal: 'iron' },
        { x: 402, y: 245, radius: 76, teeth: 10, speed: -0.41, layer: 'back', metal: 'brass' },
        { x: 960, y: 520, radius: 135, teeth: 18, speed: 0.22, layer: 'back', metal: 'iron' },
        { x: 640, y: 360, radius: 92, teeth: 12, speed: -0.35, layer: 'mid', metal: 'copper' },
      ],
      pillars: [
        { x: 470, y: 170, w: 42, h: 150 },
        { x: 770, y: 400, w: 42, h: 150 },
      ],
      nodes: [
        { x: 380, y: 540, radius: 22 },
        { x: 640, y: 185, radius: 22 },
        { x: 1030, y: 360, radius: 22 },
      ],
      vents: [
        { x: 110, y: 650, angle: -Math.PI / 2 },
        { x: 1160, y: 650, angle: -Math.PI / 2 },
      ],
    }),

    Object.freeze({
      id: 2,
      roman: 'II',
      name: 'Brass Pendulum',
      subtitle: 'Thread twin iron bulkheads while the bronze escapement turns.',
      accentColor: '#dbb05c',
      glowColor: 'rgba(219, 176, 92, 0.16)',
      spawn: { x: 165, y: 175 },
      gears: [
        { x: 640, y: 360, radius: 160, teeth: 20, speed: 0.2, layer: 'back', metal: 'brass' },
        { x: 350, y: 520, radius: 96, teeth: 12, speed: -0.36, layer: 'back', metal: 'copper' },
        { x: 940, y: 200, radius: 108, teeth: 14, speed: -0.3, layer: 'back', metal: 'iron' },
        { x: 640, y: 360, radius: 58, teeth: 8, speed: -0.55, layer: 'mid', metal: 'brass' },
      ],
      pillars: [
        { x: 360, y: 90, w: 44, h: 240 },
        { x: 620, y: 420, w: 44, h: 210 },
        { x: 880, y: 90, w: 44, h: 240 },
      ],
      nodes: [
        { x: 220, y: 560, radius: 22 },
        { x: 640, y: 170, radius: 22 },
        { x: 1070, y: 550, radius: 22 },
        { x: 1070, y: 180, radius: 22 },
      ],
      vents: [
        { x: 400, y: 675, angle: -Math.PI / 2 },
        { x: 880, y: 675, angle: -Math.PI / 2 },
      ],
    }),

    Object.freeze({
      id: 3,
      roman: 'III',
      name: 'Aether Conduit',
      subtitle: 'Channel pressurized aether across four turbine manifolds.',
      accentColor: '#4de8e0',
      glowColor: 'rgba(77, 232, 224, 0.16)',
      spawn: { x: 640, y: 360 },
      gears: [
        { x: 290, y: 210, radius: 112, teeth: 16, speed: 0.34, layer: 'back', metal: 'iron' },
        { x: 990, y: 210, radius: 112, teeth: 16, speed: -0.34, layer: 'back', metal: 'iron' },
        { x: 290, y: 510, radius: 112, teeth: 16, speed: -0.34, layer: 'back', metal: 'copper' },
        { x: 990, y: 510, radius: 112, teeth: 16, speed: 0.34, layer: 'back', metal: 'copper' },
      ],
      pillars: [
        { x: 430, y: 260, w: 130, h: 36 },
        { x: 720, y: 260, w: 130, h: 36 },
        { x: 430, y: 424, w: 130, h: 36 },
        { x: 720, y: 424, w: 130, h: 36 },
      ],
      nodes: [
        { x: 185, y: 155, radius: 22 },
        { x: 1095, y: 155, radius: 22 },
        { x: 185, y: 565, radius: 22 },
        { x: 1095, y: 565, radius: 22 },
      ],
      vents: [
        { x: 640, y: 675, angle: -Math.PI / 2 },
        { x: 90, y: 360, angle: 0 },
        { x: 1190, y: 360, angle: Math.PI },
      ],
    }),

    Object.freeze({
      id: 4,
      roman: 'IV',
      name: 'Clockwork Crucible',
      subtitle: 'Navigate staggered furnace baffles in the high-pressure core.',
      accentColor: '#e87846',
      glowColor: 'rgba(232, 120, 70, 0.17)',
      spawn: { x: 155, y: 560 },
      gears: [
        { x: 420, y: 360, radius: 140, teeth: 18, speed: 0.28, layer: 'back', metal: 'copper' },
        { x: 640, y: 210, radius: 98, teeth: 12, speed: -0.44, layer: 'back', metal: 'brass' },
        { x: 860, y: 360, radius: 140, teeth: 18, speed: 0.28, layer: 'back', metal: 'copper' },
        { x: 640, y: 510, radius: 98, teeth: 12, speed: -0.44, layer: 'mid', metal: 'iron' },
      ],
      pillars: [
        { x: 300, y: 140, w: 38, h: 270 },
        { x: 520, y: 310, w: 38, h: 270 },
        { x: 740, y: 140, w: 38, h: 270 },
        { x: 960, y: 310, w: 38, h: 270 },
      ],
      nodes: [
        { x: 185, y: 165, radius: 21 },
        { x: 430, y: 565, radius: 21 },
        { x: 650, y: 165, radius: 21 },
        { x: 870, y: 565, radius: 21 },
        { x: 1110, y: 185, radius: 21 },
      ],
      vents: [
        { x: 240, y: 675, angle: -Math.PI / 2 },
        { x: 640, y: 675, angle: -Math.PI / 2 },
        { x: 1040, y: 675, angle: -Math.PI / 2 },
      ],
    }),

    Object.freeze({
      id: 5,
      roman: 'V',
      name: 'The Gyrocore',
      subtitle: 'Harmonize all five astral nodes inside the master flywheel.',
      accentColor: '#7cf5ea',
      glowColor: 'rgba(124, 245, 234, 0.18)',
      spawn: { x: 640, y: 585 },
      gears: [
        { x: 640, y: 360, radius: 225, teeth: 28, speed: 0.16, layer: 'back', metal: 'brass' },
        { x: 640, y: 360, radius: 148, teeth: 20, speed: -0.26, layer: 'back', metal: 'iron' },
        { x: 200, y: 200, radius: 95, teeth: 12, speed: 0.35, layer: 'back', metal: 'copper' },
        { x: 1080, y: 200, radius: 95, teeth: 12, speed: -0.35, layer: 'back', metal: 'copper' },
        { x: 640, y: 360, radius: 74, teeth: 10, speed: 0.5, layer: 'mid', metal: 'brass' },
      ],
      pillars: [
        { x: 440, y: 210, w: 36, h: 120 },
        { x: 804, y: 210, w: 36, h: 120 },
        { x: 560, y: 470, w: 160, h: 34 },
      ],
      nodes: [
        { x: 640, y: 130, radius: 22 },
        { x: 255, y: 295, radius: 22 },
        { x: 1025, y: 295, radius: 22 },
        { x: 335, y: 545, radius: 22 },
        { x: 945, y: 545, radius: 22 },
      ],
      vents: [
        { x: 110, y: 660, angle: -Math.PI / 2 },
        { x: 640, y: 675, angle: -Math.PI / 2 },
        { x: 1170, y: 660, angle: -Math.PI / 2 },
      ],
    }),
  ]);

  /**
   * Validates that the level architecture defines exactly 5 playable levels.
   * @returns {boolean}
   */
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
