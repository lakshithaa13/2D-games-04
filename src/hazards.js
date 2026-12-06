/**
 * GYROFORGE — Mechanical Obstacles, Warning Telegraphs & Hazard Scaling System
 */
(function initHazards(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class HazardSystem {
    constructor() {
      this.hazards = [];
      this.levelIndex = 0;
      this.elapsedTime = 0;
      this.escalation = 0;
      this.difficultyTier = 1;
    }

    /**
     * Initializes chamber hazards and resets progressive difficulty timers.
     * @param {Object[]} rawHazards
     * @param {number} [levelIndex=0]
     */
    reset(rawHazards = [], levelIndex = 0) {
      this.levelIndex = Math.max(0, levelIndex);
      this.elapsedTime = 0;
      this.escalation = 0;
      this.difficultyTier = 1 + this.levelIndex;

      this.hazards = (rawHazards || []).map((h, idx) => {
        const base = {
          ...h,
          id: idx,
          baseX: h.x || 0,
          baseY: h.y || 0,
          vx: 0,
          vy: 0,
          timer: h.phase || 0,
          state: 'IDLE',
          prevState: 'IDLE',
          warningRatio: 0,
          extension: 0,
          intensity: 0,
          bladeAngle: 0,
          angle: 0,
          activeHitbox: h.type === 'saw_pendulum',
        };
        if (h.type === 'saw_pendulum') {
          const theta = (h.maxAngle || 0.72) * Math.sin(base.timer);
          base.angle = theta;
          base.x = h.pivotX + Math.sin(theta) * (h.length || 140);
          base.y = h.pivotY + Math.cos(theta) * (h.length || 140);
        }
        return base;
      });
    }

    /**
     * Current speed multiplier scaling gradually by chamber and elapsed time.
     */
    getSpeedScale() {
      return 1 + this.levelIndex * 0.1 + this.escalation * 0.24;
    }

    /**
     * Advances all mechanical hazards and rotating gear hazard cycles.
     * Returns impact, jet, and warning events for audio/particles/platform coupling.
     *
     * @param {number} dt
     * @param {Object[]} [movingGears=[]]
     * @returns {{ slams: Object[], jetBursts: Object[], warningCount: number }}
     */
    update(dt, movingGears = []) {
      const events = {
        slams: [],
        jetBursts: [],
        warningCount: 0,
      };
      if (dt <= 0) return events;

      this.elapsedTime += dt;
      this.escalation = Math.min(1, this.elapsedTime / 90);
      this.difficultyTier = Math.min(5, 1 + this.levelIndex + Math.floor(this.escalation * 1.5));

      const speedScale = this.getSpeedScale();

      for (let i = 0; i < this.hazards.length; i += 1) {
        const h = this.hazards[i];
        h.prevState = h.state;

        if (h.type === 'piston') {
          this._updatePiston(h, dt, speedScale, events);
        } else if (h.type === 'steam_jet') {
          this._updateSteamJet(h, dt, speedScale, events);
        } else if (h.type === 'saw_pendulum') {
          this._updateSawPendulum(h, dt, speedScale, events);
        }

        if (h.state === 'WARNING' && h.prevState !== 'WARNING') {
          events.warningCount += 1;
        }
      }

      this._updateMovingGearHazards(movingGears, dt, speedScale, events);
      return events;
    }

    _updatePiston(h, dt, speedScale, events) {
      const prevX = h.x;
      const prevY = h.y;

      h.timer += dt * speedScale;

      const warnDur = Math.max(0.65, h.warnDuration || 1.0);
      const strikeDur = h.strikeDuration || 0.24;
      const holdDur = h.holdDuration || 0.45;
      const retractDur = h.retractDuration || 1.15;
      const minCycle = warnDur + strikeDur + holdDur + retractDur + 0.5;
      const period = Math.max(minCycle, h.period || 5.2);
      const idleDur = period - (warnDur + strikeDur + holdDur + retractDur);

      const t = ((h.timer % period) + period) % period;
      let ext = 0;

      if (t < idleDur) {
        h.state = 'IDLE';
        h.warningRatio = 0;
        ext = 0;
      } else if (t < idleDur + warnDur) {
        h.state = 'WARNING';
        h.warningRatio = (t - idleDur) / warnDur;
        ext = 0;
      } else if (t < idleDur + warnDur + strikeDur) {
        h.state = 'STRIKE';
        h.warningRatio = 1;
        const p = (t - idleDur - warnDur) / strikeDur;
        ext = Math.min(1, p * p);
      } else if (t < idleDur + warnDur + strikeDur + holdDur) {
        h.state = 'HOLD';
        h.warningRatio = 0;
        ext = 1;
        if (h.prevState === 'STRIKE') {
          events.slams.push({
            x: h.baseX + (h.dirX || 0) * (h.travel || 100) + h.w * 0.5,
            y: h.baseY + (h.dirY || 0) * (h.travel || 100) + h.h * 0.5,
            intensity: Math.min(1, 0.55 + this.levelIndex * 0.1 + this.escalation * 0.2),
          });
        }
      } else {
        h.state = 'RETRACT';
        h.warningRatio = 0;
        const p = (t - idleDur - warnDur - strikeDur - holdDur) / retractDur;
        const smooth = p * p * (3 - 2 * p);
        ext = 1 - smooth;
      }

      h.extension = ext;
      const stroke = (h.travel || 100) * ext;
      h.x = h.baseX + (h.dirX || 0) * stroke;
      h.y = h.baseY + (h.dirY || 0) * stroke;
      h.vx = (h.x - prevX) / dt;
      h.vy = (h.y - prevY) / dt;
      h.activeHitbox = h.state === 'STRIKE' || h.state === 'HOLD';
    }

    _updateSteamJet(h, dt, speedScale, events) {
      h.timer += dt * speedScale;

      const warnDur = Math.max(0.65, h.warnDuration || 1.0);
      const activeDur = h.activeDuration || 1.45;
      const period = Math.max(warnDur + activeDur + 0.6, h.period || 5.0);
      const idleDur = period - warnDur - activeDur;

      const t = ((h.timer % period) + period) % period;

      if (t < idleDur) {
        h.state = 'IDLE';
        h.warningRatio = 0;
        h.intensity = 0;
        h.activeHitbox = false;
      } else if (t < idleDur + warnDur) {
        h.state = 'WARNING';
        h.warningRatio = (t - idleDur) / warnDur;
        h.intensity = 0.2 + h.warningRatio * 0.25;
        h.activeHitbox = false;
      } else {
        h.state = 'ACTIVE';
        h.warningRatio = 1;
        const p = (t - idleDur - warnDur) / activeDur;
        h.intensity = Math.min(1, Math.sin(Math.min(1, p * 4) * (Math.PI / 2)));
        h.activeHitbox = true;

        if (h.prevState !== 'ACTIVE') {
          events.jetBursts.push({
            x: h.x + h.w * 0.5,
            y: h.y + h.h * 0.5,
            dirX: h.dirX || 0,
            dirY: h.dirY || -1,
            intensity: Math.min(1, 0.45 + this.levelIndex * 0.1),
          });
        }
      }
    }

    _updateSawPendulum(h, dt, speedScale, events) {
      const prevX = h.x;
      const prevY = h.y;
      const freq = (h.freq || 1.45) * speedScale;

      h.timer += dt * freq;
      const theta = (h.maxAngle || 0.72) * Math.sin(h.timer);
      const cosPhase = Math.abs(Math.cos(h.timer));

      h.angle = theta;
      h.x = h.pivotX + Math.sin(theta) * (h.length || 140);
      h.y = h.pivotY + Math.cos(theta) * (h.length || 140);
      h.vx = (h.x - prevX) / dt;
      h.vy = (h.y - prevY) / dt;
      h.bladeAngle += (h.bladeSpeed || 6.5) * speedScale * dt;

      const isApproachingSurge = cosPhase > 0.74;
      h.state = isApproachingSurge ? 'WARNING' : 'ACTIVE';
      h.warningRatio = isApproachingSurge ? (cosPhase - 0.74) / 0.26 : 0;
      h.activeHitbox = true;

      if (h.state === 'WARNING' && h.prevState !== 'WARNING') {
        events.warningCount += 1;
      }
    }

    _updateMovingGearHazards(movingGears, dt, speedScale, events) {
      if (!movingGears || movingGears.length === 0) return;

      for (let i = 0; i < movingGears.length; i += 1) {
        const gear = movingGears[i];
        if (!gear.overdrivePeriod && !gear.hazardous) {
          gear.hazardPhase = 'SAFE';
          gear.warningRatio = 0;
          continue;
        }

        const period = Math.max(3.6, gear.overdrivePeriod || 6.2);
        const warnDur = 1.0;
        const surgeDur = 2.1;
        const idleDur = period - warnDur - surgeDur;

        gear.hazardTimer = (gear.hazardTimer || gear.phase || 0) + dt * speedScale;
        const t = ((gear.hazardTimer % period) + period) % period;
        const prevPhase = gear.hazardPhase || 'NORMAL';

        if (t < idleDur) {
          gear.hazardPhase = gear.hazardous ? 'HAZARD' : 'SAFE';
          gear.warningRatio = 0;
          gear.speedMultiplier = 1;
        } else if (t < idleDur + warnDur) {
          gear.hazardPhase = 'WARNING';
          gear.warningRatio = (t - idleDur) / warnDur;
          gear.speedMultiplier = 1.25;
        } else {
          gear.hazardPhase = 'OVERDRIVE';
          gear.warningRatio = 1;
          gear.speedMultiplier = 1.9;
        }

        if (gear.hazardPhase === 'WARNING' && prevPhase !== 'WARNING') {
          events.warningCount += 1;
        }
      }
    }

    /**
     * Checks player overlap against active moving hazards (pistons, steam jets, pendulum saws).
     * Returns null or { hazard, nx, ny, contactX, contactY, damageScale }.
     */
    checkPlayerCollision(player, collision) {
      if (!player || !collision) return null;
      const halfW = player.width * 0.5;
      const halfH = player.height * 0.5;

      for (let i = 0; i < this.hazards.length; i += 1) {
        const h = this.hazards[i];
        if (!h.activeHitbox) continue;

        if (h.type === 'saw_pendulum') {
          const hit = collision.resolveAabbVsCircle(
            player.x,
            player.y,
            halfW,
            halfH,
            h.x,
            h.y,
            (h.radius || 32) * 0.9
          );
          if (hit) {
            return {
              hazard: h,
              nx: hit.nx,
              ny: hit.ny,
              contactX: hit.contactX,
              contactY: hit.contactY,
              damageScale: 1,
            };
          }
          continue;
        }

        // Inset hitbox slightly by 4px for fair forgiving edges on steam/pistons
        const pad = h.type === 'steam_jet' ? 5 : 2;
        const box = {
          x: h.x + pad,
          y: h.y + pad,
          w: Math.max(8, h.w - pad * 2),
          h: Math.max(8, h.h - pad * 2),
        };

        if (collision.aabbOverlaps(player.x, player.y, halfW, halfH, box)) {
          const cx = box.x + box.w * 0.5;
          const cy = box.y + box.h * 0.5;
          const dx = player.x - cx;
          const dy = player.y - cy;
          const nx = Math.abs(dx) > 4 ? Math.sign(dx) : h.dirX || 0;
          const ny = h.type === 'steam_jet' ? -0.85 : Math.abs(dy) > 4 ? Math.sign(dy) : -0.6;
          return {
            hazard: h,
            nx,
            ny,
            contactX: Math.max(box.x, Math.min(box.x + box.w, player.x)),
            contactY: Math.max(box.y, Math.min(box.y + box.h, player.y)),
            damageScale: h.type === 'piston' ? 1.1 : 0.9,
          };
        }
      }

      return null;
    }

    getSnapshot() {
      let warningActive = false;
      let activeHazardCount = 0;
      for (let i = 0; i < this.hazards.length; i += 1) {
        if (this.hazards[i].state === 'WARNING') warningActive = true;
        if (this.hazards[i].activeHitbox) activeHazardCount += 1;
      }
      return {
        tier: this.difficultyTier,
        escalation: this.escalation,
        warningActive,
        activeHazardCount,
        totalHazards: this.hazards.length,
      };
    }
  }

  GYROFORGE.HazardSystem = HazardSystem;
})(window);
