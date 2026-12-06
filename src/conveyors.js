/**
 * GYROFORGE — Interactive Moving & Reversing Conveyor Belt System
 */
(function initConveyors(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  const ADJACENT_GYRO_RADIUS = 580;

  class ConveyorSystem {
    /**
     * Clones level conveyor definitions with live belt, gear, motion, and
     * gyroscope adjacency state.
     * @param {Object[]} rawConveyors
     * @param {Object[]} [gyroscopes=[]]
     * @returns {Object[]}
     */
    createConveyors(rawConveyors = [], gyroscopes = []) {
      let nearestIndex = -1;
      let nearestDist = Infinity;

      const list = rawConveyors.map((c, index) => {
        const cx = c.x + c.w * 0.5;
        const cy = c.y + c.h * 0.5;
        let minDist = Infinity;

        for (let g = 0; g < gyroscopes.length; g += 1) {
          const d = Math.hypot(cx - gyroscopes[g].x, cy - gyroscopes[g].y);
          if (d < minDist) minDist = d;
        }

        if (minDist < nearestDist) {
          nearestDist = minDist;
          nearestIndex = index;
        }

        const gyroAdjacent =
          typeof c.gyroAdjacent === 'boolean'
            ? c.gyroAdjacent
            : minDist <= ADJACENT_GYRO_RADIUS;

        return {
          ...c,
          id: 1000 + index,
          baseX: c.x,
          baseY: c.y,
          vx: 0,
          vy: 0,
          dirX: c.dirX >= 0 ? 1 : -1,
          effectiveDirX: c.dirX >= 0 ? 1 : -1,
          effectiveSpeed: c.speed || 175,
          beltOffset: 0,
          gearAngle: 0,
          tiltAngle: 0,
          stabilityRatio: 1,
          isSurging: false,
          gyroAdjacent,
          reversalFlashTimer: 0,
          reversalDuration: 0.8,
          reverseTimer: c.reversePeriod || 5.5,
        };
      });

      // Guarantee at least one adjacent conveyor if any conveyors exist
      if (list.length > 0 && !list.some((c) => c.gyroAdjacent) && nearestIndex >= 0) {
        list[nearestIndex].gyroAdjacent = true;
      }

      return list;
    }

    /**
     * Reverses all gyroscope-adjacent conveyors cleanly and triggers smooth
     * reversal animation timers.
     * @param {Object[]} conveyors
     * @returns {Object[]} Reversed conveyors
     */
    reverseAdjacentConveyors(conveyors) {
      if (!conveyors) return [];
      const reversed = [];

      for (let i = 0; i < conveyors.length; i += 1) {
        const conv = conveyors[i];
        if (!conv.gyroAdjacent) continue;

        conv.dirX = conv.dirX >= 0 ? -1 : 1;
        conv.reversalFlashTimer = conv.reversalDuration;
        if (conv.autoReverse) {
          conv.reverseTimer = conv.reversePeriod || 5.5;
        }
        reversed.push(conv);
      }

      return reversed;
    }

    /**
     * Updates moving conveyor platform positions, forward/reverse belt cycles,
     * stability-coupled surges/reversals, and animated belt/gear offsets.
     *
     * @param {Object[]} conveyors
     * @param {Object} gyroSnapshot
     * @param {number} time
     * @param {number} dt
     */
    update(conveyors, gyroSnapshot, time, dt) {
      if (!conveyors || dt <= 0) return;

      const stability = gyroSnapshot ? gyroSnapshot.stability : 1;
      const instability = Math.max(0, 1 - stability);

      for (let i = 0; i < conveyors.length; i += 1) {
        const conv = conveyors[i];
        const prevX = conv.x;
        const prevY = conv.y;

        if (conv.reversalFlashTimer > 0) {
          conv.reversalFlashTimer = Math.max(0, conv.reversalFlashTimer - dt);
        }

        // 1. Moving Conveyor Platform translation along rail
        if (conv.moveRange > 0) {
          const freq = (conv.moveFreq || 1.0) * (1 + instability * 0.25);
          const offset = Math.sin(time * freq + (conv.phase || 0)) * conv.moveRange;
          conv.x = conv.moveAxis === 'x' ? conv.baseX + offset : conv.baseX;
          conv.y = conv.moveAxis === 'y' ? conv.baseY + offset : conv.baseY;
        }

        conv.vx = (conv.x - prevX) / dt;
        conv.vy = (conv.y - prevY) / dt;

        // 2. Forward & Reverse belt direction logic (periodic + 3rd-activation reversal + stability parity)
        if (conv.autoReverse) {
          conv.reverseTimer -= dt;
          if (conv.reverseTimer <= 0) {
            conv.reverseTimer = conv.reversePeriod || 5.5;
            conv.dirX = -conv.dirX;
            conv.reversalFlashTimer = conv.reversalDuration * 0.7;
          }
        }

        const stabilityFlip = conv.stabilityReverse && stability < 0.5 ? -1 : 1;
        const targetDir = (conv.dirX >= 0 ? 1 : -1) * stabilityFlip;

        // Smoothly decelerate through 0 and ramp up in the reversed direction
        const speedMultiplier = conv.gyroLinked
          ? 1 + instability * 0.75
          : 1 + instability * 0.35;
        const targetVel = targetDir * (conv.speed || 175) * speedMultiplier;
        const currentVel = conv.effectiveDirX * conv.effectiveSpeed;
        const nextVel = currentVel + (targetVel - currentVel) * (1 - Math.exp(-6.2 * dt));

        conv.effectiveDirX = nextVel >= 0 ? 1 : -1;
        conv.effectiveSpeed = Math.abs(nextVel);

        // Integrate belt texture offset & mechanical drive gear angle
        conv.beltOffset += nextVel * 0.42 * dt;
        conv.gearAngle += (nextVel / 18) * dt;

        // Stability-coupled subtle tilt on gyro-linked conveyors
        if (conv.gyroLinked && stability < 0.65) {
          const sway = Math.sin(time * 3.0 + i * 1.4) * (0.65 - stability) * 0.14;
          conv.tiltAngle += (sway - conv.tiltAngle) * (1 - Math.exp(-6 * dt));
        } else {
          conv.tiltAngle += (0 - conv.tiltAngle) * (1 - Math.exp(-8 * dt));
        }

        conv.stabilityRatio = stability;
        conv.isSurging = stability < 0.5;
      }
    }
  }

  GYROFORGE.ConveyorSystem = ConveyorSystem;
})(window);
