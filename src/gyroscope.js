/**
 * GYROFORGE — Momentum-Crank Gyroscope & Independent Gimbal Ring Control
 */
(function initGyroscope(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  function normalizeDeg(rad) {
    const deg = Math.round((rad * 180) / Math.PI);
    return ((deg % 360) + 360) % 360;
  }

  function angularDiffDeg(a, b) {
    const diff = Math.abs(a - b) % 360;
    return diff > 180 ? 360 - diff : diff;
  }

  class GyroscopeMechanism {
    constructor() {
      this.outerInertia = 1.65;
      this.innerInertia = 1.15;
      this.outerTorque = 12.0;
      this.innerTorque = 10.5;
      this.outerDrag = 1.15;
      this.innerDrag = 1.35;
      this.maxAngularVelocity = 7.5;
      this.alignmentToleranceDeg = 18;

      this.targetOuterDeg = 0;
      this.targetInnerDeg = 90;

      this.reset();
    }

    setTargetOrientation(outerDeg = 0, innerDeg = 90) {
      this.targetOuterDeg = ((outerDeg % 360) + 360) % 360;
      this.targetInnerDeg = ((innerDeg % 360) + 360) % 360;
    }

    setToleranceDeg(deg = 18) {
      this.alignmentToleranceDeg = Math.max(8, Math.min(28, deg));
    }

    reset() {
      this.outerAngle = (this.targetOuterDeg * Math.PI) / 180 - 0.55;
      this.innerAngle = (this.targetInnerDeg * Math.PI) / 180 + 0.65;
      this.crankAngle = 0;

      // Start with gentle momentum near target so platforms begin stable
      this.outerVelocity = 1.4;
      this.innerVelocity = -1.6;
      this.stability = 0.85;
      this.precessionTilt = 0;
      this.isCranking = false;
      this.outerAligned = false;
      this.innerAligned = false;
      this.bothAligned = false;
      this.impactFlashTimer = 0;
      this.activationCount = 0;
      this.reversalNoticeTimer = 0;
      this.crankTickAccumulator = 0;
    }

    /**
     * Registers a discrete gyroscope activation and reports whether the 3rd-activation
     * conveyor reversal threshold was reached.
     * @returns {{ activationCount: number, cycleStep: number, shouldReverse: boolean }}
     */
    registerActivation() {
      this.activationCount += 1;
      const mod = this.activationCount % 3;
      const shouldReverse = mod === 0;
      if (shouldReverse) {
        this.reversalNoticeTimer = 1.1;
      }
      return {
        activationCount: this.activationCount,
        cycleStep: shouldReverse ? 3 : mod,
        shouldReverse,
      };
    }

    /**
     * Applies a mechanical shock/perturbation (e.g. moving gear impact).
     * @param {number} amount 0..0.3
     */
    perturb(amount) {
      const clamped = Math.max(0, Math.min(0.3, amount));
      this.stability = Math.max(0.1, this.stability - clamped);
      this.outerVelocity += (Math.random() > 0.5 ? 1 : -1) * clamped * 3.2;
      this.innerVelocity += (Math.random() > 0.5 ? -1 : 1) * clamped * 3.6;
    }

    /**
     * Applies a directional external jolt impact to both gimbal rings and stability.
     * @param {number} direction -1 or +1
     * @param {number} intensity 0..1
     */
    applyExternalImpact(direction, intensity) {
      const dir = direction >= 0 ? 1 : -1;
      const str = Math.max(0.2, Math.min(1, intensity));
      this.outerVelocity = Math.max(
        -this.maxAngularVelocity,
        Math.min(this.maxAngularVelocity, this.outerVelocity + dir * (1.8 + str * 2.4))
      );
      this.innerVelocity = Math.max(
        -this.maxAngularVelocity,
        Math.min(this.maxAngularVelocity, this.innerVelocity - dir * (2.1 + str * 2.6))
      );
      this.stability = Math.max(0.1, this.stability - (0.12 + str * 0.16));
      this.impactFlashTimer = 0.42;
    }

    /**
     * Updates independent outer & inner gimbal ring rotation, momentum,
     * gradual deceleration, wind torque, gyroscope orientation, alignment, and stability.
     *
     * @param {number} outerInput -1 (Q/U), 0, or +1 (E/O)
     * @param {number} innerInput -1 (Z/J), 0, or +1 (C/L)
     * @param {number} dt
     * @param {number} [windForce=0] Signed wind force in [-1, +1]
     * @param {number} [lullFactor=0] Calm lull factor in [0, 1]
     * @returns {{ crankTicked: boolean, justAligned: boolean }}
     */
    update(outerInput, innerInput, dt, windForce = 0, lullFactor = 0) {
      this.isCranking = outerInput !== 0 || innerInput !== 0;
      if (this.impactFlashTimer > 0) {
        this.impactFlashTimer = Math.max(0, this.impactFlashTimer - dt);
      }
      if (this.reversalNoticeTimer > 0) {
        this.reversalNoticeTimer = Math.max(0, this.reversalNoticeTimer - dt);
      }

      // Independent momentum-based rotation, gradual deceleration & aerodynamic wind torque
      const outerWindTorque = windForce * 1.45;
      const outerNetTorque =
        outerInput * this.outerTorque + outerWindTorque - this.outerVelocity * this.outerDrag;
      const outerAccel = outerNetTorque / this.outerInertia;
      this.outerVelocity = Math.max(
        -this.maxAngularVelocity,
        Math.min(this.maxAngularVelocity, this.outerVelocity + outerAccel * dt)
      );
      if (outerInput === 0 && Math.abs(windForce) < 0.05 && Math.abs(this.outerVelocity) < 0.01) {
        this.outerVelocity = 0;
      }

      // Independent momentum-based rotation, gradual deceleration & cross-baffle wind torque
      const innerWindTorque = -windForce * 0.85;
      const innerNetTorque =
        innerInput * this.innerTorque + innerWindTorque - this.innerVelocity * this.innerDrag;
      const innerAccel = innerNetTorque / this.innerInertia;
      this.innerVelocity = Math.max(
        -this.maxAngularVelocity,
        Math.min(this.maxAngularVelocity, this.innerVelocity + innerAccel * dt)
      );
      if (innerInput === 0 && Math.abs(windForce) < 0.05 && Math.abs(this.innerVelocity) < 0.01) {
        this.innerVelocity = 0;
      }

      this.outerAngle += this.outerVelocity * dt;
      this.innerAngle += this.innerVelocity * dt;
      this.crankAngle += (outerInput * 5.2 + innerInput * 3.6 + (this.outerVelocity - this.innerVelocity) * 0.4) * dt;

      // Check ring alignment against chamber target orientation
      const outerDeg = normalizeDeg(this.outerAngle);
      const innerDeg = normalizeDeg(this.innerAngle);
      const outerDiff = angularDiffDeg(outerDeg, this.targetOuterDeg);
      const innerDiff = angularDiffDeg(innerDeg, this.targetInnerDeg);

      const wasBothAligned = this.bothAligned;
      this.outerAligned = outerDiff <= this.alignmentToleranceDeg;
      this.innerAligned = innerDiff <= this.alignmentToleranceDeg;
      this.bothAligned = this.outerAligned && this.innerAligned;

      const justAligned = !wasBothAligned && this.bothAligned;

      // Combine rotational momentum + alignment accuracy + calm-lull recovery into stability
      const momentumScore = Math.min(
        1,
        (Math.abs(this.outerVelocity) + Math.abs(this.innerVelocity)) / 4.0
      );
      const outerAlignScore = Math.max(0, 1 - outerDiff / 110);
      const innerAlignScore = Math.max(0, 1 - innerDiff / 110);
      const alignScore = (outerAlignScore + innerAlignScore) * 0.5;
      const lullCalmBonus = lullFactor * 0.08;

      const targetStability = this.bothAligned
        ? 1
        : Math.max(
            0.14,
            Math.min(1, 0.16 + 0.44 * momentumScore + 0.4 * alignScore + lullCalmBonus)
          );

      const stabRate = this.bothAligned ? 5.0 : this.isCranking ? 3.2 : 1.5;
      this.stability += (targetStability - this.stability) * (1 - Math.exp(-stabRate * dt));

      // Precession tilt reflects instability & ring offset
      this.precessionTilt = (1 - this.stability) * 0.44;

      let crankTicked = false;
      if (this.isCranking) {
        this.crankTickAccumulator +=
          (Math.abs(outerInput) + Math.abs(innerInput)) * dt * 4.4;
        if (this.crankTickAccumulator >= 0.85) {
          this.crankTickAccumulator = 0;
          crankTicked = true;
        }
      } else {
        this.crankTickAccumulator = 0;
      }

      return { crankTicked, justAligned };
    }

    /**
     * Updates platform positions based on current gyroscope stability.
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

    getOrientationRad() {
      return (this.outerAngle + this.innerAngle) * 0.5;
    }

    getStateSnapshot() {
      const outerDeg = normalizeDeg(this.outerAngle);
      const innerDeg = normalizeDeg(this.innerAngle);
      return {
        outerAngle: this.outerAngle,
        innerAngle: this.innerAngle,
        crankAngle: this.crankAngle,
        outerDeg,
        innerDeg,
        targetOuterDeg: this.targetOuterDeg,
        targetInnerDeg: this.targetInnerDeg,
        outerVelocity: this.outerVelocity,
        innerVelocity: this.innerVelocity,
        orientationRad: this.getOrientationRad(),
        orientationDeg: normalizeDeg(this.getOrientationRad()),
        outerAligned: this.outerAligned,
        innerAligned: this.innerAligned,
        bothAligned: this.bothAligned,
        stability: this.stability,
        stabilityPercent: this.getStabilityPercent(),
        precessionTilt: this.precessionTilt,
        isCranking: this.isCranking,
        impactFlash: this.impactFlashTimer > 0,
        activationCount: this.activationCount,
        cycleStep: this.activationCount === 0 ? 0 : (this.activationCount % 3) || 3,
        reversalNoticeActive: this.reversalNoticeTimer > 0,
      };
    }
  }

  GYROFORGE.GyroscopeMechanism = GyroscopeMechanism;
})(window);
