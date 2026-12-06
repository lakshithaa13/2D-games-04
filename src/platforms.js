/**
 * GYROFORGE — Dynamic Platform Balancing & Rotational Physics System
 */
(function initPlatforms(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  const MAX_TILT_RAD = 0.28; // ~16 degrees

  class PlatformBalancer {
    constructor() {
      this.torqueScale = 1;
    }

    setDifficultyScale(torqueScale = 1) {
      this.torqueScale = Math.max(0.6, Math.min(1.75, torqueScale));
    }

    /**
     * Clones level platform definitions with live balancing state.
     * @param {Object[]} rawPlatforms
     * @returns {Object[]}
     */
    createPlatforms(rawPlatforms = []) {
      return rawPlatforms.map((p, index) => ({
        ...p,
        id: index,
        baseX: p.x,
        baseY: p.y,
        vx: 0,
        vy: 0,
        tiltAngle: 0,
        tiltVelocity: 0,
        tiltDeg: 0,
        tiltInertia: 1.25,
        stabilityRatio: 1,
        isUnstable: false,
        playerOnPlatform: false,
        playerLoadOffset: 0,
        unstable: Boolean(p.unstable),
        unstablePhase: 'SOLID', // 'SOLID' | 'WARNING' | 'COLLAPSED' | 'RECOVERING'
        unstableTimer: 0,
        unstableDuration: 1.0,
        warningRatio: 0,
        collapsed: false,
      }));
    }

    /**
     * Delivers a sudden environmental jolt impulse to gyro-linked platforms.
     * @param {Object[]} platforms
     * @param {number} direction -1 or +1
     * @param {number} intensity 0..1
     */
    applyJolt(platforms, direction, intensity) {
      if (!platforms) return;
      const dir = direction >= 0 ? 1 : -1;
      const str = Math.max(0.2, Math.min(1, intensity));
      for (let i = 0; i < platforms.length; i += 1) {
        const plat = platforms[i];
        if (!plat.gyroLinked) continue;
        const parity = i % 2 === 0 ? 1 : -0.75;
        plat.tiltVelocity += dir * (1.15 + str * 1.65) * parity;
        plat.y += str * 6;
      }
    }

    /**
     * Propagates mechanical hazard slams or thermal blasts into nearby platform stability.
     * @param {Object[]} platforms
     * @param {number} originX
     * @param {number} originY
     * @param {number} intensity 0..1
     */
    applyHazardImpulse(platforms, originX, originY, intensity = 0.7) {
      if (!platforms) return;
      const str = Math.max(0.15, Math.min(1, intensity));
      for (let i = 0; i < platforms.length; i += 1) {
        const plat = platforms[i];
        if (!plat.gyroLinked && !plat.unstable) continue;
        const cx = plat.x + plat.w * 0.5;
        const cy = plat.y + plat.h * 0.5;
        const dist = Math.hypot(cx - originX, cy - originY);
        if (dist > 560) continue;

        const falloff = 1 - dist / 560;
        const pushDir = cx >= originX ? 1 : -1;
        plat.tiltVelocity += pushDir * (0.95 + str * 1.4) * falloff;
        plat.y += str * 5 * falloff;

        if (plat.unstable && plat.unstablePhase === 'SOLID' && falloff > 0.48) {
          plat.unstablePhase = 'WARNING';
          plat.unstableDuration = 0.9;
          plat.unstableTimer = 0.9;
          plat.warningRatio = 0;
        }
      }
    }

    /**
     * Simulates gravity load torque, gimbal coupling, rotational restoring forces,
     * unstable oscillation detection, and smooth recovery.
     *
     * @param {Object[]} platforms
     * @param {Object} gyroSnapshot
     * @param {Object} player
     * @param {number} time
     * @param {number} dt
     * @param {number} [windForce=0]
     * @param {number} [lullFactor=0]
     * @returns {{ maxAbsTiltDeg: number, dominantTiltDeg: number, unstableCount: number, status: string }}
     */
    update(platforms, gyroSnapshot, player, time, dt, windForce = 0, lullFactor = 0) {
      if (!platforms || dt <= 0) {
        return {
          maxAbsTiltDeg: 0,
          dominantTiltDeg: 0,
          unstableCount: 0,
          status: 'BALANCED',
        };
      }

      const stability = gyroSnapshot ? gyroSnapshot.stability : 1;
      const instability = Math.max(0, 1 - stability);
      const sagFactor = stability < 0.65 ? (0.65 - stability) / 0.65 : 0;
      const outerVel = gyroSnapshot ? gyroSnapshot.outerVelocity : 0;
      const innerVel = gyroSnapshot ? gyroSnapshot.innerVelocity : 0;
      const bothAligned = Boolean(gyroSnapshot && gyroSnapshot.bothAligned);

      let maxAbsTiltDeg = 0;
      let dominantTiltDeg = 0;
      let unstableCount = 0;

      for (let i = 0; i < platforms.length; i += 1) {
        const plat = platforms[i];
        const prevX = plat.x;
        const prevY = plat.y;
        const moveOffset =
          plat.moveRange > 0
            ? Math.sin(time * (plat.moveFreq || 1) + (plat.phase || 0)) * plat.moveRange
            : 0;
        const targetX = plat.baseX + (plat.moveAxis === 'x' ? moveOffset : 0);
        const targetBaseY = plat.baseY + (plat.moveAxis === 'y' ? moveOffset : 0);

        if (!plat.gyroLinked && !plat.unstable) {
          plat.x = targetX;
          plat.y = targetBaseY;
          plat.vx = (plat.x - prevX) / dt;
          plat.vy = (plat.y - prevY) / dt;
          plat.tiltAngle = 0;
          plat.tiltVelocity = 0;
          plat.tiltDeg = 0;
          plat.stabilityRatio = 1;
          plat.isUnstable = false;
          plat.playerOnPlatform = false;
          continue;
        }

        const isLoaded = !plat.collapsed && player.onGround && player.standingPlatformId === plat.id;
        plat.playerOnPlatform = isLoaded;

        // Unstable platform collapse & recovery state machine
        if (plat.unstable) {
          this._updateUnstablePlatform(plat, isLoaded, stability, bothAligned, lullFactor, dt);
        }

        let loadRatio = 0;
        if (isLoaded) {
          const centerX = plat.x + plat.w * 0.5;
          loadRatio = Math.max(-1, Math.min(1, (player.x - centerX) / (plat.w * 0.5)));
        }
        plat.playerLoadOffset = loadRatio;

        const tScale = this.torqueScale || 1;
        // 1. Gravitational load torque from engineer standing off-center
        const gravityTorque = loadRatio * 3.1 * (0.22 + instability * 1.45) * tScale;

        // 2. Smooth reaction to gimbal ring rotation velocity
        const gimbalTorque =
          (outerVel * 0.14 - innerVel * 0.11) * (0.3 + instability * 0.7);

        // 3. Aerodynamic wind pressure torque on platform deck
        const windTorque = windForce * (1.15 + instability * 1.65) * tScale;

        // 4. Ambient instability drift when gyroscope stability falls below 65%
        const driftTorque =
          stability < 0.65
            ? Math.sin(time * (2.1 + instability * 2.6) + i * 1.85) *
              (0.65 - stability) *
              4.4 *
              tScale
            : 0;

        // 5. Restoring spring & viscous rotational damping (boosted during calm lulls)
        const lullBoost = 1 + lullFactor * 0.45;
        const stiffness = (bothAligned ? 28.0 : 5.5 + stability * 20.0) * lullBoost;
        const damping = (3.8 + stability * 3.2) * (1 + lullFactor * 0.25);
        const restoringTorque = -plat.tiltAngle * stiffness;
        const dampingTorque = -plat.tiltVelocity * damping;

        const netTorque =
          gravityTorque +
          gimbalTorque +
          windTorque +
          driftTorque +
          restoringTorque +
          dampingTorque;
        const angularAccel = netTorque / plat.tiltInertia;

        plat.tiltVelocity += angularAccel * dt;
        plat.tiltAngle += plat.tiltVelocity * dt;

        if (plat.tiltAngle > MAX_TILT_RAD) {
          plat.tiltAngle = MAX_TILT_RAD;
          if (plat.tiltVelocity > 0) plat.tiltVelocity *= -0.15;
        } else if (plat.tiltAngle < -MAX_TILT_RAD) {
          plat.tiltAngle = -MAX_TILT_RAD;
          if (plat.tiltVelocity < 0) plat.tiltVelocity *= -0.15;
        }

        if (Math.abs(plat.tiltAngle) < 0.002 && Math.abs(plat.tiltVelocity) < 0.01 && stability > 0.9) {
          plat.tiltAngle = 0;
          plat.tiltVelocity = 0;
        }

        // Gentle vertical sag + moving path + recovery tied to gyroscope stability
        const targetY = targetBaseY + sagFactor * sagFactor * 22;
        const spring = 1 - Math.exp(-(bothAligned ? 10.5 : 7.0) * dt);

        plat.x += (targetX - plat.x) * spring;
        plat.y += (targetY - plat.y) * spring;
        plat.vx = (plat.x - prevX) / dt;
        plat.vy = (plat.y - prevY) / dt;

        plat.tiltDeg = Math.round((plat.tiltAngle * 180) / Math.PI);
        plat.stabilityRatio = stability;
        plat.isUnstable =
          Math.abs(plat.tiltDeg) >= 7 ||
          stability < 0.45 ||
          plat.unstablePhase === 'WARNING' ||
          plat.unstablePhase === 'COLLAPSED';

        if (plat.isUnstable) {
          unstableCount += 1;
        }
        const absDeg = Math.abs(plat.tiltDeg);
        if (absDeg >= maxAbsTiltDeg) {
          maxAbsTiltDeg = absDeg;
          dominantTiltDeg = plat.tiltDeg;
        }
      }

      const status =
        unstableCount > 0 || stability < 0.45
          ? 'UNSTABLE'
          : maxAbsTiltDeg >= 3 || stability < 0.72
          ? 'TILTING'
          : 'BALANCED';

      return {
        maxAbsTiltDeg,
        dominantTiltDeg,
        unstableCount,
        status,
      };
    }

    _updateUnstablePlatform(plat, isLoaded, stability, bothAligned, lullFactor, dt) {
      if (plat.unstablePhase === 'SOLID') {
        plat.collapsed = false;
        plat.warningRatio = 0;
        if (isLoaded || Math.abs(plat.tiltDeg) >= 10) {
          const duration = bothAligned ? 1.25 : 0.75 + stability * 0.4;
          plat.unstablePhase = 'WARNING';
          plat.unstableDuration = duration;
          plat.unstableTimer = duration;
        }
      } else if (plat.unstablePhase === 'WARNING') {
        plat.collapsed = false;
        plat.unstableTimer -= dt;
        plat.warningRatio = Math.max(
          0,
          Math.min(1, 1 - plat.unstableTimer / Math.max(0.2, plat.unstableDuration))
        );
        // Shudder feedback prior to drop
        plat.tiltVelocity += Math.sin(plat.unstableTimer * 48) * 1.8 * dt;
        if (plat.unstableTimer <= 0) {
          plat.unstablePhase = 'COLLAPSED';
          plat.collapsed = true;
          plat.warningRatio = 1;
          plat.unstableTimer = 2.2;
        }
      } else if (plat.unstablePhase === 'COLLAPSED') {
        plat.collapsed = true;
        const recoverSpeed = (bothAligned ? 1.35 : 1) + lullFactor * 0.25;
        plat.unstableTimer -= dt * recoverSpeed;
        if (plat.unstableTimer <= 0) {
          plat.unstablePhase = 'RECOVERING';
          plat.collapsed = false;
          plat.unstableDuration = 0.45;
          plat.unstableTimer = 0.45;
        }
      } else if (plat.unstablePhase === 'RECOVERING') {
        plat.collapsed = false;
        plat.unstableTimer -= dt;
        plat.warningRatio = Math.max(0, plat.unstableTimer / 0.45);
        if (plat.unstableTimer <= 0) {
          plat.unstablePhase = 'SOLID';
          plat.warningRatio = 0;
        }
      }
    }
  }

  GYROFORGE.PlatformBalancer = PlatformBalancer;
})(window);
