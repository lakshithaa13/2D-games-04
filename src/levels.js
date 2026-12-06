/**
 * GYROFORGE — 5-Level Architecture & Mechanical Forge Platformer Chambers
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
      name: 'The Awakening',
      subtitle: 'Master gimbal ring controls, balance the catwalks, and attune three Aether Nodes.',
      objectiveHint: 'Rotate rings with Q/E & Z/C to align the core, then collect 3 Nodes.',
      objectives: Object.freeze([
        Object.freeze({
          id: 'align_gyro',
          type: 'alignGyro',
          label: 'Calibrate Gimbal Rings (Q/E & Z/C)',
          target: 1,
        }),
        Object.freeze({
          id: 'balance_platforms',
          type: 'balancePlatforms',
          label: 'Stabilize Balancing Platforms',
          target: 1,
        }),
        Object.freeze({
          id: 'attune_nodes',
          type: 'attuneNodes',
          label: 'Attune Aether Nodes',
          target: 3,
        }),
      ]),
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#ff9b36',
      glowColor: 'rgba(255, 155, 54, 0.17)',
      windMaxStrength: 0.28,
      difficulty: Object.freeze({
        tier: 1,
        label: 'CALIBRATION',
        gyroToleranceDeg: 20,
        windShiftRate: 0.75,
        windLullChance: 0.55,
        platformTorqueScale: 0.85,
        hazardDamage: 24,
      }),
      joltConfig: { baseInterval: 16.0, minInterval: 9.0, baseIntensity: 0.25 },
      gyroTarget: { outerDeg: 0, innerDeg: 90 },
      spawn: { x: 180, y: 825 },
      gears: [
        { x: 240, y: 240, radius: 120, teeth: 16, speed: 0.28, layer: 'back', metal: 'iron' },
        { x: 430, y: 310, radius: 84, teeth: 12, speed: -0.4, layer: 'back', metal: 'brass' },
        { x: 1320, y: 690, radius: 145, teeth: 18, speed: 0.22, layer: 'back', metal: 'iron' },
        { x: 1260, y: 230, radius: 105, teeth: 14, speed: -0.32, layer: 'back', metal: 'copper' },
        { x: 800, y: 420, radius: 138, teeth: 18, speed: -0.25, layer: 'mid', metal: 'brass' },
      ],
      gyroscopes: [
        { x: 800, y: 420, radius: 112, speed: 0.42, accent: '#ff9b36' },
      ],
      platforms: [
        { x: 700, y: 650, w: 220, h: 36, metal: 'brass', gyroLinked: true },
        { x: 1000, y: 540, w: 220, h: 36, metal: 'copper', gyroLinked: true },
        { x: 1260, y: 425, w: 220, h: 36, metal: 'brass' },
        { x: 380, y: 525, w: 220, h: 36, metal: 'iron', gyroLinked: true },
      ],
      pillars: [
        { x: 1120, y: 740, w: 46, h: 113 },
      ],
      conveyors: [
        { x: 340, y: 760, w: 300, h: 36, dirX: 1, dirY: 0, speed: 145, gyroLinked: true },
        { x: 1020, y: 650, w: 230, h: 36, dirX: -1, dirY: 0, speed: 140 },
      ],
      movingGears: [
        { x: 850, y: 800, radius: 48, teeth: 10, speed: 1.4, metal: 'copper', moveAxis: 'x', moveRange: 130, moveFreq: 0.95, phase: 0 },
      ],
      hazards: [
        { type: 'steam_jet', x: 1185, y: 693, w: 46, h: 160, dirX: 0, dirY: -1, period: 7.0, warnDuration: 1.35, activeDuration: 1.25, phase: 0.5 },
      ],
      furnaces: [
        { x: 180, y: 80, w: 180, h: 32 },
        { x: 1220, y: 80, w: 180, h: 32 },
      ],
      nodes: [
        { x: 810, y: 605, radius: 22 },
        { x: 1370, y: 380, radius: 22 },
        { x: 480, y: 480, radius: 22 },
      ],
      vents: [
        { x: 120, y: 840, angle: -Math.PI / 2 },
        { x: 1480, y: 840, angle: -Math.PI / 2 },
      ],
    }),

    Object.freeze({
      id: 2,
      roman: 'II',
      name: 'Reversal Chamber',
      subtitle: 'Reverse gyro-linked conveyors, ride moving lifts through moderate wind, and attune 4 Nodes.',
      objectiveHint: 'Press Q/E/Z/C 3 times to reverse conveyors and reach all 4 Aether Nodes.',
      objectives: Object.freeze([
        Object.freeze({
          id: 'reverse_conveyors',
          type: 'triggerReversal',
          label: 'Trigger Conveyor Reversal (3x Gyro)',
          target: 1,
        }),
        Object.freeze({
          id: 'attune_nodes',
          type: 'attuneNodes',
          label: 'Attune Aether Nodes',
          target: 4,
        }),
      ]),
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#dbb05c',
      glowColor: 'rgba(219, 176, 92, 0.17)',
      windMaxStrength: 0.58,
      difficulty: Object.freeze({
        tier: 2,
        label: 'MODERATE',
        gyroToleranceDeg: 18,
        windShiftRate: 1.0,
        windLullChance: 0.45,
        platformTorqueScale: 1.0,
        hazardDamage: 30,
      }),
      joltConfig: { baseInterval: 10.5, minInterval: 5.5, baseIntensity: 0.5 },
      gyroTarget: { outerDeg: 45, innerDeg: 315 },
      spawn: { x: 200, y: 825 },
      gears: [
        { x: 800, y: 450, radius: 180, teeth: 22, speed: 0.2, layer: 'back', metal: 'brass' },
        { x: 360, y: 310, radius: 112, teeth: 14, speed: -0.34, layer: 'back', metal: 'copper' },
        { x: 1240, y: 240, radius: 118, teeth: 14, speed: -0.3, layer: 'back', metal: 'iron' },
        { x: 800, y: 270, radius: 72, teeth: 10, speed: -0.52, layer: 'mid', metal: 'brass' },
      ],
      gyroscopes: [
        { x: 800, y: 270, radius: 118, speed: -0.38, accent: '#dbb05c' },
      ],
      platforms: [
        { x: 140, y: 650, w: 190, h: 36, metal: 'brass' },
        { x: 400, y: 535, w: 200, h: 36, metal: 'iron', gyroLinked: true, moveAxis: 'x', moveRange: 70, moveFreq: 0.95, phase: 0 },
        { x: 680, y: 420, w: 240, h: 36, metal: 'brass', gyroLinked: true },
        { x: 1280, y: 635, w: 190, h: 36, metal: 'copper', moveAxis: 'y', moveRange: 65, moveFreq: 1.05, phase: 0.6 },
        { x: 1020, y: 745, w: 200, h: 36, metal: 'brass' },
      ],
      pillars: [
        { x: 640, y: 710, w: 46, h: 143 },
        { x: 920, y: 710, w: 46, h: 143 },
      ],
      conveyors: [
        { x: 300, y: 770, w: 270, h: 34, dirX: -1, dirY: 0, speed: 175, gyroLinked: true },
        { x: 1010, y: 525, w: 255, h: 36, dirX: 1, dirY: 0, speed: 180, gyroLinked: true, stabilityReverse: true },
        { x: 150, y: 420, w: 200, h: 36, dirX: 1, dirY: 0, speed: 150, moveAxis: 'y', moveRange: 50, moveFreq: 1.05, phase: 0 },
      ],
      movingGears: [
        { x: 520, y: 690, radius: 44, teeth: 10, speed: -2.0, metal: 'brass', moveAxis: 'y', moveRange: 75, moveFreq: 1.3, phase: 0, overdrivePeriod: 6.2 },
        { x: 1380, y: 410, radius: 42, teeth: 10, speed: 1.9, metal: 'copper', moveAxis: 'y', moveRange: 65, moveFreq: 1.4, phase: 1.5, hazardous: true, overdrivePeriod: 6.0 },
      ],
      hazards: [
        { type: 'saw_pendulum', pivotX: 800, pivotY: 456, length: 145, radius: 30, maxAngle: 0.72, freq: 1.25, phase: 0.2 },
        { type: 'piston', x: 1080, y: 255, w: 56, h: 52, dirX: 0, dirY: 1, travel: 120, period: 5.6, warnDuration: 1.1, strikeDuration: 0.24, holdDuration: 0.48, retractDuration: 1.15, phase: 0.8 },
        { type: 'steam_jet', x: 440, y: 693, w: 44, h: 160, dirX: 0, dirY: -1, period: 5.5, warnDuration: 1.1, activeDuration: 1.4, phase: 2.0 },
      ],
      furnaces: [
        { x: 640, y: 80, w: 320, h: 32 },
      ],
      nodes: [
        { x: 220, y: 605, radius: 22 },
        { x: 800, y: 375, radius: 22 },
        { x: 1140, y: 480, radius: 22 },
        { x: 1120, y: 700, radius: 22 },
      ],
      vents: [
        { x: 460, y: 850, angle: -Math.PI / 2 },
        { x: 1140, y: 850, angle: -Math.PI / 2 },
      ],
    }),

    Object.freeze({
      id: 3,
      roman: 'III',
      name: 'Turbulent Winds',
      subtitle: 'Withstand fierce changing winds, jolts, and unstable decks using precise gyroscope balancing.',
      objectiveHint: 'Hold precise 13° gimbal alignment for 2s amidst turbulent winds & attune 4 Nodes.',
      objectives: Object.freeze([
        Object.freeze({
          id: 'precise_balance',
          type: 'holdPreciseBalance',
          label: 'Hold Precise Gyro Balance (13°)',
          target: 2,
        }),
        Object.freeze({
          id: 'attune_nodes',
          type: 'attuneNodes',
          label: 'Attune Aether Nodes',
          target: 4,
        }),
      ]),
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#4de8e0',
      glowColor: 'rgba(77, 232, 224, 0.17)',
      windMaxStrength: 0.85,
      difficulty: Object.freeze({
        tier: 3,
        label: 'TURBULENT',
        gyroToleranceDeg: 13,
        windShiftRate: 1.45,
        windLullChance: 0.32,
        platformTorqueScale: 1.18,
        hazardDamage: 34,
      }),
      joltConfig: { baseInterval: 7.8, minInterval: 3.8, baseIntensity: 0.7 },
      gyroTarget: { outerDeg: 90, innerDeg: 270 },
      spawn: { x: 800, y: 825 },
      gears: [
        { x: 340, y: 240, radius: 122, teeth: 16, speed: 0.34, layer: 'back', metal: 'iron' },
        { x: 1260, y: 240, radius: 122, teeth: 16, speed: -0.34, layer: 'back', metal: 'iron' },
        { x: 340, y: 660, radius: 122, teeth: 16, speed: -0.34, layer: 'back', metal: 'copper' },
        { x: 1260, y: 660, radius: 122, teeth: 16, speed: 0.34, layer: 'back', metal: 'copper' },
      ],
      gyroscopes: [
        { x: 800, y: 460, radius: 105, speed: 0.55, accent: '#4de8e0' },
        { x: 220, y: 270, radius: 75, speed: -0.45, accent: '#4de8e0' },
        { x: 1380, y: 270, radius: 75, speed: -0.45, accent: '#4de8e0' },
      ],
      platforms: [
        { x: 680, y: 730, w: 240, h: 36, metal: 'copper' },
        { x: 360, y: 615, w: 210, h: 36, metal: 'brass', gyroLinked: true, unstable: true },
        { x: 1030, y: 615, w: 210, h: 36, metal: 'brass', gyroLinked: true, unstable: true },
        { x: 420, y: 380, w: 210, h: 36, metal: 'copper', gyroLinked: true, moveAxis: 'x', moveRange: 55, moveFreq: 0.9, phase: 0 },
        { x: 970, y: 380, w: 210, h: 36, metal: 'copper', gyroLinked: true, moveAxis: 'x', moveRange: 55, moveFreq: 0.9, phase: 3.14 },
        { x: 690, y: 265, w: 220, h: 36, metal: 'iron', gyroLinked: true, unstable: true },
      ],
      pillars: [
        { x: 250, y: 740, w: 44, h: 113 },
        { x: 1306, y: 740, w: 44, h: 113 },
      ],
      conveyors: [
        { x: 140, y: 500, w: 240, h: 36, dirX: -1, dirY: 0, speed: 185, gyroLinked: true },
        { x: 1220, y: 500, w: 240, h: 36, dirX: 1, dirY: 0, speed: 185, gyroLinked: true },
        { x: 700, y: 175, w: 200, h: 36, dirX: 1, dirY: 0, speed: 170, autoReverse: true, reversePeriod: 5.0 },
      ],
      movingGears: [
        { x: 625, y: 500, radius: 40, teeth: 10, speed: 2.1, metal: 'copper', moveAxis: 'y', moveRange: 80, moveFreq: 1.35, phase: 0, hazardous: true, overdrivePeriod: 5.5 },
        { x: 975, y: 500, radius: 40, teeth: 10, speed: -2.1, metal: 'copper', moveAxis: 'y', moveRange: 80, moveFreq: 1.35, phase: 3.14, hazardous: true, overdrivePeriod: 5.5 },
      ],
      hazards: [
        { type: 'steam_jet', x: 560, y: 693, w: 46, h: 160, dirX: 0, dirY: -1, period: 5.2, warnDuration: 1.0, activeDuration: 1.45, phase: 0.3 },
        { type: 'steam_jet', x: 1000, y: 693, w: 46, h: 160, dirX: 0, dirY: -1, period: 5.2, warnDuration: 1.0, activeDuration: 1.45, phase: 2.7 },
        { type: 'piston', x: 420, y: 185, w: 54, h: 52, dirX: 0, dirY: 1, travel: 115, period: 5.2, warnDuration: 1.0, strikeDuration: 0.22, holdDuration: 0.45, retractDuration: 1.05, phase: 0 },
        { type: 'piston', x: 1126, y: 185, w: 54, h: 52, dirX: 0, dirY: 1, travel: 115, period: 5.2, warnDuration: 1.0, strikeDuration: 0.22, holdDuration: 0.45, retractDuration: 1.05, phase: 2.6 },
      ],
      furnaces: [
        { x: 700, y: 76, w: 200, h: 28 },
      ],
      nodes: [
        { x: 200, y: 455, radius: 22 },
        { x: 1400, y: 455, radius: 22 },
        { x: 520, y: 335, radius: 22 },
        { x: 1080, y: 335, radius: 22 },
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
      name: 'The Unstable Forge',
      subtitle: 'Combine conveyor reversals, wind lulls, complex platform balancing, and forge hazards.',
      objectiveHint: 'Reverse conveyors 2x, steady the core during a Calm Lull, and attune 5 Nodes.',
      objectives: Object.freeze([
        Object.freeze({
          id: 'reverse_conveyors',
          type: 'triggerReversal',
          label: 'Reverse Forge Conveyors (3x Gyro)',
          target: 2,
        }),
        Object.freeze({
          id: 'lull_stabilize',
          type: 'lullStabilize',
          label: 'Stabilize Core During Calm Lull',
          target: 1,
        }),
        Object.freeze({
          id: 'attune_nodes',
          type: 'attuneNodes',
          label: 'Attune Aether Nodes',
          target: 5,
        }),
      ]),
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#e87846',
      glowColor: 'rgba(232, 120, 70, 0.18)',
      windMaxStrength: 0.92,
      difficulty: Object.freeze({
        tier: 4,
        label: 'VOLATILE',
        gyroToleranceDeg: 12,
        windShiftRate: 1.35,
        windLullChance: 0.65,
        platformTorqueScale: 1.32,
        hazardDamage: 40,
      }),
      joltConfig: { baseInterval: 7.2, minInterval: 3.4, baseIntensity: 0.8 },
      gyroTarget: { outerDeg: 135, innerDeg: 45 },
      spawn: { x: 160, y: 825 },
      gears: [
        { x: 540, y: 450, radius: 155, teeth: 18, speed: 0.28, layer: 'back', metal: 'copper' },
        { x: 800, y: 240, radius: 110, teeth: 14, speed: -0.42, layer: 'back', metal: 'brass' },
        { x: 1180, y: 450, radius: 155, teeth: 18, speed: 0.28, layer: 'back', metal: 'copper' },
        { x: 800, y: 660, radius: 110, teeth: 14, speed: -0.42, layer: 'mid', metal: 'iron' },
      ],
      gyroscopes: [
        { x: 540, y: 420, radius: 92, speed: 0.45, accent: '#e87846' },
        { x: 1180, y: 560, radius: 92, speed: -0.45, accent: '#e87846' },
      ],
      platforms: [
        { x: 250, y: 735, w: 200, h: 36, metal: 'iron' },
        { x: 850, y: 515, w: 205, h: 36, metal: 'copper', gyroLinked: true, unstable: true, moveAxis: 'y', moveRange: 38, moveFreq: 1.0, phase: 0 },
        { x: 1150, y: 405, w: 230, h: 36, metal: 'brass', gyroLinked: true, unstable: true },
        { x: 500, y: 210, w: 225, h: 36, metal: 'brass', gyroLinked: true },
        { x: 1180, y: 730, w: 210, h: 36, metal: 'iron', gyroLinked: true, unstable: true },
      ],
      pillars: [
        { x: 1020, y: 710, w: 46, h: 143 },
      ],
      conveyors: [
        { x: 540, y: 625, w: 235, h: 36, dirX: -1, dirY: 0, speed: 200, gyroLinked: true },
        { x: 835, y: 295, w: 235, h: 36, dirX: 1, dirY: 0, speed: 200, gyroLinked: true, stabilityReverse: true },
        { x: 130, y: 515, w: 205, h: 36, dirX: 1, dirY: 0, speed: 170, moveAxis: 'y', moveRange: 65, moveFreq: 1.15, phase: 0, autoReverse: true, reversePeriod: 5.0 },
      ],
      movingGears: [
        { x: 780, y: 800, radius: 48, teeth: 10, speed: 2.0, metal: 'brass', moveAxis: 'x', moveRange: 120, moveFreq: 1.3, phase: 0, hazardous: true, overdrivePeriod: 5.0 },
        { x: 780, y: 175, radius: 40, teeth: 10, speed: -2.2, metal: 'copper', moveAxis: 'y', moveRange: 55, moveFreq: 1.5, phase: 1.0, hazardous: true, overdrivePeriod: 4.8 },
      ],
      hazards: [
        { type: 'saw_pendulum', pivotX: 660, pivotY: 360, length: 150, radius: 32, maxAngle: 0.78, freq: 1.4, phase: 0 },
        { type: 'piston', x: 410, y: 465, w: 54, h: 52, dirX: 0, dirY: 1, travel: 115, period: 4.9, warnDuration: 0.95, strikeDuration: 0.22, holdDuration: 0.45, retractDuration: 1.0, phase: 0.5 },
        { type: 'steam_jet', x: 520, y: 693, w: 46, h: 160, dirX: 0, dirY: -1, period: 4.8, warnDuration: 0.95, activeDuration: 1.5, phase: 1.1 },
        { type: 'steam_jet', x: 1320, y: 693, w: 46, h: 160, dirX: 0, dirY: -1, period: 4.8, warnDuration: 0.95, activeDuration: 1.5, phase: 2.9 },
      ],
      furnaces: [
        { x: 220, y: 78, w: 220, h: 30 },
        { x: 1120, y: 78, w: 220, h: 30 },
      ],
      nodes: [
        { x: 365, y: 690, radius: 21 },
        { x: 965, y: 470, radius: 21 },
        { x: 1270, y: 360, radius: 21 },
        { x: 940, y: 250, radius: 21 },
        { x: 615, y: 165, radius: 21 },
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
      name: 'The Grand Gyro',
      subtitle: 'Master every forge system across two stages and hold the Grand Gyro in harmonic stability.',
      objectiveHint: 'Stage 1: Reverse conveyors & attune 5 Nodes. Stage 2: Hold Grand Gyro Stability!',
      objectives: Object.freeze([
        Object.freeze({
          id: 'reverse_conveyors',
          type: 'triggerReversal',
          label: 'S1: Reverse Conveyors (3x Gyro)',
          target: 2,
          stage: 1,
        }),
        Object.freeze({
          id: 'attune_nodes',
          type: 'attuneNodes',
          label: 'S1: Attune All Aether Nodes',
          target: 5,
          stage: 1,
        }),
        Object.freeze({
          id: 'final_stability',
          type: 'finalStabilityHold',
          label: 'S2: Hold Grand Gyro Stability',
          target: 4,
          stage: 2,
        }),
      ]),
      worldWidth: WORLD_W,
      worldHeight: WORLD_H,
      accentColor: '#7cf5ea',
      glowColor: 'rgba(124, 245, 234, 0.18)',
      windMaxStrength: 0.96,
      difficulty: Object.freeze({
        tier: 5,
        label: 'APEX',
        gyroToleranceDeg: 11,
        windShiftRate: 1.5,
        windLullChance: 0.35,
        platformTorqueScale: 1.38,
        hazardDamage: 42,
      }),
      joltConfig: { baseInterval: 7.2, minInterval: 3.6, baseIntensity: 0.85 },
      gyroTarget: { outerDeg: 180, innerDeg: 0 },
      spawn: { x: 800, y: 825 },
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
        { x: 120, y: 620, w: 200, h: 36, metal: 'copper' },
        { x: 1280, y: 620, w: 200, h: 36, metal: 'copper' },
        { x: 410, y: 505, w: 210, h: 36, metal: 'brass', gyroLinked: true, unstable: true },
        { x: 980, y: 505, w: 210, h: 36, metal: 'brass', gyroLinked: true, unstable: true },
        { x: 240, y: 390, w: 200, h: 36, metal: 'iron' },
        { x: 1160, y: 390, w: 200, h: 36, metal: 'iron' },
        { x: 540, y: 280, w: 190, h: 36, metal: 'brass', gyroLinked: true, unstable: true },
        { x: 870, y: 280, w: 190, h: 36, metal: 'brass', gyroLinked: true, unstable: true },
        { x: 690, y: 175, w: 220, h: 36, metal: 'copper' },
      ],
      pillars: [
        { x: 580, y: 740, w: 42, h: 113 },
        { x: 978, y: 740, w: 42, h: 113 },
      ],
      conveyors: [
        { x: 280, y: 740, w: 240, h: 36, dirX: -1, dirY: 0, speed: 195, gyroLinked: true, stabilityReverse: true },
        { x: 1080, y: 740, w: 240, h: 36, dirX: 1, dirY: 0, speed: 195, gyroLinked: true, stabilityReverse: true },
        { x: 690, y: 625, w: 220, h: 36, dirX: 1, dirY: 0, speed: 180, moveAxis: 'x', moveRange: 90, moveFreq: 1.15, phase: 0, autoReverse: true, reversePeriod: 4.8 },
      ],
      movingGears: [
        { x: 430, y: 650, radius: 44, teeth: 10, speed: 2.2, metal: 'brass', moveAxis: 'x', moveRange: 65, moveFreq: 1.4, phase: 0, hazardous: true, overdrivePeriod: 4.6 },
        { x: 1170, y: 650, radius: 44, teeth: 10, speed: -2.2, metal: 'brass', moveAxis: 'x', moveRange: 65, moveFreq: 1.4, phase: 3.14, hazardous: true, overdrivePeriod: 4.6 },
        { x: 800, y: 400, radius: 52, teeth: 12, speed: -2.4, metal: 'copper', moveAxis: 'x', moveRange: 140, moveFreq: 1.25, phase: 0, hazardous: true, overdrivePeriod: 4.4 },
      ],
      hazards: [
        { type: 'saw_pendulum', pivotX: 440, pivotY: 135, length: 135, radius: 30, maxAngle: 0.68, freq: 1.5, phase: 0 },
        { type: 'saw_pendulum', pivotX: 1160, pivotY: 135, length: 135, radius: 30, maxAngle: 0.68, freq: 1.5, phase: 3.14 },
        { type: 'piston', x: 645, y: 318, w: 52, h: 50, dirX: 0, dirY: 1, travel: 120, period: 4.6, warnDuration: 0.9, strikeDuration: 0.2, holdDuration: 0.45, retractDuration: 0.95, phase: 0.4 },
        { type: 'piston', x: 903, y: 318, w: 52, h: 50, dirX: 0, dirY: 1, travel: 120, period: 4.6, warnDuration: 0.9, strikeDuration: 0.2, holdDuration: 0.45, retractDuration: 0.95, phase: 2.5 },
        { type: 'steam_jet', x: 110, y: 693, w: 46, h: 160, dirX: 0, dirY: -1, period: 4.5, warnDuration: 0.9, activeDuration: 1.5, phase: 0.2 },
        { type: 'steam_jet', x: 1444, y: 693, w: 46, h: 160, dirX: 0, dirY: -1, period: 4.5, warnDuration: 0.9, activeDuration: 1.5, phase: 2.2 },
      ],
      furnaces: [
        { x: 400, y: 78, w: 220, h: 28 },
        { x: 980, y: 78, w: 220, h: 28 },
      ],
      nodes: [
        { x: 210, y: 575, radius: 22 },
        { x: 1390, y: 575, radius: 22 },
        { x: 330, y: 345, radius: 22 },
        { x: 1270, y: 345, radius: 22 },
        { x: 800, y: 130, radius: 22 },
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
