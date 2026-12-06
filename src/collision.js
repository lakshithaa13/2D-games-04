/**
 * GYROFORGE — Optimized 2D Platformer & Mechanical Obstacle Collision System
 */
(function initCollision(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  const EPSILON = 0.001;
  const MAX_STEP_DISPLACEMENT = 12;
  const MAX_SUBSTEPS = 4;

  class CollisionSystem {
    /**
     * Computes tilted top & bottom Y of a platform at playerX.
     */
    getTiltedBoundsAtX(rect, playerX) {
      const tilt = rect.tiltAngle || 0;
      const cx = rect.x + rect.w * 0.5;
      const cy = rect.y + rect.h * 0.5;
      if (Math.abs(tilt) < 0.0005) {
        return { topY: rect.y, bottomY: rect.y + rect.h };
      }
      const localX = Math.max(-rect.w * 0.5, Math.min(rect.w * 0.5, playerX - cx));
      const cosA = Math.cos(tilt);
      const sinA = Math.sin(tilt);
      return {
        topY: cy + localX * sinA - rect.h * 0.5 * cosA,
        bottomY: cy + localX * sinA + rect.h * 0.5 * cosA,
      };
    }

    /**
     * Broad-phase + exact AABB overlap test centered on (cx, cy).
     */
    aabbOverlaps(cx, cy, halfW, halfH, rect) {
      return (
        cx + halfW > rect.x &&
        cx - halfW < rect.x + rect.w &&
        cy + halfH > rect.y &&
        cy - halfH < rect.y + rect.h
      );
    }

    /**
     * Tests overlap between a centered AABB and a circle (with broad-phase rejection).
     * Returns null or separation contact { nx, ny, overlap, contactX, contactY }.
     */
    resolveAabbVsCircle(cx, cy, halfW, halfH, circleX, circleY, radius) {
      // Broad-phase AABB rejection
      if (
        cx + halfW <= circleX - radius ||
        cx - halfW >= circleX + radius ||
        cy + halfH <= circleY - radius ||
        cy - halfH >= circleY + radius
      ) {
        return null;
      }

      const closestX = Math.max(cx - halfW, Math.min(circleX, cx + halfW));
      const closestY = Math.max(cy - halfH, Math.min(circleY, cy + halfH));

      const dx = closestX - circleX;
      const dy = closestY - circleY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= radius * radius) {
        return null;
      }

      const dist = Math.sqrt(distSq);
      let nx = 0;
      let ny = 0;

      if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        // Fallback when player center enters gear interior
        const pdx = cx - circleX;
        const pdy = cy - circleY;
        const pDist = Math.hypot(pdx, pdy);
        if (pDist > 0.0001) {
          nx = pdx / pDist;
          ny = pdy / pDist;
        } else {
          ny = -1;
        }
      }

      return {
        nx,
        ny,
        overlap: radius - dist + EPSILON,
        contactX: closestX,
        contactY: closestY,
      };
    }

    /**
     * Advances player position with adaptive sub-stepping and resolves all solid
     * platform, pillar, conveyor, boundary, and moving gear collisions.
     *
     * @param {Object} player
     * @param {Object[]} solidGroups Array of rect arrays (e.g. [platforms, pillars, conveyors])
     * @param {Object[]} movingGears Active solid mechanical gears
     * @param {{ minX: number, maxX: number, minY: number, floorY: number }} bounds
     * @param {number} dt
     * @returns {Object} Collision events & feedback telemetry for this frame
     */
    stepPlayer(player, solidGroups, movingGears, bounds, dt) {
      const halfW = player.width * 0.5;
      const halfH = player.height * 0.5;
      const wasOnGround = player.onGround;

      const carryVx = player.onGround ? player.groundConveyorSpeed : 0;
      const totalVx = player.vx + carryVx;

      const maxTravel = Math.max(Math.abs(totalVx * dt), Math.abs(player.vy * dt));
      const subSteps = Math.min(
        MAX_SUBSTEPS,
        Math.max(1, Math.ceil(maxTravel / MAX_STEP_DISPLACEMENT))
      );
      const subDt = dt / subSteps;

      const events = {
        landed: false,
        impactSpeed: 0,
        wallHit: null,
        wallContactX: player.x,
        wallContactY: player.y,
        ceilingHit: false,
        gearHit: false,
        gearHazardous: false,
        gearContactX: 0,
        gearContactY: 0,
        gearContactNx: 0,
        gearContactNy: -1,
        gearImpactSpeed: 0,
        standingSurface: null,
      };

      let peakFallVy = player.vy > 0 ? player.vy : 0;

      for (let s = 0; s < subSteps; s += 1) {
        const stepCarryVx = player.onGround ? player.groundConveyorSpeed : 0;
        const stepVx = player.vx + stepCarryVx;

        // --- 1. Horizontal Sweep & Solid Resolution ---
        player.x += stepVx * subDt;

        if (player.x - halfW < bounds.minX) {
          if (Math.abs(player.vx) > 95) {
            events.wallHit = 'left';
            events.wallContactX = bounds.minX;
            events.wallContactY = player.y;
          }
          player.x = bounds.minX + halfW;
          player.vx = 0;
        } else if (player.x + halfW > bounds.maxX) {
          if (Math.abs(player.vx) > 95) {
            events.wallHit = 'right';
            events.wallContactX = bounds.maxX;
            events.wallContactY = player.y;
          }
          player.x = bounds.maxX - halfW;
          player.vx = 0;
        }

        for (let g = 0; g < solidGroups.length; g += 1) {
          const group = solidGroups[g];
          for (let i = 0; i < group.length; i += 1) {
            const rect = group[i];
            if (rect.collapsed) continue;
            if (player.x + halfW <= rect.x || player.x - halfW >= rect.x + rect.w) continue;

            const { topY, bottomY } = this.getTiltedBoundsAtX(rect, player.x);
            // Ignore sloped top/bottom skin during horizontal sweep so engineer walks up slopes cleanly
            const skin = rect.tiltAngle ? 10 : 2;
            if (player.y + halfH <= topY + skin || player.y - halfH >= bottomY - 2) {
              continue;
            }

            const relVx = stepVx - (rect.vx || 0);
            if (relVx > 0) {
              if (Math.abs(player.vx) > 95) {
                events.wallHit = 'right';
                events.wallContactX = rect.x;
                events.wallContactY = player.y;
              }
              player.x = rect.x - halfW;
              if (player.vx > 0) player.vx = 0;
            } else if (relVx < 0) {
              if (Math.abs(player.vx) > 95) {
                events.wallHit = 'left';
                events.wallContactX = rect.x + rect.w;
                events.wallContactY = player.y;
              }
              player.x = rect.x + rect.w + halfW;
              if (player.vx < 0) player.vx = 0;
            }
          }
        }

        // --- 2. Vertical Sweep & Landing/Falling Detection ---
        if (player.vy > peakFallVy) {
          peakFallVy = player.vy;
        }

        const prevBottom = player.y + halfH;
        const prevStandingId = player.standingPlatformId;

        player.y += player.vy * subDt;
        player.onGround = false;
        player.groundConveyorSpeed = 0;
        player.groundSlopeAngle = 0;
        player.standingPlatformId = null;

        if (player.y - halfH < bounds.minY) {
          if (player.vy < -110) {
            events.ceilingHit = true;
          }
          player.y = bounds.minY + halfH;
          if (player.vy < 0) player.vy = 0;
        }

        if (player.y + halfH >= bounds.floorY) {
          player.y = bounds.floorY - halfH;
          if (player.vy > peakFallVy) peakFallVy = player.vy;
          player.vy = 0;
          player.onGround = true;
          events.standingSurface = 'floor';
        }

        for (let g = 0; g < solidGroups.length; g += 1) {
          const group = solidGroups[g];
          for (let i = 0; i < group.length; i += 1) {
            const rect = group[i];
            if (rect.collapsed) continue;
            if (player.x + halfW <= rect.x || player.x - halfW >= rect.x + rect.w) continue;

            const { topY, bottomY } = this.getTiltedBoundsAtX(rect, player.x);
            const currBottom = player.y + halfH;
            const currTop = player.y - halfH;
            const isSameTiltPlat =
              typeof rect.id === 'number' && prevStandingId === rect.id && player.vy >= 0;

            if (
              player.vy >= 0 &&
              currBottom >= topY - 1 &&
              (prevBottom <= topY + 16 || (isSameTiltPlat && currBottom <= topY + 22))
            ) {
              player.y = topY - halfH;
              if (player.vy > peakFallVy) peakFallVy = player.vy;
              player.vy = 0;
              player.onGround = true;
              player.groundSlopeAngle = rect.tiltAngle || 0;
              if (typeof rect.id === 'number') {
                player.standingPlatformId = rect.id;
              }
              if (typeof rect.effectiveDirX === 'number') {
                player.groundConveyorSpeed =
                  (rect.vx || 0) + rect.effectiveDirX * (rect.effectiveSpeed || 0);
                events.standingSurface = 'conveyor';
              } else if (typeof rect.dirX === 'number' && rect.dirX !== 0) {
                player.groundConveyorSpeed = (rect.vx || 0) + rect.dirX * rect.speed;
                events.standingSurface = 'conveyor';
              } else {
                player.groundConveyorSpeed = rect.vx || 0;
                events.standingSurface = rect.metal ? 'platform' : 'pillar';
              }
            } else if (player.vy < 0 && currTop <= bottomY && currBottom > bottomY) {
              if (player.vy < -110) {
                events.ceilingHit = true;
              }
              player.y = bottomY + halfH;
              player.vy = 0;
            }
          }
        }

        // --- 3. Moving Gears & Mechanical Obstacles ---
        for (let i = 0; i < movingGears.length; i += 1) {
          const gear = movingGears[i];
          const hit = this.resolveAabbVsCircle(
            player.x,
            player.y,
            halfW,
            halfH,
            gear.x,
            gear.y,
            gear.radius
          );
          if (!hit) continue;

          player.x += hit.nx * hit.overlap;
          player.y += hit.ny * hit.overlap;

          // Tangential rim velocity from rotating gear teeth
          const spinSpeed = gear.effectiveSpeed ?? gear.speed;
          const rimSpeed = spinSpeed * gear.radius;
          const tangentVx = -hit.ny * rimSpeed;
          const tangentVy = hit.nx * rimSpeed;
          const isHazardousGear =
            Boolean(gear.hazardous) || gear.hazardPhase === 'OVERDRIVE';

          const relVx = player.vx - (gear.vx || 0);
          const relVy = player.vy - (gear.vy || 0);
          const normalVel = relVx * hit.nx + relVy * hit.ny;
          const impactSpeed = Math.abs(normalVel) + Math.abs(rimSpeed) * 0.25;

          if (!isHazardousGear && hit.ny < -0.58 && player.vy >= 0) {
            // Landing on top crest of a non-hazardous moving gear
            player.onGround = true;
            if (player.vy > peakFallVy) peakFallVy = player.vy;
            player.vy = gear.vy || 0;
            player.groundConveyorSpeed = (gear.vx || 0) + tangentVx * 0.65;
            events.standingSurface = 'gear';
          } else if (normalVel < 0) {
            // Smooth bounce + tangential spin deflection off gear teeth
            const restitution = isHazardousGear ? 0.72 : 0.45;
            player.vx -= (1 + restitution) * normalVel * hit.nx;
            player.vy -= (1 + restitution) * normalVel * hit.ny;
            player.vx += tangentVx * 0.45;
            player.vy += tangentVy * 0.35;
          }

          if (isHazardousGear) {
            events.gearHazardous = true;
            events.gearContactNx = hit.nx;
            events.gearContactNy = hit.ny;
          }

          if (!events.gearHit || impactSpeed > events.gearImpactSpeed) {
            events.gearHit = true;
            events.gearContactX = hit.contactX;
            events.gearContactY = hit.contactY;
            events.gearImpactSpeed = impactSpeed;
          }
        }

        // Safety clamp against arena boundaries after gear push
        if (player.x - halfW < bounds.minX) player.x = bounds.minX + halfW;
        if (player.x + halfW > bounds.maxX) player.x = bounds.maxX - halfW;
        if (player.y - halfH < bounds.minY) player.y = bounds.minY + halfH;
        if (player.y + halfH > bounds.floorY) {
          player.y = bounds.floorY - halfH;
          if (player.vy > 0) player.vy = 0;
          player.onGround = true;
        }
      }

      if (!wasOnGround && player.onGround && peakFallVy > 110) {
        events.landed = true;
        events.impactSpeed = peakFallVy;
      }

      return events;
    }

    /**
     * Checks overlap between player's AABB and a circular Aether Node.
     */
    overlapsNode(player, node) {
      const halfW = player.width * 0.5;
      const halfH = player.height * 0.5;
      const closestX = Math.max(player.x - halfW, Math.min(node.x, player.x + halfW));
      const closestY = Math.max(player.y - halfH, Math.min(node.y, player.y + halfH));
      const dx = node.x - closestX;
      const dy = node.y - closestY;
      return dx * dx + dy * dy <= node.radius * node.radius;
    }
  }

  GYROFORGE.CollisionSystem = CollisionSystem;
})(window);
