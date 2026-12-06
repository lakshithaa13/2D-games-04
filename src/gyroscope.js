/**
 * GYROFORGE — Momentum-Crank Gyroscope Mechanics & Platform Stability System
 */
(function initGyroscope(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class GyroscopeMechanism {
    constructor() {
      this.outerInertia = 1.8;
      this.innerInertia = 0.95;
      this.crankTorque = 11.5;
      this.trimTorque = 7.5;
      this.outerDrag = 0.14;
      this.innerDrag = 0.22;
      this.couplingStiffness = 1.6;
      this.maxAngularVelocity = 8.5;

      this.reset();
    }

    reset() {
      this.outerAngle = 0;
      this.innerAngle = Math.PI * 0.25;
      this.crankAngle = 0;

      // Start with healthy initial gyroscopic momentum
      this.outerVelocity = 3.5;
      this.innerVelocity = -3.8;
      this.stability = 0.9;
      this.precessionTilt = 0;
      this.isCranking = false;
      this.crankDirection = 0;
      this.crankTickAccumulator = 0;
    }

    /**
     * Applies a mechanical shock/perturbation (e.g. gear collision or hard drop).
     * @param {number} amount 0..0.3
     */
    perturb(amount) {
      const clamped = Math.max(0, Math.min(0.3, amount));
      this.stability = Math.max(0.08, this.stability - clamped);
      this.innerVelocity *= 1 - clamped * 0.45;
    }

    /**
     * Updates gyroscope rotational inertia, momentum transfer, and stability.
     * @param {number} crankInput -1 (Q), 0, or +1 (E)
     * @param {number} trimInput -1 (Z), 0, or +1 (C)
     * @param {number} dt
     * @returns {{ crankTicked: boolean }}
     */
    update(crankInput, trimInput, dt) {
      this.isCranking = crankInput !== 0 || trimInput !== 0;
      this.crankDirection = crankInput;

      // Outer ring rotational inertia & viscous bearing drag
      const outerTorque = crankInput * this.crankTorque - this.outerVelocity * this.outerDrag;
      const outerAccel = outerTorque / this.outerInertia;
      this.outerVelocity = Math.max(
        -this.maxAngularVelocity,
        Math.min(this.maxAngularVelocity, this.outerVelocity + outerAccel * dt)
      );

      // Inner ring coupled counter-precession + manual trim
      const targetInnerVel = -this.outerVelocity * 1.15;
      const coupling = (targetInnerVel - this.innerVelocity) * this.couplingStiffness;
      const innerTorque =
        coupling + trimInput * this.trimTorque - this.innerVelocity * this.innerDrag;
      const innerAccel = innerTorque / this.innerInertia;
      this.innerVelocity = Math.max(
        -this.maxAngularVelocity * 1.25,
        Math.min(this.maxAngularVelocity * 1.25, this.innerVelocity + innerAccel * dt)
      );

      this.outerAngle += this.outerVelocity * dt;
      this.innerAngle += this.innerVelocity * dt;
      this.crankAngle += (crankInput * 5.4 + this.outerVelocity * 0.65) * dt;

      // Angular momentum determines gyroscopic stability (0..1)
      const effectiveMomentum =
        Math.abs(this.outerVelocity) * 0.78 + Math.abs(this.innerVelocity) * 0.28;
      const targetStability = Math.max(
        0.1,
        Math.min(1, 0.12 + 0.88 * Math.min(1, effectiveMomentum / 3.85))
      );

      const rate = crankInput !== 0 || trimInput !== 0 ? 3.4 : 1.8;
      this.stability += (targetStability - this.stability) * (1 - Math.exp(-rate * dt));

      // Precession wobble increases when stability drops
      this.precessionTilt = (1 - this.stability) * 0.42;

      let crankTicked = false;
      if (crankInput !== 0) {
        this.crankTickAccumulator += Math.abs(this.crankAngle * 0.08 + crankInput * dt * 4.5);
        if (this.crankTickAccumulator >= 0.85) {
          this.crankTickAccumulator = 0;
          crankTicked = true;
        }
      } else {
        this.crankTickAccumulator = 0;
      }

      return { crankTicked };
    }

    /**
     * Updates platform positions based on current gyroscope stability.
     * Gyro-linked platforms remain level when stable and sag/oscillate when unstable.
     */
    updatePlatforms(platforms, time, dt) {
      if (!platforms || dt <= 0) return;

      const factor = this.stability < 0.7 ? (0.7 - this.stability) / 0.7 : 0;

      for (let i = 0; i < platforms.length; i += 1) {
        const plat = platforms[i];
        const prevX = plat.x;
        const prevY = plat.y;

        if (plat.gyroLinked) {
          const sag = factor * factor * 34;
          const swayY = Math.sin(time * (4.2 + factor * 5.0) + i * 1.7) * factor * 10;
          const swayX = Math.cos(time * (3.0 + factor * 4.0) + i * 2.3) * factor * 8;

          const targetX = plat.baseX + swayX;
          const targetY = plat.baseY + sag + swayY;
          const spring = 1 - Math.exp(-8.5 * dt);

          plat.x += (targetX - plat.x) * spring;
          plat.y += (targetY - plat.y) * spring;
          plat.stabilityRatio = this.stability;
        } else {
          plat.stabilityRatio = 1;
        }

        plat.vx = (plat.x - prevX) / dt;
        plat.vy = (plat.y - prevY) / dt;
      }
    }

    getStabilityPercent() {
      return Math.round(this.stability * 100);
    }

    getStatusLabel() {
      if (this.stability >= 0.65) return 'STABLE';
      if (this.stability >= 0.35) return 'CAUTION';
      return 'UNSTABLE';
    }

    getStateSnapshot() {
      return {
        outerAngle: this.outerAngle,
        innerAngle: this.innerAngle,
        crankAngle: this.crankAngle,
        outerVelocity: this.outerVelocity,
        innerVelocity: this.innerVelocity,
        stability: this.stability,
        stabilityPercent: this.getStabilityPercent(),
        statusLabel: this.getStatusLabel(),
        precessionTilt: this.precessionTilt,
        isCranking: this.isCranking,
        crankDirection: this.crankDirection,
      };
    }
  }

  GYROFORGE.GyroscopeMechanism = GyroscopeMechanism;
})(window);
