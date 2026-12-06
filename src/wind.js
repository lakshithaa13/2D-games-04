/**
 * GYROFORGE — Dynamic Gust & Lull Wind Simulation System
 */
(function initWind(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class WindSystem {
    constructor() {
      this.maxStrength = 0.65;
      this.reset(0.65);
    }

    /**
     * Resets wind state for a chamber with chamber-specific wind intensity & shift pacing.
     * @param {number} [maxStrength=0.65]
     * @param {{ shiftRate?: number, lullChance?: number }} [options]
     */
    reset(maxStrength = 0.65, options = {}) {
      this.maxStrength = Math.max(0.25, Math.min(1, maxStrength));
      this.shiftRate = Math.max(0.5, Math.min(2, options.shiftRate ?? 1));
      this.lullChance = Math.max(0.15, Math.min(0.85, options.lullChance ?? 0.45));
      this.mode = 'BREEZE'; // 'LULL' | 'BREEZE' | 'GUST'
      this.direction = 1;
      this.strength = 0.24;
      this.targetDirection = 1;
      this.targetStrength = Math.min(this.maxStrength, 0.34);
      this.lullFactor = 0.25; // 1.0 = full calm lull, 0.0 = active gust
      this.cycleTimer = 4.2 / this.shiftRate;
      this.microShiftTimer = 1.8 / this.shiftRate;
      this.gustPhase = 0;
      this.noiseSeed = Math.random() * Math.PI * 2;
      this.activeCyclesSinceLull = 0;
    }

    /**
     * Smoothly transitions between Gusts, Breezes, and temporary calm Lulls
     * with unpredictable multi-harmonic strength variations.
     * @param {number} dt
     */
    update(dt) {
      if (dt <= 0) return;

      this.gustPhase += dt * (this.mode === 'GUST' ? 2.4 : this.mode === 'LULL' ? 0.9 : 1.7);
      this.cycleTimer -= dt;
      this.microShiftTimer -= dt;

      if (this.cycleTimer <= 0) {
        this._pickNextCondition();
      } else if (this.microShiftTimer <= 0 && this.mode !== 'LULL') {
        // Unpredictable mid-cycle squall or dip
        this.microShiftTimer = (1.2 + Math.random() * 1.9) / this.shiftRate;
        const delta = (Math.random() - 0.5) * (0.26 * Math.min(1.35, this.shiftRate));
        const floor = this.mode === 'GUST' ? 0.45 : 0.2;
        this.targetStrength = Math.max(
          floor,
          Math.min(this.maxStrength, this.targetStrength + delta)
        );
      }

      // Smooth exponential transitions between conditions
      const dirRate = 1 - Math.exp(-0.95 * dt);
      const strRate = 1 - Math.exp(-(this.mode === 'LULL' ? 1.15 : 0.85) * dt);
      const targetLull = this.mode === 'LULL' ? 1 : this.mode === 'BREEZE' ? 0.25 : 0;
      const lullRate = 1 - Math.exp(-1.1 * dt);

      this.direction += (this.targetDirection - this.direction) * dirRate;
      this.strength += (this.targetStrength - this.strength) * strRate;
      this.lullFactor += (targetLull - this.lullFactor) * lullRate;
    }

    _pickNextCondition() {
      // Guarantee periodic temporary calm lulls after 1-2 active cycles
      const forceLull =
        this.mode !== 'LULL' &&
        (this.activeCyclesSinceLull >= 2 ||
          (this.activeCyclesSinceLull >= 1 && Math.random() < this.lullChance));

      if (forceLull) {
        this.mode = 'LULL';
        this.activeCyclesSinceLull = 0;
        this.cycleTimer = 3.6 + Math.random() * 2.2;
        this.targetStrength = 0.03 + Math.random() * 0.09;
        return;
      }

      this.activeCyclesSinceLull += 1;
      this.noiseSeed = Math.random() * Math.PI * 2;

      if (Math.random() < 0.72) {
        this.targetDirection = this.targetDirection >= 0 ? -1 : 1;
      }

      const roll = Math.random();
      if (roll < 0.42) {
        this.mode = 'BREEZE';
        this.cycleTimer = (4.5 + Math.random() * 3.0) / this.shiftRate;
        this.targetStrength = Math.min(this.maxStrength, 0.24 + Math.random() * 0.24);
      } else {
        this.mode = 'GUST';
        this.cycleTimer = (4.0 + Math.random() * 2.8) / this.shiftRate;
        this.targetStrength = Math.min(
          this.maxStrength,
          0.56 + Math.random() * Math.max(0.15, this.maxStrength - 0.52)
        );
      }
      this.microShiftTimer = (1.1 + Math.random() * 1.5) / this.shiftRate;
    }

    /**
     * Returns instantaneous signed wind force in [-1, +1] with unpredictable variations.
     */
    getSignedForce() {
      const waveA = Math.sin(this.gustPhase * 1.25 + this.noiseSeed);
      const waveB = Math.sin(this.gustPhase * 2.9 + this.noiseSeed * 1.7);
      const amp = this.mode === 'LULL' ? 0.05 : this.mode === 'BREEZE' ? 0.14 : 0.24;
      const modulation = 1 + (waveA * 0.6 + waveB * 0.4) * amp;
      return Math.max(-1, Math.min(1, this.direction * this.strength * modulation));
    }

    getSnapshot() {
      const signedForce = this.getSignedForce();
      const absStrength = Math.min(1, Math.abs(signedForce));
      const percent = Math.round(absStrength * 100);
      const dirSign =
        this.mode === 'LULL' || Math.abs(this.direction) < 0.15 || percent < 10
          ? 0
          : this.direction > 0
          ? 1
          : -1;
      const label =
        this.mode === 'LULL' || percent < 18
          ? 'LULL'
          : this.mode === 'GUST' || percent >= 55
          ? 'GUST'
          : 'BREEZE';

      return {
        mode: this.mode,
        label,
        lullFactor: this.lullFactor,
        direction: this.direction,
        dirSign,
        strength: this.strength,
        signedForce,
        percent,
      };
    }
  }

  GYROFORGE.WindSystem = WindSystem;
})(window);
