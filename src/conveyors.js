/**
 * GYROFORGE — Interactive Moving & Reversing Conveyor Belt System
 */
(function initConveyors(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class ConveyorSystem {
    /**
     * Clones level conveyor definitions with live belt, gear, and motion state.
     * @param {Object[]} rawConveyors
     * @returns {Object[]}
     */
    createConveyors(rawConveyors = []) {
      return rawConveyors.map((c, index) => ({
        ...c,
        id: 1000 + index,
        baseX: c.x,
        baseY: c.y,
        vx: 0,
        vy: 0,
        effectiveDirX: c.dirX >= 0 ? 1 : -1,
        effectiveSpeed: c.speed || 175,
        beltOffset: 0,
        gearAngle: 0,
        tiltAngle: 0,
        stabilityRatio: 1,
        isSurging: false,
        reverseTimer: c.reversePeriod || 5.5,
      }));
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

        // 1. Moving Conveyor Platform translation along rail
        if (conv.moveRange > 0) {
          const freq = (conv.moveFreq || 1.0) * (1 + instability * 0.25);
          const offset = Math.sin(time * freq + (conv.phase || 0)) * conv.moveRange;
          conv.x = conv.moveAxis === 'x' ? conv.baseX + offset : conv.baseX;
          conv.y = conv.moveAxis === 'y' ? conv.baseY + offset : conv.baseY;
        }

        conv.vx = (conv.x - prevX) / dt;
        conv.vy = (conv.y - prevY) / dt;

        // 2. Forward & Reverse belt direction logic (periodic or stability-driven)
        let targetDir = conv.dirX >= 0 ? 1 : -1;

        if (conv.autoReverse) {
          conv.reverseTimer -= dt;
          if (conv.reverseTimer <= 0) {
            conv.reverseTimer = conv.reversePeriod || 5.5;
            conv.dirX = -conv.dirX;
          }
          targetDir = conv.dirX >= 0 ? 1 : -1;
        }

        if (conv.stabilityReverse && stability < 0.5) {
          targetDir = -targetDir;
        }

        // Smoothly ramp belt velocity so reversals feel natural
        const speedMultiplier = conv.gyroLinked
          ? 1 + instability * 0.75
          : 1 + instability * 0.35;
        const targetVel = targetDir * (conv.speed || 175) * speedMultiplier;
        const currentVel = conv.effectiveDirX * conv.effectiveSpeed;
        const nextVel = currentVel + (targetVel - currentVel) * (1 - Math.exp(-6.5 * dt));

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
