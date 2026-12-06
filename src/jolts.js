/**
 * GYROFORGE — Escalating External Jolt & Mechanical Tremor System
 */
(function initJolts(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class ExternalJoltSystem {
    constructor() {
      this.reset();
    }

    /**
     * Configures jolt difficulty parameters for the current chamber.
     * @param {Object} [config]
     */
    reset(config = {}) {
      this.baseInterval = config.baseInterval ?? 10.5;
      this.minInterval = config.minInterval ?? 4.8;
      this.baseIntensity = config.baseIntensity ?? 0.5;
      this.warningDuration = 0.95;

      this.elapsed = 0;
      this.joltCount = 0;
      this.cooldown = Math.max(4.5, this.baseInterval * 0.72);
      this.impactTimer = 0;
      this.vibrationTimer = 0;
      this.lastDirection = 1;
      this.lastIntensity = 0;
      this.phase = 'CALM'; // 'CALM' | 'WARNING' | 'IMPACT'
    }

    /**
     * Advances jolt buildup, difficulty escalation, and impact decay.
     * @param {number} dt
     * @param {number} [windForce=0] Signed wind force [-1, +1]
     * @returns {{ triggered: boolean, direction: number, intensity: number, escalation: number }}
     */
    update(dt, windForce = 0) {
      const result = {
        triggered: false,
        direction: 0,
        intensity: 0,
        escalation: 0,
      };

      if (dt <= 0) return result;

      this.elapsed += dt;
      if (this.impactTimer > 0) {
        this.impactTimer = Math.max(0, this.impactTimer - dt);
      }
      if (this.vibrationTimer > 0) {
        this.vibrationTimer = Math.max(0, this.vibrationTimer - dt);
      }

      const escalation = Math.min(1, this.elapsed / 70);
      result.escalation = escalation;

      this.cooldown -= dt;

      if (this.cooldown <= 0) {
        this.joltCount += 1;

        // Wind biases jolt polarity when blowing strongly
        const windBias = Math.abs(windForce) > 0.3 ? Math.sign(windForce) : 0;
        const dir =
          windBias !== 0 && Math.random() < 0.7
            ? windBias
            : Math.random() > 0.5
            ? 1
            : -1;

        const windBoost = Math.abs(windForce) * 0.14;
        const intensity = Math.min(
          1,
          this.baseIntensity + escalation * 0.26 + windBoost
        );

        const nextInterval =
          this.baseInterval - (this.baseInterval - this.minInterval) * escalation;
        this.cooldown = nextInterval * (0.88 + Math.random() * 0.24);

        this.lastDirection = dir;
        this.lastIntensity = intensity;
        this.impactTimer = 0.5;
        this.vibrationTimer = 0.65;
        this.phase = 'IMPACT';

        result.triggered = true;
        result.direction = dir;
        result.intensity = intensity;
      } else if (this.impactTimer > 0) {
        this.phase = 'IMPACT';
      } else if (this.cooldown <= this.warningDuration) {
        this.phase = 'WARNING';
      } else {
        this.phase = 'CALM';
      }

      return result;
    }

    getSnapshot() {
      const escalation = Math.min(1, this.elapsed / 70);
      const currentInterval =
        this.baseInterval - (this.baseInterval - this.minInterval) * escalation;
      const pressure =
        this.phase === 'IMPACT'
          ? 1
          : Math.max(0, Math.min(1, 1 - this.cooldown / Math.max(1, currentInterval)));

      return {
        phase: this.phase,
        pressure,
        escalation,
        joltCount: this.joltCount,
        impactActive: this.impactTimer > 0,
        vibrationActive: this.vibrationTimer > 0,
        vibrationStrength: this.vibrationTimer > 0 ? this.vibrationTimer / 0.65 : 0,
        lastDirection: this.lastDirection,
        lastIntensity: this.lastIntensity,
      };
    }
  }

  GYROFORGE.ExternalJoltSystem = ExternalJoltSystem;
})(window);
