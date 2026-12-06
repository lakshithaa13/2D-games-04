/**
 * GYROFORGE — Dark Steampunk Canvas 2D Rendering System
 * Layered industrial backgrounds, lighting, shadows, gears, platforms, conveyors & gyroscopes.
 */
(function initRenderer(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});
  const { GAME_CONFIG, GAME_STATES, THEME } = GYROFORGE;

  const METAL_PALETTES = Object.freeze({
    brass: {
      rim: '#d9ac59',
      body: '#7a5923',
      hub: '#3d2c11',
      highlight: '#f5d487',
    },
    copper: {
      rim: '#c86f46',
      body: '#6e3621',
      hub: '#361a10',
      highlight: '#ebb08f',
    },
    iron: {
      rim: '#566175',
      body: '#2a303c',
      hub: '#151920',
      highlight: '#8b97ad',
    },
  });

  class Renderer {
    /**
     * @param {HTMLCanvasElement} canvas
     */
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not acquire 2D rendering context.');
      }
      this.ctx = ctx;
      this.logicalWidth = GAME_CONFIG.logicalWidth;
      this.logicalHeight = GAME_CONFIG.logicalHeight;
      this.dpr = 1;
      this.glowScale = 1;
      this._baseGrad = this._createBaseGradient(ctx);
      this._vigGrad = this._createVignetteGradient(ctx);
      this._floorCache = null;
      this._floorCacheKey = '';

      this.resize();
    }

    _createBaseGradient(ctx) {
      const grad = ctx.createLinearGradient(0, 0, this.logicalWidth, this.logicalHeight);
      grad.addColorStop(0, '#07090d');
      grad.addColorStop(0.5, '#10141c');
      grad.addColorStop(1, '#06080b');
      return grad;
    }

    _createVignetteGradient(ctx) {
      const vw = this.logicalWidth;
      const vh = this.logicalHeight;
      const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.5, vw * 0.34, vw * 0.5, vh * 0.5, vw * 0.68);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.56)');
      return vig;
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.canvas.width = Math.round(this.logicalWidth * dpr);
      this.canvas.height = Math.round(this.logicalHeight * dpr);
    }

    render(scene) {
      const { ctx, logicalWidth: vw, logicalHeight: vh, dpr } = this;
      this.glowScale = scene.settings?.glowQuality === 'standard' ? 0.45 : 1;

      const cam = scene.camera || { x: 0, y: 0 };
      const isMenuBackdrop =
        scene.state === GAME_STATES.MENU ||
        scene.state === GAME_STATES.LEVEL_SELECT ||
        scene.state === GAME_STATES.SETTINGS ||
        scene.state === GAME_STATES.EXITED;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Layer 0 & 1: Parallax Industrial Forge Backdrop + Volumetric Light Shafts
      this._drawIndustrialParallax(ctx, vw, vh, cam, scene.level, scene.time);

      if (isMenuBackdrop) {
        this._drawMenuGyroscope(
          ctx,
          vw * 0.5,
          vh * 0.5,
          scene.time,
          scene.state === GAME_STATES.EXITED
        );
        this._drawParticles(ctx, scene.particles);
      } else {
        // World Space Layer (1.0x Camera + mechanical vibration on jolt)
        const vibMag = scene.jolt?.vibrationActive
          ? scene.jolt.vibrationStrength * 3.5
          : 0;
        const vibX = vibMag > 0 ? Math.sin(scene.time * 72) * vibMag : 0;
        const vibY = vibMag > 0 ? Math.cos(scene.time * 64) * vibMag : 0;

        ctx.save();
        ctx.translate(-cam.x + vibX, -cam.y + vibY);

        const ww = scene.level.worldWidth || vw;
        const wh = scene.level.worldHeight || vh;
        const platforms = scene.platforms || scene.level.platforms || [];

        const conveyors = scene.conveyors || scene.level.conveyors || [];
        this._drawWorldFloor(ctx, ww, wh, scene.level);
        this._drawFurnaces(ctx, scene.level.furnaces || [], scene.time);
        this._drawGears(ctx, scene.gears, 'back');
        this._drawGyroConduits(
          ctx,
          scene.level.gyroscopes || [],
          platforms,
          conveyors,
          scene.gyro,
          scene.time
        );
        this._drawGyroscopes(ctx, scene.level.gyroscopes || [], scene.time, scene.gyro);
        this._drawConveyors(ctx, conveyors, scene.time);
        this._drawConduits(ctx, scene.nodes, scene.time);
        this._drawGears(ctx, scene.gears, 'mid');
        this._drawArenaFrame(ctx, ww, wh, scene.level);
        this._drawPlatforms(
          ctx,
          platforms,
          scene.level.accentColor,
          scene.time,
          scene.balancePulse || 0
        );
        this._drawPillars(ctx, scene.level.pillars || []);
        this._drawMovingGears(ctx, scene.movingGears || [], scene.time);
        this._drawHazards(ctx, scene.hazards || [], scene.time);
        this._drawVents(ctx, scene.level.vents || []);
        this._drawNodes(ctx, scene.nodes, scene.time);
        this._drawParticles(ctx, scene.particles);
        this._drawShockwaves(ctx, scene.shockwaves);
        this._drawPlayer(ctx, scene.player, scene.time);

        ctx.restore();
      }

      this._drawLightingAndVignette(ctx, vw, vh, scene.level, scene.time, isMenuBackdrop);

      if (!isMenuBackdrop && scene.wind) {
        this._drawWindOverlay(ctx, vw, vh, scene.wind, scene.time);
      }

      if (!isMenuBackdrop && scene.jolt) {
        this._drawJoltPressureOverlay(ctx, vw, vh, scene.jolt, scene.time);
      }

      if (!isMenuBackdrop && scene.player?.hitFlashTimer > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 78, 69, ${Math.min(0.65, scene.player.hitFlashTimer * 2.4)})`;
        ctx.lineWidth = 18;
        ctx.strokeRect(0, 0, vw, vh);
        ctx.restore();
      } else if (!isMenuBackdrop && scene.balancePulse > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(77, 232, 224, ${Math.min(0.45, scene.balancePulse * 0.6)})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, vw, vh);
        ctx.restore();
      }

      if (!isMenuBackdrop && scene.gyro) {
        this._drawGyroHudDial(ctx, vw, vh, scene.gyro);
      }

      if (!isMenuBackdrop && scene.objectives) {
        this._drawObjectivePanel(ctx, scene.level, scene.objectives, scene.time);
      }

      if (scene.transition?.active) {
        this._drawLevelTransition(ctx, vw, vh, scene.transition);
      }

      ctx.restore();
    }

    _drawLevelTransition(ctx, vw, vh, transition) {
      const t = Math.max(0, Math.min(1, transition.age / Math.max(0.1, transition.duration)));
      const fade = Math.pow(1 - t, 1.35);

      ctx.save();
      ctx.fillStyle = `rgba(7, 9, 13, ${0.88 * fade})`;
      ctx.fillRect(0, 0, vw, vh);

      const lineW = 420 * Math.min(1, t * 2.2);
      ctx.strokeStyle = `rgba(219, 176, 92, ${fade})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(vw * 0.5 - lineW * 0.5, vh * 0.5 + 8);
      ctx.lineTo(vw * 0.5 + lineW * 0.5, vh * 0.5 + 8);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(77, 232, 224, ${fade})`;
      ctx.font = 'bold 12px Consolas, monospace';
      const kicker = transition.label
        ? `CHAMBER ${transition.roman} • ${transition.label}`
        : `CHAMBER ${transition.roman}`;
      ctx.fillText(kicker, vw * 0.5, vh * 0.5 - 26);

      ctx.fillStyle = `rgba(246, 216, 140, ${fade})`;
      ctx.font = 'bold 28px Georgia, serif';
      ctx.fillText(transition.name.toUpperCase(), vw * 0.5, vh * 0.5 - 6);
      ctx.restore();
    }

    _drawObjectivePanel(ctx, level, objectives, time = 0) {
      const items = objectives?.items || [];
      if (!items.length) return;

      const x = 52;
      const y = 52;
      const rowH = 19;
      const boxW = 344;
      const hasStage2Banner = Boolean(objectives.stage2Active && !objectives.allComplete);
      const boxH = 34 + items.length * rowH + (hasStage2Banner ? 24 : 0);

      ctx.save();
      ctx.translate(x, y);

      ctx.fillStyle = 'rgba(10, 13, 19, 0.86)';
      ctx.fillRect(0, 0, boxW, boxH);
      ctx.strokeStyle = objectives.allComplete
        ? THEME.aetherCyan
        : hasStage2Banner
        ? THEME.aetherCyan
        : THEME.brassMid;
      ctx.lineWidth = hasStage2Banner ? 2 : 1.5;
      ctx.strokeRect(0, 0, boxW, boxH);

      // Header
      ctx.fillStyle = THEME.brassHighlight;
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const diffBadge = level.difficulty?.label ? ` • ${level.difficulty.label}` : '';
      const title = `LEVEL ${level.id}: ${level.name.toUpperCase()}${diffBadge}`;
      ctx.fillText(title, 10, 14);

      ctx.fillStyle = objectives.allComplete ? THEME.aetherCyan : THEME.amberGlow;
      ctx.textAlign = 'right';
      ctx.fillText(`${objectives.completedCount}/${objectives.totalCount}`, boxW - 10, 14);

      ctx.strokeStyle = 'rgba(219, 176, 92, 0.25)';
      ctx.beginPath();
      ctx.moveTo(8, 25);
      ctx.lineTo(boxW - 8, 25);
      ctx.stroke();

      // Objective checklist items
      ctx.font = '11px Consolas, monospace';
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const ry = 37 + i * rowH;

        ctx.textAlign = 'left';
        if (item.locked) {
          ctx.fillStyle = 'rgba(239, 231, 214, 0.42)';
          ctx.fillText(`[--] ${item.label}`, 10, ry);
          ctx.textAlign = 'right';
          ctx.fillText('STAGE 2', boxW - 10, ry);
        } else {
          ctx.fillStyle = item.done ? THEME.aetherCyan : THEME.ivory;
          const mark = item.done ? '[✓]' : '[ ]';
          ctx.fillText(`${mark} ${item.label}`, 10, ry);

          ctx.textAlign = 'right';
          ctx.fillStyle = item.done ? THEME.aetherCyan : THEME.brassBright;
          ctx.fillText(`${item.current}/${item.target}`, boxW - 10, ry);
        }
      }

      if (hasStage2Banner) {
        const barY = 34 + items.length * rowH + 2;
        const pct = Math.min(1, Math.max(0, objectives.stage2Progress || 0));
        const pulse = 0.72 + Math.sin(time * 8) * 0.28;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(10, barY, boxW - 20, 12);
        ctx.fillStyle = `rgba(77, 232, 224, ${0.85 * pulse})`;
        ctx.fillRect(10, barY, (boxW - 20) * pct, 12);
        ctx.strokeStyle = THEME.aetherCyan;
        ctx.lineWidth = 1;
        ctx.strokeRect(10, barY, boxW - 20, 12);

        ctx.fillStyle = '#090b0f';
        ctx.font = 'bold 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          `HOLD CORE STAB ≥75% & BALANCED (${Math.round(pct * 100)}%)`,
          boxW * 0.5,
          barY + 6.5
        );
      }

      ctx.restore();
    }

    _drawIndustrialParallax(ctx, vw, vh, cam, level, time) {
      // Base obsidian steel gradient (cached)
      ctx.fillStyle = this._baseGrad || '#07090d';
      ctx.fillRect(0, 0, vw, vh);

      // Far parallax structural I-beams & furnace glow bays (0.3x)
      const farX = -(cam.x * 0.3) % 320;
      const farY = -(cam.y * 0.3) % 240;

      ctx.save();
      ctx.strokeStyle = 'rgba(42, 48, 62, 0.38)';
      ctx.lineWidth = 14;
      for (let x = farX; x < vw + 320; x += 320) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, vh);
        ctx.stroke();

        // Cross truss accents
        ctx.strokeStyle = 'rgba(217, 172, 89, 0.05)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 10, 0, 20, vh);
        ctx.strokeStyle = 'rgba(42, 48, 62, 0.38)';
        ctx.lineWidth = 14;
      }

      // Subtle distant horizontal girders
      ctx.strokeStyle = 'rgba(30, 35, 45, 0.5)';
      ctx.lineWidth = 10;
      for (let y = farY; y < vh + 240; y += 240) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(vw, y);
        ctx.stroke();
      }
      ctx.restore();

      // Midground parallax overhead copper pipes & valves (0.55x)
      const midX = -(cam.x * 0.55) % 480;
      ctx.save();
      ctx.strokeStyle = 'rgba(122, 62, 36, 0.25)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(0, 52);
      ctx.lineTo(vw, 52);
      ctx.moveTo(0, vh - 48);
      ctx.lineTo(vw, vh - 48);
      ctx.stroke();

      for (let x = midX; x < vw + 480; x += 480) {
        // Pipe flange collars
        ctx.fillStyle = 'rgba(159, 117, 49, 0.28)';
        ctx.fillRect(x - 8, 41, 16, 22);
        ctx.fillRect(x - 8, vh - 59, 16, 22);
      }
      ctx.restore();

      // Volumetric angled light shafts from overhead forge skylights
      ctx.save();
      const beamAlpha = 0.045 + Math.sin(time * 0.9) * 0.012;
      for (let i = 0; i < 3; i += 1) {
        const bx = 220 + i * 420 - ((cam.x * 0.2) % 420);
        const beamGrad = ctx.createLinearGradient(bx, 0, bx + 180, vh);
        beamGrad.addColorStop(0, `rgba(255, 184, 108, ${beamAlpha})`);
        beamGrad.addColorStop(1, 'rgba(255, 184, 108, 0)');
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 130, 0);
        ctx.lineTo(bx + 320, vh);
        ctx.lineTo(bx + 110, vh);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Ambient chamber core tint
      const pulse = 0.9 + Math.sin(time * 1.4) * 0.1;
      const amb = ctx.createRadialGradient(
        vw * 0.5,
        vh * 0.5,
        40,
        vw * 0.5,
        vh * 0.5,
        620 * pulse
      );
      amb.addColorStop(0, level.glowColor);
      amb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = amb;
      ctx.fillRect(0, 0, vw, vh);
    }

    _drawWorldFloor(ctx, ww, wh, level) {
      const cacheKey = `${ww}x${wh}:${level.accentColor}`;
      if (!this._floorCache || this._floorCacheKey !== cacheKey) {
        const off = document.createElement('canvas');
        off.width = ww;
        off.height = wh;
        const octx = off.getContext('2d');
        if (octx) {
          octx.fillStyle = 'rgba(15, 18, 24, 0.72)';
          octx.fillRect(0, 0, ww, wh);

          const cell = 80;
          octx.strokeStyle = 'rgba(219, 176, 92, 0.065)';
          octx.lineWidth = 1;
          octx.beginPath();
          for (let x = cell; x < ww; x += cell) {
            octx.moveTo(x, 0);
            octx.lineTo(x, wh);
          }
          for (let y = cell; y < wh; y += cell) {
            octx.moveTo(0, y);
            octx.lineTo(ww, y);
          }
          octx.stroke();

          octx.fillStyle = 'rgba(219, 176, 92, 0.09)';
          for (let x = cell; x < ww; x += cell * 2) {
            for (let y = cell; y < wh; y += cell * 2) {
              octx.fillRect(x - 1.5, y - 1.5, 3, 3);
            }
          }

          octx.strokeStyle = level.accentColor;
          octx.globalAlpha = 0.07;
          octx.lineWidth = 1.5;
          octx.beginPath();
          octx.arc(ww * 0.5, wh * 0.5, 220, 0, Math.PI * 2);
          octx.moveTo(ww * 0.5 + 360, wh * 0.5);
          octx.arc(ww * 0.5, wh * 0.5, 360, 0, Math.PI * 2);
          octx.stroke();
          octx.globalAlpha = 1;

          this._floorCache = off;
          this._floorCacheKey = cacheKey;
        }
      }

      if (this._floorCache) {
        ctx.drawImage(this._floorCache, 0, 0);
      }
    }

    _drawFurnaces(ctx, furnaces, time) {
      for (let i = 0; i < furnaces.length; i += 1) {
        const f = furnaces[i];
        const flicker = 0.8 + Math.sin(time * 7 + i * 2.1) * 0.16;

        ctx.save();
        // Warm molten spill onto floor
        const spill = ctx.createRadialGradient(
          f.x + f.w * 0.5,
          f.y + f.h * 0.5,
          10,
          f.x + f.w * 0.5,
          f.y + f.h * 0.5,
          Math.max(f.w, 160)
        );
        spill.addColorStop(0, `rgba(255, 130, 42, ${0.32 * flicker})`);
        spill.addColorStop(1, 'rgba(255, 100, 20, 0)');
        ctx.fillStyle = spill;
        ctx.fillRect(f.x - 120, f.y - 40, f.w + 240, f.h + 200);

        // Furnace grate housing
        ctx.fillStyle = '#1b100b';
        ctx.fillRect(f.x, f.y, f.w, f.h);

        // Glowing ember interior
        const emberGrad = ctx.createLinearGradient(f.x, f.y, f.x, f.y + f.h);
        emberGrad.addColorStop(0, '#ff6a1a');
        emberGrad.addColorStop(0.5, '#ffb347');
        emberGrad.addColorStop(1, '#a8330d');
        ctx.globalAlpha = 0.82 * flicker;
        ctx.fillStyle = emberGrad;
        ctx.fillRect(f.x + 6, f.y + 5, f.w - 12, f.h - 10);
        ctx.globalAlpha = 1;

        // Iron grille bars
        ctx.fillStyle = '#1d2129';
        for (let gx = f.x + 18; gx < f.x + f.w - 10; gx += 22) {
          ctx.fillRect(gx, f.y, 6, f.h);
        }

        ctx.strokeStyle = THEME.copperMid;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(f.x, f.y, f.w, f.h);
        ctx.restore();
      }
    }

    _drawGyroConduits(ctx, gyroscopes, platforms, conveyors, gyro, time) {
      if (!gyroscopes.length) return;
      const source = gyroscopes[0];
      const stability = gyro ? gyro.stability : 1;
      const color =
        stability >= 0.65
          ? 'rgba(77, 232, 224, 0.36)'
          : stability >= 0.35
          ? 'rgba(255, 155, 56, 0.45)'
          : 'rgba(255, 98, 89, 0.55)';

      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([10, 8]);
      ctx.lineDashOffset = -time * (30 + stability * 50);

      for (const plat of platforms) {
        if (!plat.gyroLinked) continue;
        ctx.beginPath();
        ctx.moveTo(source.x, source.y);
        ctx.lineTo(plat.x + plat.w * 0.5, plat.y + plat.h * 0.5);
        ctx.stroke();
      }

      // Link lines to gyroscope-adjacent conveyors (glow cyan during reversal pulse)
      for (const conv of conveyors) {
        if (!conv.gyroAdjacent) continue;
        const revActive = conv.reversalFlashTimer > 0;
        ctx.strokeStyle = revActive ? 'rgba(77, 232, 224, 0.85)' : 'rgba(219, 176, 92, 0.22)';
        ctx.lineWidth = revActive ? 3.2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(source.x, source.y);
        ctx.lineTo(conv.x + conv.w * 0.5, conv.y + conv.h * 0.5);
        ctx.stroke();
      }

      ctx.setLineDash([]);
      ctx.restore();
    }

    _drawGyroscopes(ctx, gyroscopes, time, gyro) {
      const outerA = gyro ? gyro.outerAngle : time * 0.4;
      const innerA = gyro ? gyro.innerAngle : -time * 0.6;
      const crankA = gyro ? gyro.crankAngle : time;
      const stability = gyro ? gyro.stability : 1;
      const tilt = gyro ? gyro.precessionTilt : 0;
      const isCranking = Boolean(gyro && gyro.isCranking);
      const targetOuterRad = ((gyro?.targetOuterDeg ?? 0) * Math.PI) / 180;
      const targetInnerRad = ((gyro?.targetInnerDeg ?? 90) * Math.PI) / 180;
      const outerAligned = Boolean(gyro?.outerAligned);
      const innerAligned = Boolean(gyro?.innerAligned);
      const bothAligned = Boolean(gyro?.bothAligned);
      const orientationRad = gyro ? gyro.orientationRad : (outerA + innerA) * 0.5;

      for (let i = 0; i < gyroscopes.length; i += 1) {
        const g = gyroscopes[i];
        const isPrimary = i === 0;
        const ringOuterAngle = isPrimary ? outerA : time * g.speed + i;
        const ringInnerAngle = isPrimary ? innerA : -time * g.speed * 1.3 + i;

        ctx.save();
        ctx.translate(g.x, g.y);

        // Illuminated floor pool reactive to gyroscope stability & alignment
        const lightColor = bothAligned
          ? 'rgba(77, 232, 224, 0.28)'
          : stability >= 0.65
          ? 'rgba(77, 232, 224, 0.18)'
          : stability >= 0.35
          ? 'rgba(255, 155, 56, 0.22)'
          : 'rgba(255, 98, 89, 0.24)';

        const lightPool = ctx.createRadialGradient(0, 0, g.radius * 0.2, 0, 0, g.radius * 1.7);
        lightPool.addColorStop(0, lightColor);
        lightPool.addColorStop(0.55, 'rgba(255, 155, 56, 0.08)');
        lightPool.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = lightPool;
        ctx.beginPath();
        ctx.arc(0, 0, g.radius * 1.7, 0, Math.PI * 2);
        ctx.fill();

        // Recessed turbine well
        ctx.beginPath();
        ctx.arc(0, 0, g.radius, 0, Math.PI * 2);
        ctx.fillStyle = '#090b10';
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#29303d';
        ctx.stroke();

        // Brass floor bezel
        ctx.beginPath();
        ctx.arc(0, 0, g.radius + 3, 0, Math.PI * 2);
        ctx.lineWidth = isPrimary && gyro?.impactFlash ? 4 : 2;
        ctx.strokeStyle =
          isPrimary && gyro?.impactFlash
            ? '#ff6259'
            : bothAligned
            ? THEME.aetherCyan
            : isCranking
            ? THEME.brassHighlight
            : THEME.brassMid;
        ctx.stroke();

        // Target alignment chevrons on fixed bezel (Primary Gyroscope)
        if (isPrimary) {
          this._drawTargetMarker(ctx, targetOuterRad, g.radius + 7, outerAligned, THEME.brassHighlight);
          this._drawTargetMarker(ctx, targetInnerRad, g.radius * 0.66, innerAligned, THEME.copperBright);
        }

        // Outer Gyroscope Ring (Q/E independent rotation)
        ctx.save();
        ctx.rotate(ringOuterAngle);
        ctx.strokeStyle = isPrimary && outerAligned ? THEME.aetherCyan : THEME.brassBright;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, g.radius * 0.86, 0, Math.PI * 2);
        ctx.stroke();

        // Outer ring alignment pointer lug at local 0 rad
        ctx.fillStyle = isPrimary && outerAligned ? THEME.aetherCyan : THEME.brassHighlight;
        ctx.beginPath();
        ctx.arc(g.radius * 0.86, 0, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Inner Counter-Rotating Gimbal Ring (Z/C independent rotation)
        ctx.save();
        ctx.rotate(ringInnerAngle);
        ctx.scale(1, 1 - tilt * 0.35);
        ctx.strokeStyle = isPrimary && innerAligned ? THEME.aetherCyan : THEME.copperBright;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, g.radius * 0.62, 0, Math.PI * 2);
        ctx.stroke();

        // Inner ring alignment pointer lug at local 0 rad
        ctx.fillStyle = isPrimary && innerAligned ? THEME.aetherCyan : '#ffd7b5';
        ctx.beginPath();
        ctx.arc(g.radius * 0.62, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Gyroscope Orientation Needle & Crank Arm
        if (isPrimary) {
          // Orientation vector connected to combined ring rotation
          ctx.save();
          ctx.rotate(orientationRad);
          ctx.strokeStyle = bothAligned ? THEME.aetherCyan : 'rgba(245, 214, 138, 0.75)';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(-g.radius * 0.32, 0);
          ctx.lineTo(g.radius * 0.46, 0);
          ctx.stroke();
          ctx.fillStyle = bothAligned ? THEME.aetherCyan : THEME.amberGlow;
          ctx.beginPath();
          ctx.moveTo(g.radius * 0.5, 0);
          ctx.lineTo(g.radius * 0.38, -5);
          ctx.lineTo(g.radius * 0.38, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Crank handle
          ctx.save();
          ctx.rotate(crankA);
          ctx.fillStyle = THEME.copperBright;
          ctx.strokeStyle = THEME.brassHighlight;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(g.radius * 0.42, 0, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        // Central dynamo core
        const coreR = g.radius * 0.22;
        const coreColor =
          bothAligned || stability >= 0.65
            ? g.accent || THEME.aetherCyan
            : stability >= 0.35
            ? THEME.amberGlow
            : '#ff6259';
        const coreGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, coreR);
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.5, coreColor);
        coreGrad.addColorStop(1, 'rgba(16, 127, 138, 0.15)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(0, 0, coreR, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawTargetMarker(ctx, angle, radius, isAligned, idleColor) {
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = isAligned ? THEME.aetherCyan : idleColor;
      if (isAligned && this.glowScale > 0) {
        ctx.shadowColor = THEME.aetherCyan;
        ctx.shadowBlur = 10 * this.glowScale;
      }
      ctx.beginPath();
      ctx.moveTo(radius + 6, -5);
      ctx.lineTo(radius - 4, 0);
      ctx.lineTo(radius + 6, 5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawGyroHudDial(ctx, vw, vh, gyro) {
      const cx = vw - 86;
      const cy = vh - 82;
      const r = 46;
      const stability = gyro.stability;
      const ringColor = gyro.bothAligned
        ? THEME.aetherCyan
        : stability >= 0.65
        ? THEME.aetherCyan
        : stability >= 0.35
        ? THEME.amberGlow
        : '#ff6259';

      ctx.save();
      ctx.translate(cx, cy);

      // Dial housing plate
      ctx.fillStyle = 'rgba(10, 13, 19, 0.86)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = gyro.bothAligned
        ? THEME.aetherCyan
        : gyro.isCranking
        ? THEME.brassHighlight
        : THEME.brassDark;
      ctx.stroke();

      // Stability progress arc
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, r + 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * stability);
      ctx.stroke();

      // Target alignment notch markers
      const tOuter = (gyro.targetOuterDeg * Math.PI) / 180;
      const tInner = (gyro.targetInnerDeg * Math.PI) / 180;
      this._drawTargetMarker(ctx, tOuter, r - 4, gyro.outerAligned, THEME.brassHighlight);
      this._drawTargetMarker(ctx, tInner, r * 0.56, gyro.innerAligned, THEME.copperBright);

      // Independent Outer Ring (Q/E)
      ctx.save();
      ctx.rotate(gyro.outerAngle);
      ctx.strokeStyle = gyro.outerAligned ? THEME.aetherCyan : THEME.brassBright;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([13, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = gyro.outerAligned ? THEME.aetherCyan : THEME.brassHighlight;
      ctx.beginPath();
      ctx.arc(r * 0.76, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Independent Inner Ring (Z/C)
      ctx.save();
      ctx.rotate(gyro.innerAngle);
      ctx.strokeStyle = gyro.innerAligned ? THEME.aetherCyan : THEME.copperBright;
      ctx.lineWidth = 3;
      ctx.setLineDash([9, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = gyro.innerAligned ? THEME.aetherCyan : '#ffd7b5';
      ctx.beginPath();
      ctx.arc(r * 0.48, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Combined Orientation Needle
      ctx.save();
      ctx.rotate(gyro.orientationRad);
      ctx.strokeStyle = gyro.bothAligned ? THEME.aetherCyan : THEME.ivory;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.34, 0);
      ctx.stroke();
      ctx.restore();

      // Center pivot
      ctx.fillStyle = ringColor;
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // 3-step activation cycle indicator pips at top of dial
      const step = gyro.cycleStep || 0;
      for (let p = 0; p < 3; p += 1) {
        const px = (p - 1) * 12;
        const py = -r - 18;
        const lit = p < step;
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = gyro.reversalNoticeActive
          ? THEME.aetherCyan
          : lit
          ? THEME.amberGlow
          : 'rgba(255, 255, 255, 0.14)';
        ctx.fill();
        ctx.strokeStyle = THEME.brassMid;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Angle & Alignment Status Caption
      ctx.fillStyle = gyro.bothAligned ? THEME.aetherCyan : THEME.ivory;
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      const caption = gyro.bothAligned
        ? 'ALIGNED 100%'
        : `O:${String(gyro.outerDeg).padStart(3, '0')}° I:${String(gyro.innerDeg).padStart(3, '0')}°`;
      ctx.fillText(caption, 0, r + 24);

      ctx.restore();
    }

    _drawConveyors(ctx, conveyors, time) {
      for (const c of conveyors) {
        const dirSign = c.effectiveDirX ?? (c.dirX >= 0 ? 1 : -1);
        const beltOffset = c.beltOffset ?? time * (c.speed || 175) * 0.42 * dirSign;
        const gearAngle = c.gearAngle ?? time * 2.5 * dirSign;
        const cx = c.x + c.w * 0.5;
        const cy = c.y + c.h * 0.5;
        const halfW = c.w * 0.5;
        const halfH = c.h * 0.5;
        const isSurging = Boolean(c.isSurging);

        ctx.save();

        // Guide track rail behind moving conveyor platforms
        if (c.moveRange > 0) {
          const rx1 =
            c.moveAxis === 'x' ? c.baseX + halfW - c.moveRange : c.baseX + halfW;
          const rx2 =
            c.moveAxis === 'x' ? c.baseX + halfW + c.moveRange : c.baseX + halfW;
          const ry1 =
            c.moveAxis === 'y' ? c.baseY + halfH - c.moveRange : c.baseY + halfH;
          const ry2 =
            c.moveAxis === 'y' ? c.baseY + halfH + c.moveRange : c.baseY + halfH;

          ctx.strokeStyle = 'rgba(219, 176, 92, 0.28)';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(rx1, ry1);
          ctx.lineTo(rx2, ry2);
          ctx.stroke();

          ctx.fillStyle = THEME.brassBright;
          ctx.beginPath();
          ctx.arc(rx1, ry1, 5, 0, Math.PI * 2);
          ctx.arc(rx2, ry2, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.translate(cx, cy);
        ctx.rotate(c.tiltAngle || 0);

        // Soft cast drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(-halfW + 6, -halfH + 8, c.w, c.h);

        // Conveyor bed
        ctx.fillStyle = '#14171f';
        ctx.fillRect(-halfW, -halfH, c.w, c.h);

        // Animated ribbed belt texture & directional chevrons
        ctx.save();
        ctx.beginPath();
        ctx.rect(-halfW + 4, -halfH + 4, c.w - 8, c.h - 8);
        ctx.clip();

        const spacing = 26;
        const offset = ((beltOffset % spacing) + spacing) % spacing;
        const chevronColor =
          isSurging && c.stabilityReverse
            ? '#ff6259'
            : dirSign > 0
            ? THEME.amberGlow
            : THEME.aetherCyan;

        for (let sx = -halfW - spacing + offset; sx < halfW + spacing; sx += spacing) {
          // Textured rubber belt rib
          ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
          ctx.fillRect(sx - 3, -halfH + 4, 6, c.h - 8);

          ctx.strokeStyle = 'rgba(219, 176, 92, 0.24)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx, -halfH + 5);
          ctx.lineTo(sx, halfH - 5);
          ctx.stroke();

          // Glowing directional chevron
          ctx.strokeStyle = chevronColor;
          ctx.globalAlpha = 0.78;
          ctx.lineWidth = 2;
          const tip = sx + dirSign * 6;
          const tail = sx - dirSign * 4;
          ctx.beginPath();
          ctx.moveTo(tail, -7);
          ctx.lineTo(tip, 0);
          ctx.lineTo(tail, 7);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.restore();

        // Heavy metallic side rails
        const flashRatio =
          c.reversalFlashTimer > 0 && c.reversalDuration > 0
            ? c.reversalFlashTimer / c.reversalDuration
            : 0;

        // Smooth reversal light wave sweep across conveyor bed
        if (flashRatio > 0) {
          const waveProgress = 1 - flashRatio;
          const waveX = -halfW + waveProgress * c.w;
          const waveGrad = ctx.createLinearGradient(waveX - 45, 0, waveX + 45, 0);
          waveGrad.addColorStop(0, 'rgba(77, 232, 224, 0)');
          waveGrad.addColorStop(0.5, `rgba(77, 232, 224, ${0.55 * flashRatio})`);
          waveGrad.addColorStop(1, 'rgba(77, 232, 224, 0)');
          ctx.fillStyle = waveGrad;
          ctx.fillRect(-halfW + 4, -halfH + 4, c.w - 8, c.h - 8);
        }

        ctx.strokeStyle =
          flashRatio > 0 ? THEME.aetherCyan : isSurging ? THEME.amberGlow : THEME.brassMid;
        ctx.lineWidth = flashRatio > 0 ? 3.5 : 3;
        ctx.strokeRect(-halfW, -halfH, c.w, c.h);

        // Mechanical drive gears at both ends of the conveyor
        const gearRadius = Math.max(12, halfH * 0.74);
        this._drawSingleGear(
          ctx,
          {
            x: -halfW + 14,
            y: 0,
            radius: gearRadius,
            teeth: 8,
            angle: gearAngle,
            metal: 'brass',
          },
          0.95
        );
        this._drawSingleGear(
          ctx,
          {
            x: halfW - 14,
            y: 0,
            radius: gearRadius,
            teeth: 8,
            angle: gearAngle,
            metal: 'brass',
          },
          0.95
        );

        // Expanding reversal gear pulse rings
        if (flashRatio > 0) {
          const pulseR = gearRadius + (1 - flashRatio) * 18;
          ctx.strokeStyle = `rgba(77, 232, 224, ${0.8 * flashRatio})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(-halfW + 14, 0, pulseR, 0, Math.PI * 2);
          ctx.moveTo(halfW - 14 + pulseR, 0);
          ctx.arc(halfW - 14, 0, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Center direction & reversal status indicator badge
        const badgeW = 58;
        const badgeH = 16;
        ctx.fillStyle = 'rgba(9, 11, 16, 0.9)';
        ctx.fillRect(-badgeW * 0.5, -badgeH * 0.5, badgeW, badgeH);
        ctx.strokeStyle =
          flashRatio > 0
            ? THEME.aetherCyan
            : isSurging
            ? THEME.amberGlow
            : dirSign > 0
            ? THEME.brassBright
            : THEME.aetherCyan;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-badgeW * 0.5, -badgeH * 0.5, badgeW, badgeH);

        ctx.fillStyle =
          flashRatio > 0.45
            ? '#ffffff'
            : isSurging && c.stabilityReverse
            ? '#ff6259'
            : dirSign > 0
            ? THEME.amberGlow
            : THEME.aetherCyan;
        ctx.font = 'bold 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const dirTag =
          flashRatio > 0.45 ? 'REV!' : dirSign > 0 ? 'FWD →' : '← REV';
        ctx.fillText(dirTag, 0, 0.5);

        ctx.restore();
      }
    }

    _drawMenuGyroscope(ctx, cx, cy, time, isStandby) {
      const dim = isStandby ? 0.35 : 1;
      const t = isStandby ? 0.4 : time;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = dim;

      const coreGlow = ctx.createRadialGradient(0, 0, 24, 0, 0, 340);
      coreGlow.addColorStop(0, isStandby ? 'rgba(86, 97, 117, 0.2)' : 'rgba(255, 155, 56, 0.24)');
      coreGlow.addColorStop(0.45, 'rgba(77, 232, 224, 0.08)');
      coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 340, 0, Math.PI * 2);
      ctx.fill();

      const planetCount = 4;
      const orbitR = 252;
      for (let i = 0; i < planetCount; i += 1) {
        const a = t * 0.14 + (i * Math.PI * 2) / planetCount;
        this._drawSingleGear(
          ctx,
          {
            x: Math.cos(a) * orbitR,
            y: Math.sin(a) * orbitR,
            radius: 56,
            teeth: 12,
            angle: -t * 0.72 + i,
            metal: i % 2 === 0 ? 'copper' : 'brass',
          },
          0.78
        );
      }

      ctx.save();
      ctx.rotate(t * 0.12);
      ctx.strokeStyle = THEME.brassMid;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 265, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = THEME.brassHighlight;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 48; i += 1) {
        const ta = (i * Math.PI * 2) / 48;
        const r1 = i % 4 === 0 ? 248 : 254;
        const r2 = 274;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ta) * r1, Math.sin(ta) * r1);
        ctx.lineTo(Math.cos(ta) * r2, Math.sin(ta) * r2);
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.rotate(t * 0.25);
      ctx.scale(1, 0.58 + Math.sin(t * 0.7) * 0.14);
      ctx.strokeStyle = THEME.copperBright;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, 0, 218, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = THEME.brassHighlight;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(-t * 0.31 + Math.PI / 3);
      ctx.scale(0.62 + Math.cos(t * 0.65) * 0.14, 1);
      ctx.strokeStyle = THEME.brassBright;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 192, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      this._drawSingleGear(
        ctx,
        {
          x: 0,
          y: 0,
          radius: 132,
          teeth: 20,
          angle: t * 0.4,
          metal: 'iron',
        },
        0.92
      );

      const corePulse = 1 + Math.sin(t * 2.6) * 0.08;
      const core = ctx.createRadialGradient(0, 0, 4, 0, 0, 48 * corePulse);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.4, isStandby ? '#6b778c' : THEME.aetherCyan);
      core.addColorStop(1, 'rgba(16, 127, 138, 0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(0, 0, 48 * corePulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawMovingGears(ctx, movingGears, time = 0) {
      for (const gear of movingGears) {
        ctx.save();
        // Brass guide rail showing gear patrol path
        if (gear.moveRange > 0) {
          const x1 = gear.moveAxis === 'x' ? gear.baseX - gear.moveRange : gear.baseX;
          const x2 = gear.moveAxis === 'x' ? gear.baseX + gear.moveRange : gear.baseX;
          const y1 = gear.moveAxis === 'y' ? gear.baseY - gear.moveRange : gear.baseY;
          const y2 = gear.moveAxis === 'y' ? gear.baseY + gear.moveRange : gear.baseY;

          ctx.strokeStyle = gear.hazardous
            ? 'rgba(255, 98, 89, 0.28)'
            : 'rgba(219, 176, 92, 0.25)';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.fillStyle = gear.hazardous ? '#ff6259' : THEME.brassMid;
          ctx.beginPath();
          ctx.arc(x1, y1, 5, 0, Math.PI * 2);
          ctx.arc(x2, y2, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Solid foreground gear body
        this._drawSingleGear(ctx, gear, 0.98);

        // Hazard, Overdrive, Warning, or Collision Rim Indicator
        const isWarn = gear.hazardPhase === 'WARNING';
        const isOverdrive = gear.hazardPhase === 'OVERDRIVE';
        const isHazard = Boolean(gear.hazardous) || isOverdrive;

        ctx.save();
        ctx.translate(gear.x, gear.y);

        if (isWarn) {
          const pulse = 0.55 + Math.sin(time * 22) * 0.45;
          ctx.setLineDash([7, 5]);
          ctx.lineDashOffset = -time * 40;
          ctx.strokeStyle = `rgba(255, 155, 56, ${pulse})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, gear.radius + 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (isHazard) {
          ctx.strokeStyle = isOverdrive ? '#ff4840' : 'rgba(255, 86, 76, 0.85)';
          ctx.lineWidth = isOverdrive ? 3.8 : 2.6;
          if (this.glowScale > 0) {
            ctx.shadowColor = '#ff5248';
            ctx.shadowBlur = (isOverdrive ? 16 : 9) * this.glowScale;
          }
          ctx.beginPath();
          ctx.arc(0, 0, gear.radius * 0.88, 0, Math.PI * 2);
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Center hazard spark symbol
          ctx.fillStyle = isOverdrive ? '#ff4840' : THEME.amberGlow;
          ctx.beginPath();
          ctx.arc(0, 0, 5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.strokeStyle = gear.flashTimer > 0 ? THEME.aetherCyan : 'rgba(255, 155, 56, 0.45)';
          ctx.lineWidth = gear.flashTimer > 0 ? 3.5 : 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, gear.radius * 0.84, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawHazards(ctx, hazards, time = 0) {
      for (const h of hazards) {
        if (h.type === 'piston') {
          this._drawPistonHazard(ctx, h, time);
        } else if (h.type === 'steam_jet') {
          this._drawSteamJetHazard(ctx, h, time);
        } else if (h.type === 'saw_pendulum') {
          this._drawSawPendulumHazard(ctx, h, time);
        }
      }
    }

    _drawPistonHazard(ctx, h, time) {
      const dx = h.dirX || 0;
      const dy = h.dirY || 1;
      const travel = h.travel || 100;
      const isWarn = h.state === 'WARNING';
      const isActive = h.state === 'STRIKE' || h.state === 'HOLD';
      const jitterX = isWarn ? Math.sin(time * 58) * 2.2 : 0;
      const jitterY = isWarn ? Math.cos(time * 52) * 1.8 : 0;

      ctx.save();

      // Caution stroke guide corridor
      const zoneX = Math.min(h.baseX, h.baseX + dx * travel);
      const zoneY = Math.min(h.baseY, h.baseY + dy * travel);
      const zoneW = h.w + Math.abs(dx * travel);
      const zoneH = h.h + Math.abs(dy * travel);

      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = isActive
        ? 'rgba(255, 86, 76, 0.55)'
        : isWarn
        ? `rgba(255, 155, 56, ${0.45 + Math.sin(time * 18) * 0.3})`
        : 'rgba(219, 176, 92, 0.14)';
      ctx.lineWidth = isWarn || isActive ? 2 : 1.2;
      ctx.strokeRect(zoneX + 2, zoneY + 2, zoneW - 4, zoneH - 4);
      ctx.restore();

      // Extending steel piston rod
      const baseCx = h.baseX + h.w * 0.5;
      const baseCy = h.baseY + h.h * 0.5;
      const headCx = h.x + h.w * 0.5 + jitterX;
      const headCy = h.y + h.h * 0.5 + jitterY;

      ctx.strokeStyle = '#6c778b';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(baseCx - dx * 18, baseCy - dy * 18);
      ctx.lineTo(headCx, headCy);
      ctx.stroke();

      ctx.strokeStyle = '#b9c4d6';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(baseCx - dx * 18, baseCy - dy * 18);
      ctx.lineTo(headCx, headCy);
      ctx.stroke();

      // Fixed mount collar at retracted origin
      ctx.fillStyle = '#1b2029';
      ctx.strokeStyle = isWarn ? THEME.amberGlow : THEME.brassMid;
      ctx.lineWidth = 2;
      ctx.fillRect(h.baseX - 4, h.baseY - 12, h.w + 8, 14);
      ctx.strokeRect(h.baseX - 4, h.baseY - 12, h.w + 8, 14);

      // Warning gauge strip on mount collar
      if (isWarn || isActive) {
        const fill = isActive ? 1 : h.warningRatio || 0;
        ctx.fillStyle = isActive ? '#ff5248' : THEME.amberGlow;
        ctx.fillRect(h.baseX, h.baseY - 9, h.w * fill, 7);
      }

      // Moving crusher head block
      ctx.save();
      ctx.translate(h.x + jitterX, h.y + jitterY);
      const grad = ctx.createLinearGradient(0, 0, h.w, h.h);
      grad.addColorStop(0, '#3a4252');
      grad.addColorStop(0.5, '#202631');
      grad.addColorStop(1, '#12151c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, h.w, h.h);

      // Diagonal hazard caution stripes on crusher head
      ctx.save();
      ctx.beginPath();
      ctx.rect(3, 3, h.w - 6, h.h - 6);
      ctx.clip();
      ctx.strokeStyle = isActive
        ? 'rgba(255, 86, 76, 0.5)'
        : isWarn
        ? 'rgba(255, 165, 56, 0.42)'
        : 'rgba(219, 176, 92, 0.18)';
      ctx.lineWidth = 6;
      for (let sx = -h.h; sx < h.w + h.h; sx += 14) {
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + h.h, h.h);
        ctx.stroke();
      }
      ctx.restore();

      ctx.lineWidth = isActive || isWarn ? 2.8 : 2;
      ctx.strokeStyle = isActive ? '#ff5248' : isWarn ? THEME.amberGlow : THEME.brassBright;
      ctx.strokeRect(0, 0, h.w, h.h);

      // Spike / impact flange teeth on leading strike face
      ctx.fillStyle = isActive ? '#ff6259' : THEME.copperBright;
      const toothCount = 4;
      const step = h.w / toothCount;
      for (let t = 0; t < toothCount; t += 1) {
        const tx = t * step + step * 0.5;
        ctx.beginPath();
        ctx.moveTo(tx - 5, h.h);
        ctx.lineTo(tx, h.h + 7);
        ctx.lineTo(tx + 5, h.h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      ctx.restore();
    }

    _drawSteamJetHazard(ctx, h, time) {
      const isWarn = h.state === 'WARNING';
      const isActive = h.state === 'ACTIVE';
      const nozzleY = (h.dirY || -1) < 0 ? h.y + h.h - 10 : h.y;

      ctx.save();

      // Caution jet column telegraph
      if (isWarn) {
        const pulse = 0.35 + Math.sin(time * 24) * 0.25;
        ctx.fillStyle = `rgba(255, 155, 56, ${0.1 * pulse})`;
        ctx.fillRect(h.x, h.y, h.w, h.h);
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = `rgba(255, 155, 56, ${0.65 * pulse + 0.2})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(h.x + 2, h.y + 2, h.w - 4, h.h - 4);
        ctx.setLineDash([]);
      }

      // Active superheated steam/plasma jet stream
      if (isActive) {
        const jetGrad = ctx.createLinearGradient(0, h.y + h.h, 0, h.y);
        jetGrad.addColorStop(0, 'rgba(255, 130, 56, 0.92)');
        jetGrad.addColorStop(0.35, 'rgba(255, 220, 170, 0.85)');
        jetGrad.addColorStop(0.8, 'rgba(220, 240, 248, 0.55)');
        jetGrad.addColorStop(1, 'rgba(220, 240, 248, 0)');
        ctx.fillStyle = jetGrad;
        ctx.fillRect(h.x + 3, h.y, h.w - 6, h.h);

        // Turbulent inner core plumes
        for (let i = 0; i < 6; i += 1) {
          const offset = ((time * 420 + i * 32) % h.h);
          const py = h.y + h.h - offset;
          const sway = Math.sin(time * 18 + i * 1.9) * (h.w * 0.22);
          ctx.fillStyle = 'rgba(255, 246, 224, 0.7)';
          ctx.beginPath();
          ctx.arc(h.x + h.w * 0.5 + sway, py, 5 + (1 - offset / h.h) * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Brass pressure nozzle housing
      ctx.fillStyle = '#222732';
      ctx.strokeStyle = isActive ? '#ff6259' : isWarn ? THEME.amberGlow : THEME.brassMid;
      ctx.lineWidth = 2;
      ctx.fillRect(h.x - 4, nozzleY, h.w + 8, 14);
      ctx.strokeRect(h.x - 4, nozzleY, h.w + 8, 14);

      if (isWarn || isActive) {
        ctx.fillStyle = isActive ? '#ff5248' : THEME.amberGlow;
        const pct = isActive ? 1 : h.warningRatio || 0;
        ctx.fillRect(h.x, nozzleY + 4, h.w * pct, 6);
      }

      ctx.restore();
    }

    _drawSawPendulumHazard(ctx, h, time) {
      const radius = h.radius || 30;
      const len = h.length || 145;
      const maxA = h.maxAngle || 0.72;
      const isWarn = h.state === 'WARNING';

      ctx.save();

      // Dashed swing arc track
      ctx.save();
      ctx.setLineDash([6, 8]);
      ctx.strokeStyle = isWarn
        ? 'rgba(255, 155, 56, 0.42)'
        : 'rgba(219, 176, 92, 0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(
        h.pivotX,
        h.pivotY,
        len,
        Math.PI * 0.5 - maxA,
        Math.PI * 0.5 + maxA
      );
      ctx.stroke();
      ctx.restore();

      // Double suspension strut
      ctx.strokeStyle = '#5a6478';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(h.pivotX, h.pivotY);
      ctx.lineTo(h.x, h.y);
      ctx.stroke();

      ctx.strokeStyle = THEME.brassMid;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Brass ceiling pivot hub
      ctx.fillStyle = '#1b2029';
      ctx.strokeStyle = THEME.brassBright;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(h.pivotX, h.pivotY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Rotating serrated pendulum saw-blade
      ctx.translate(h.x, h.y);
      if (isWarn) {
        const pulse = 0.5 + Math.sin(time * 24) * 0.4;
        ctx.strokeStyle = `rgba(255, 155, 56, ${pulse})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.rotate(h.bladeAngle || 0);
      const teeth = 12;
      const step = (Math.PI * 2) / teeth;
      ctx.beginPath();
      for (let i = 0; i < teeth; i += 1) {
        const a0 = i * step;
        const a1 = a0 + step * 0.55;
        ctx.lineTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
        ctx.lineTo(Math.cos(a1) * (radius * 0.72), Math.sin(a1) * (radius * 0.72));
      }
      ctx.closePath();

      const bladeGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, radius);
      bladeGrad.addColorStop(0, '#444c5c');
      bladeGrad.addColorStop(0.65, '#8b96aa');
      bladeGrad.addColorStop(1, '#ff6259');
      ctx.fillStyle = bladeGrad;
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#ff5248';
      ctx.stroke();

      ctx.fillStyle = '#1a1e26';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = THEME.brassHighlight;
      ctx.stroke();

      ctx.restore();
    }

    _drawGears(ctx, gears, layer) {
      for (const gear of gears) {
        if (gear.layer !== layer) continue;
        this._drawSingleGear(ctx, gear, layer === 'back' ? 0.45 : 0.75);
      }
    }

    _drawSingleGear(ctx, gear, alpha) {
      const palette = METAL_PALETTES[gear.metal] || METAL_PALETTES.brass;
      const { x, y, radius, teeth, angle } = gear;
      const innerR = radius * 0.84;
      const hubR = radius * 0.3;
      const toothAngle = (Math.PI * 2) / teeth;

      ctx.save();
      ctx.translate(x, y);

      // Subtle gear drop shadow
      ctx.save();
      ctx.translate(5, 7);
      ctx.globalAlpha = alpha * 0.4;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.rotate(angle);
      ctx.globalAlpha = alpha;

      ctx.beginPath();
      for (let i = 0; i < teeth; i += 1) {
        const a0 = i * toothAngle;
        const a1 = a0 + toothAngle * 0.22;
        const a2 = a0 + toothAngle * 0.36;
        const a3 = a0 + toothAngle * 0.64;
        const a4 = a0 + toothAngle * 0.78;

        if (i === 0) {
          ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        } else {
          ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        }
        ctx.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
        ctx.lineTo(Math.cos(a2) * radius, Math.sin(a2) * radius);
        ctx.lineTo(Math.cos(a3) * radius, Math.sin(a3) * radius);
        ctx.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(-radius * 0.2, -radius * 0.2, hubR * 0.4, 0, 0, radius);
      grad.addColorStop(0, palette.highlight);
      grad.addColorStop(0.35, palette.rim);
      grad.addColorStop(1, palette.body);

      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, innerR * 0.74, 0, Math.PI * 2);
      ctx.fillStyle = '#0e1117';
      ctx.fill();
      ctx.strokeStyle = palette.rim;
      ctx.lineWidth = 2;
      ctx.stroke();

      const spokes = 4;
      ctx.strokeStyle = palette.body;
      ctx.lineWidth = Math.max(5, radius * 0.1);
      for (let s = 0; s < spokes; s += 1) {
        const sa = (s * Math.PI * 2) / spokes;
        ctx.beginPath();
        ctx.moveTo(Math.cos(sa) * hubR * 0.7, Math.sin(sa) * hubR * 0.7);
        ctx.lineTo(Math.cos(sa) * innerR * 0.75, Math.sin(sa) * innerR * 0.75);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 0, hubR, 0, Math.PI * 2);
      ctx.fillStyle = palette.hub;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = palette.rim;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, hubR * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = palette.highlight;
      ctx.fill();

      ctx.restore();
    }

    _drawConduits(ctx, nodes, time) {
      if (nodes.length < 2) return;

      ctx.save();
      for (let i = 0; i < nodes.length; i += 1) {
        const a = nodes[i];
        const b = nodes[(i + 1) % nodes.length];
        const bothAttuned = a.attuned && b.attuned;

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);

        if (bothAttuned) {
          ctx.strokeStyle = 'rgba(77, 232, 224, 0.55)';
          ctx.lineWidth = 3.5;
          ctx.shadowColor = THEME.aetherCyan;
          ctx.shadowBlur = 12 * this.glowScale;
        } else {
          ctx.setLineDash([8, 10]);
          ctx.lineDashOffset = -time * 24;
          ctx.strokeStyle = 'rgba(219, 176, 92, 0.18)';
          ctx.lineWidth = 1.5;
          ctx.shadowBlur = 0;
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    _drawArenaFrame(ctx, w, h, level) {
      const pad = GAME_CONFIG.arenaPadding;
      const innerW = w - pad * 2;
      const innerH = h - pad * 2;

      ctx.save();
      ctx.strokeStyle = THEME.brassDark;
      ctx.lineWidth = 8;
      ctx.strokeRect(pad, pad, innerW, innerH);

      ctx.strokeStyle = level.accentColor;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad + 7, pad + 7, innerW - 14, innerH - 14);
      ctx.globalAlpha = 1;

      const corners = [
        [pad, pad],
        [w - pad, pad],
        [pad, h - pad],
        [w - pad, h - pad],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fillStyle = THEME.brassBright;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#111318';
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPlatforms(ctx, platforms, accentColor, time = 0, balancePulse = 0) {
      for (const plat of platforms) {
        if (plat.moveRange > 0) {
          const baseCx = plat.baseX + plat.w * 0.5;
          const baseCy = plat.baseY + plat.h * 0.5;
          const x1 = plat.moveAxis === 'x' ? baseCx - plat.moveRange : baseCx;
          const x2 = plat.moveAxis === 'x' ? baseCx + plat.moveRange : baseCx;
          const y1 = plat.moveAxis === 'y' ? baseCy - plat.moveRange : baseCy;
          const y2 = plat.moveAxis === 'y' ? baseCy + plat.moveRange : baseCy;

          ctx.save();
          ctx.setLineDash([6, 6]);
          ctx.strokeStyle = 'rgba(219, 176, 92, 0.34)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = THEME.brassMid;
          ctx.beginPath();
          ctx.arc(x1, y1, 4.5, 0, Math.PI * 2);
          ctx.arc(x2, y2, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const palette = METAL_PALETTES[plat.metal] || METAL_PALETTES.brass;
        const cx = plat.x + plat.w * 0.5;
        const cy = plat.y + plat.h * 0.5;
        const halfW = plat.w * 0.5;
        const halfH = plat.h * 0.5;
        const tilt = plat.tiltAngle || 0;
        const stab = plat.gyroLinked ? (plat.stabilityRatio ?? 1) : 1;
        const isUnstable = Boolean(plat.isUnstable);
        const uPhase = plat.unstablePhase || 'SOLID';
        const shudderX = uPhase === 'WARNING' ? Math.sin(time * 58) * 2.5 : 0;

        if (plat.collapsed) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(tilt);
          ctx.setLineDash([7, 7]);
          ctx.strokeStyle = 'rgba(255, 98, 89, 0.42)';
          ctx.lineWidth = 2;
          ctx.strokeRect(-halfW, -halfH, plat.w, plat.h);
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(255, 98, 89, 0.72)';
          ctx.font = 'bold 10px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('COLLAPSED', 0, 0);
          ctx.restore();
          continue;
        }

        ctx.save();
        ctx.translate(cx + shudderX, cy);
        const baseAlpha =
          uPhase === 'RECOVERING' ? Math.max(0.35, 1 - (plat.warningRatio || 0)) : 1;
        ctx.globalAlpha = baseAlpha;

        // Central hydraulic stabilizer fulcrum for gyro-linked platforms
        if (plat.gyroLinked) {
          ctx.fillStyle = '#171b24';
          ctx.strokeStyle = isUnstable ? '#ff6259' : THEME.brassMid;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-14, halfH + 14);
          ctx.lineTo(0, 0);
          ctx.lineTo(14, halfH + 14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isUnstable ? '#ff6259' : THEME.aetherCyan;
          ctx.beginPath();
          ctx.arc(0, halfH + 4, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.rotate(tilt);

        // Deep drop shadow below platform
        ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
        ctx.fillRect(-halfW + 8, -halfH + 11, plat.w, plat.h);

        // Support brackets underneath
        ctx.fillStyle = '#161a22';
        ctx.fillRect(-halfW + 14, halfH, 16, 10);
        ctx.fillRect(halfW - 30, halfH, 16, 10);

        // Main steel deck brushed-metal gradient
        const grad = ctx.createLinearGradient(-halfW * 0.3, -halfH, halfW * 0.3, halfH);
        grad.addColorStop(0, '#3d4557');
        grad.addColorStop(0.24, '#272d39');
        grad.addColorStop(0.62, '#1d222c');
        grad.addColorStop(1, '#11141b');
        ctx.fillStyle = grad;
        ctx.fillRect(-halfW, -halfH, plat.w, plat.h);

        // Top metallic specular edge highlight
        ctx.fillStyle = 'rgba(246, 216, 140, 0.14)';
        ctx.fillRect(-halfW + 3, -halfH + 1, plat.w - 6, 2);

        // Balance sync harmonic rim pulse
        if (plat.gyroLinked && balancePulse > 0) {
          ctx.strokeStyle = `rgba(77, 232, 224, ${Math.min(0.95, balancePulse * 1.2)})`;
          ctx.lineWidth = 4;
          ctx.strokeRect(-halfW - 2, -halfH - 2, plat.w + 4, plat.h + 4);
        }

        // Industrial hazard/diamond deck stripes
        ctx.save();
        ctx.beginPath();
        ctx.rect(-halfW + 4, -halfH + 4, plat.w - 8, plat.h - 8);
        ctx.clip();
        ctx.strokeStyle = isUnstable
          ? `rgba(255, 98, 89, ${0.14 + Math.sin(time * 10) * 0.08})`
          : 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 4;
        for (let sx = -halfW - 40; sx < halfW + 40; sx += 18) {
          ctx.beginPath();
          ctx.moveTo(sx, -halfH);
          ctx.lineTo(sx + 20, halfH);
          ctx.stroke();
        }
        ctx.restore();

        // Metallic trim border
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isUnstable ? '#ff6259' : palette.rim;
        ctx.strokeRect(-halfW, -halfH, plat.w, plat.h);

        // Glowing accent strip along upper edge (reflects gyro-linked stability)
        const stripColor = plat.gyroLinked
          ? isUnstable
            ? '#ff6259'
            : stab >= 0.65
            ? THEME.aetherCyan
            : THEME.amberGlow
          : accentColor;
        ctx.fillStyle = stripColor;
        ctx.globalAlpha = baseAlpha * (plat.gyroLinked ? 0.9 : 0.55);
        ctx.fillRect(-halfW + 10, -halfH + 2, plat.w - 20, plat.gyroLinked ? 3 : 2);
        ctx.globalAlpha = baseAlpha;

        // Rivets
        ctx.fillStyle = palette.highlight;
        for (let rx = -halfW + 12; rx <= halfW - 12; rx += 32) {
          ctx.beginPath();
          ctx.arc(rx, halfH - 8, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Platform Angle & Balance Spirit Indicator on gyro-linked or unstable platforms
        if (plat.gyroLinked || plat.unstable) {
          ctx.fillStyle = 'rgba(9, 11, 16, 0.85)';
          ctx.fillRect(-38, -9, 76, 18);
          ctx.strokeStyle = uPhase === 'WARNING' ? '#ff6259' : stripColor;
          ctx.lineWidth = 1;
          ctx.strokeRect(-38, -9, 76, 18);

          if (uPhase === 'WARNING') {
            ctx.fillStyle = 'rgba(255, 98, 89, 0.42)';
            ctx.fillRect(-37, -8, 74 * (plat.warningRatio || 0), 16);
          }

          const deg = plat.tiltDeg || 0;
          const degText = `${deg > 0 ? '+' : ''}${deg}°`;
          ctx.fillStyle = uPhase === 'WARNING' ? '#ff9b36' : stripColor;
          ctx.font = 'bold 10px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const badge =
            uPhase === 'WARNING'
              ? 'DROP!'
              : plat.unstable
              ? `FRAG ${degText}`
              : isUnstable
              ? `WARN ${degText}`
              : `BAL ${degText}`;
          ctx.fillText(badge, 0, 0.5);
        }

        ctx.restore();
      }
    }

    _drawPillars(ctx, pillars) {
      for (const p of pillars) {
        ctx.save();

        // Cast shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.fillRect(p.x + 8, p.y + 10, p.w, p.h);

        const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
        grad.addColorStop(0, '#313846');
        grad.addColorStop(0.5, '#1d222c');
        grad.addColorStop(1, '#101319');

        ctx.fillStyle = grad;
        ctx.fillRect(p.x, p.y, p.w, p.h);

        ctx.lineWidth = 2;
        ctx.strokeStyle = THEME.brassMid;
        ctx.strokeRect(p.x, p.y, p.w, p.h);

        // Specular bevel line
        ctx.strokeStyle = 'rgba(246, 216, 140, 0.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x + 2, p.y + p.h - 2);
        ctx.lineTo(p.x + 2, p.y + 2);
        ctx.lineTo(p.x + p.w - 2, p.y + 2);
        ctx.stroke();

        const inset = 7;
        const pts = [
          [p.x + inset, p.y + inset],
          [p.x + p.w - inset, p.y + inset],
          [p.x + inset, p.y + p.h - inset],
          [p.x + p.w - inset, p.y + p.h - inset],
        ];
        ctx.fillStyle = THEME.brassHighlight;
        for (const [rx, ry] of pts) {
          ctx.beginPath();
          ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawVents(ctx, vents) {
      for (const vent of vents) {
        ctx.save();
        ctx.translate(vent.x, vent.y);
        ctx.rotate(vent.angle + Math.PI / 2);

        ctx.fillStyle = '#252a34';
        ctx.strokeStyle = THEME.copperMid;
        ctx.lineWidth = 2;
        ctx.fillRect(-13, -7, 26, 14);
        ctx.strokeRect(-13, -7, 26, 14);

        ctx.fillStyle = THEME.amberGlow;
        ctx.globalAlpha = 0.65;
        ctx.fillRect(-7, -3, 14, 4);
        ctx.restore();
      }
    }

    _drawNodes(ctx, nodes, time) {
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        const pulse = 1 + Math.sin(time * 3.4 + i) * 0.08;
        const r = node.radius * pulse;
        const activeColor = node.attuned ? THEME.aetherCyan : THEME.amberGlow;

        ctx.save();
        ctx.translate(node.x, node.y);

        // Soft floor shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(3, 6, r * 0.9, r * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();

        const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.2);
        halo.addColorStop(
          0,
          node.attuned ? 'rgba(77, 232, 224, 0.52)' : 'rgba(255, 155, 56, 0.44)'
        );
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.rotate(time * (node.attuned ? 1.8 : 0.9));
        ctx.strokeStyle = node.attuned ? THEME.aetherCyan : THEME.brassBright;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        const orb = ctx.createRadialGradient(-r * 0.25, -r * 0.25, 2, 0, 0, r);
        orb.addColorStop(0, '#ffffff');
        orb.addColorStop(0.45, activeColor);
        orb.addColorStop(1, node.attuned ? '#0d4e57' : '#5e2b0d');

        ctx.fillStyle = orb;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawJoltPressureOverlay(ctx, vw, vh, jolt, time) {
      const boxW = 168;
      const boxH = 44;
      const x = 48;
      const y = vh - 96;
      const isImpact = jolt.phase === 'IMPACT';
      const isWarn = jolt.phase === 'WARNING';
      const borderColor = isImpact
        ? '#ff6259'
        : isWarn
        ? THEME.amberGlow
        : THEME.brassDark;
      const fillColor = isImpact
        ? '#ff6259'
        : isWarn
        ? THEME.amberGlow
        : THEME.aetherCyan;

      ctx.save();
      // Impact perimeter flash
      if (isImpact) {
        ctx.strokeStyle = `rgba(255, 98, 89, ${0.32 * jolt.vibrationStrength})`;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, vw - 10, vh - 10);
      }

      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(10, 13, 19, 0.84)';
      ctx.fillRect(0, 0, boxW, boxH);
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = isImpact || isWarn ? 2 : 1.5;
      ctx.strokeRect(0, 0, boxW, boxH);

      const blink = isWarn ? 0.55 + Math.sin(time * 16) * 0.45 : 1;
      ctx.globalAlpha = blink;
      ctx.fillStyle = isImpact ? '#ff6259' : isWarn ? THEME.amberGlow : THEME.brassHighlight;
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'left';
      const label = isImpact
        ? 'JOLT IMPACT!'
        : isWarn
        ? 'TREMOR INCOMING'
        : `JOLT LOAD • T${Math.min(5, 1 + Math.floor(jolt.escalation * 4))}`;
      ctx.fillText(label, 10, 16);
      ctx.globalAlpha = 1;

      // Pressure bar
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(10, 24, boxW - 20, 9);
      ctx.fillStyle = fillColor;
      ctx.fillRect(10, 24, (boxW - 20) * Math.max(0.04, jolt.pressure), 9);

      ctx.restore();
    }

    _drawWindOverlay(ctx, vw, vh, wind, time) {
      const lull = wind.lullFactor ?? 0;
      const strength = Math.min(1, Math.abs(wind.signedForce));

      ctx.save();

      // Calm period atmosphere: tranquil cool cyan-silver mist wash
      if (lull > 0.08) {
        const calmGrad = ctx.createLinearGradient(0, 0, 0, vh);
        calmGrad.addColorStop(0, `rgba(92, 212, 224, ${0.075 * lull})`);
        calmGrad.addColorStop(0.5, `rgba(140, 225, 235, ${0.04 * lull})`);
        calmGrad.addColorStop(1, `rgba(60, 150, 170, ${0.06 * lull})`);
        ctx.fillStyle = calmGrad;
        ctx.fillRect(0, 0, vw, vh);
      }

      // Active wind/gust ribbons (fade smoothly during calm lulls)
      if (strength >= 0.1) {
        const dir = wind.signedForce >= 0 ? 1 : -1;
        const ribbonCount = wind.label === 'GUST' ? 6 : 4;
        const speed = (140 + strength * 360) * dir;

        for (let i = 0; i < ribbonCount; i += 1) {
          const baseY = 105 + i * 112;
          const travel =
            (((time * speed + i * 260) % (vw + 320)) + (vw + 320)) % (vw + 320) - 160;
          const len = 110 + strength * 140;

          const grad = ctx.createLinearGradient(
            travel - len * 0.5,
            baseY,
            travel + len * 0.5,
            baseY
          );
          const ribbonTint =
            wind.label === 'GUST' ? '255, 198, 122' : '180, 235, 235';
          grad.addColorStop(0, `rgba(${ribbonTint}, 0)`);
          grad.addColorStop(0.5, `rgba(${ribbonTint}, ${0.06 + strength * 0.15})`);
          grad.addColorStop(1, `rgba(${ribbonTint}, 0)`);

          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6 + strength * 1.5;
          ctx.beginPath();
          for (let s = 0; s <= 12; s += 1) {
            const t = s / 12;
            const sx = travel - len * 0.5 + t * len;
            const sy =
              baseY + Math.sin(t * Math.PI * 2 + time * 4 + i) * (5 + strength * 7);
            if (s === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    _drawParticles(ctx, particles) {
      for (const pt of particles) {
        const t = pt.life / pt.maxLife;
        const alpha = Math.max(0, 1 - t);
        const baseAlpha = alpha * pt.alpha;
        if (baseAlpha <= 0.01) continue;

        ctx.save();
        ctx.globalAlpha = baseAlpha;
        if (pt.streak) {
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = pt.size;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x - pt.vx * 0.045, pt.y - pt.vy * 0.045);
          ctx.stroke();
        } else {
          const r = pt.size * (pt.grow ? 1 + t * 1.4 : 1 - t * 0.35);
          ctx.fillStyle = pt.color;
          // Fast layered halo replaces expensive per-particle shadowBlur
          if (pt.glow && this.glowScale > 0) {
            ctx.globalAlpha = baseAlpha * 0.25 * this.glowScale;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, r * 2.25, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = baseAlpha;
          }
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawShockwaves(ctx, shockwaves) {
      for (const sw of shockwaves) {
        const progress = sw.age / sw.duration;
        const alpha = Math.max(0, 1 - progress);
        const radius = sw.startRadius + (sw.endRadius - sw.startRadius) * progress;

        ctx.save();
        ctx.globalAlpha = alpha * 0.8;
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 3 * (1 - progress * 0.6);
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 14 * this.glowScale;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawPlayer(ctx, player, time) {
      const {
        x,
        y,
        width,
        height,
        facing,
        animState,
        walkPhase,
        scaleX,
        scaleY,
        onGround,
        vy,
      } = player;
      const halfH = height * 0.5;
      const feetY = y + halfH;

      const idleBob = animState === 'idle' ? Math.sin(time * 3.2) * 1.4 : 0;
      const walkBob = animState === 'walk' ? Math.abs(Math.sin(walkPhase * 2)) * -2.6 : 0;
      const stride = animState === 'walk' ? Math.sin(walkPhase) : 0;
      const airTilt = animState === 'jump' ? -0.09 : animState === 'fall' ? 0.08 : 0;

      ctx.save();
      ctx.translate(x, feetY);

      if (player.reconstituteTimer > 0) {
        const beamAlpha = Math.max(0.25, player.reconstituteTimer / 0.72);
        const beamGrad = ctx.createLinearGradient(0, -height - 40, 0, 10);
        beamGrad.addColorStop(0, 'rgba(77, 232, 224, 0)');
        beamGrad.addColorStop(0.5, `rgba(77, 232, 224, ${0.55 * beamAlpha})`);
        beamGrad.addColorStop(1, `rgba(255, 155, 56, ${0.45 * beamAlpha})`);
        ctx.fillStyle = beamGrad;
        ctx.fillRect(-22, -height - 32, 44, height + 36);
        ctx.globalAlpha = 0.28;
      } else if (player.invulnTimer > 0) {
        ctx.globalAlpha = Math.sin(time * 28) > 0 ? 0.52 : 0.96;
      }

      if (player.hitFlashTimer > 0) {
        ctx.strokeStyle = `rgba(255, 86, 76, ${Math.min(0.95, player.hitFlashTimer * 3.5)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, -height * 0.5, 34, 0, Math.PI * 2);
        ctx.stroke();
      } else if (player.recovering) {
        ctx.strokeStyle = `rgba(77, 232, 224, ${0.38 + Math.sin(time * 8) * 0.18})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -height * 0.5, 30, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Floor contact shadow when near/on ground
      ctx.save();
      ctx.globalAlpha = onGround ? 0.52 : 0.24;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.ellipse(0, 2, width * 0.62, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Anchor squash/stretch & facing at feet
      ctx.scale(facing * scaleX, scaleY);
      ctx.rotate(airTilt + stride * 0.04);

      // Subtle engineer lantern/goggle aura
      const aura = ctx.createRadialGradient(4, -height * 0.62, 4, 4, -height * 0.62, 46);
      aura.addColorStop(0, 'rgba(77, 232, 224, 0.22)');
      aura.addColorStop(1, 'rgba(77, 232, 224, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(4, -height * 0.62, 46, 0, Math.PI * 2);
      ctx.fill();

      const bodyY = -height * 0.52 + idleBob + walkBob;

      // 1. Steam-Aether Backpack (behind torso)
      ctx.save();
      ctx.translate(-11, bodyY - 2);
      ctx.fillStyle = '#3a2417';
      ctx.strokeStyle = THEME.brassMid;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-8, -11, 11, 22);
      ctx.strokeRect(-8, -11, 11, 22);

      // Glowing cyan aether pressure cylinder
      ctx.fillStyle = THEME.aetherCyan;
      if (this.glowScale > 0) {
        ctx.shadowColor = THEME.aetherCyan;
        ctx.shadowBlur = 8 * this.glowScale;
      }
      ctx.fillRect(-5, -7, 4, 14);
      ctx.shadowBlur = 0;

      // Brass pressure cap
      ctx.fillStyle = THEME.brassHighlight;
      ctx.fillRect(-7, -14, 9, 3);

      // Jump thruster flame from backpack exhaust
      if (!onGround && vy < -40) {
        const flameH = 11 + Math.sin(time * 36) * 4;
        const jetGrad = ctx.createLinearGradient(0, 11, 0, 11 + flameH);
        jetGrad.addColorStop(0, 'rgba(77, 232, 224, 0.92)');
        jetGrad.addColorStop(0.55, 'rgba(255, 155, 56, 0.78)');
        jetGrad.addColorStop(1, 'rgba(255, 155, 56, 0)');
        ctx.fillStyle = jetGrad;
        ctx.beginPath();
        ctx.moveTo(-7, 11);
        ctx.lineTo(-3, 11 + flameH);
        ctx.lineTo(1, 11);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 2. Back Leg + Boot
      const backLegAngle =
        animState === 'walk'
          ? -stride * 0.58
          : animState === 'jump'
          ? 0.36
          : animState === 'fall'
          ? -0.22
          : -0.06;
      this._drawEngineerLeg(ctx, -3, -18 + idleBob * 0.4, backLegAngle, false);

      // 3. Flared Trench Coat Tail
      ctx.save();
      ctx.translate(-3, bodyY + 5);
      const tailFlutter =
        animState === 'walk'
          ? -0.18 - Math.abs(stride) * 0.14
          : !onGround
          ? -0.28
          : Math.sin(time * 2.4) * 0.03;
      ctx.rotate(tailFlutter);
      ctx.fillStyle = '#1b2029';
      ctx.strokeStyle = THEME.copperMid;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(7, -4);
      ctx.lineTo(5, 14);
      ctx.lineTo(-12, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // 4. Front Leg + Boot
      const frontLegAngle =
        animState === 'walk'
          ? stride * 0.58
          : animState === 'jump'
          ? -0.34
          : animState === 'fall'
          ? 0.24
          : 0.06;
      this._drawEngineerLeg(ctx, 3, -18 + idleBob * 0.4, frontLegAngle, true);

      // 5. Armored Torso & Brass Chestplate
      ctx.save();
      ctx.translate(0, bodyY);

      const torsoGrad = ctx.createLinearGradient(-9, -12, 9, 10);
      torsoGrad.addColorStop(0, '#2c3342');
      torsoGrad.addColorStop(1, '#181c24');
      ctx.fillStyle = torsoGrad;
      ctx.strokeStyle = THEME.brassMid;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-9, -11, 18, 22);
      ctx.strokeRect(-9, -11, 18, 22);

      // Copper leather harness & chest core gauge
      ctx.fillStyle = THEME.copperMid;
      ctx.fillRect(-9, 3, 18, 4);
      ctx.fillStyle = THEME.brassHighlight;
      ctx.fillRect(-2, 2, 5, 6);

      // Glowing chest pilot light
      ctx.fillStyle = THEME.aetherCyan;
      ctx.beginPath();
      ctx.arc(3, -4, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Brass shoulder pauldron
      ctx.fillStyle = THEME.brassBright;
      ctx.beginPath();
      ctx.arc(0, -9, 6.2, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = '#15181f';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // 6. Engineer Helmet & Glowing Brass Goggles
      ctx.save();
      ctx.translate(1, bodyY - 19 + idleBob * 0.4);

      // Head / face shadow
      ctx.fillStyle = '#252932';
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();

      // Copper dome helmet
      const helmGrad = ctx.createLinearGradient(-10, -10, 10, 4);
      helmGrad.addColorStop(0, THEME.brassHighlight);
      helmGrad.addColorStop(0.45, THEME.copperBright);
      helmGrad.addColorStop(1, THEME.copperDark);
      ctx.fillStyle = helmGrad;
      ctx.beginPath();
      ctx.arc(0, -2, 10.5, Math.PI, 0);
      ctx.lineTo(12, 0);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#14110e';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Goggle strap & brass frame
      ctx.fillStyle = THEME.brassDark;
      ctx.fillRect(-9, -2, 18, 5);

      // Glowing cyan goggle lens
      ctx.fillStyle = THEME.aetherCyan;
      if (this.glowScale > 0) {
        ctx.shadowColor = THEME.aetherCyan;
        ctx.shadowBlur = 9 * this.glowScale;
      }
      ctx.beginPath();
      ctx.arc(5, 0.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.lineWidth = 1.6;
      ctx.strokeStyle = THEME.brassHighlight;
      ctx.stroke();

      // Specular glint on goggle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6.2, -0.7, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 7. Front Articulated Arm + Brass Clockwork Wrench
      const armAngle =
        animState === 'walk'
          ? -stride * 0.52
          : animState === 'jump'
          ? -0.95
          : animState === 'fall'
          ? -0.45
          : Math.sin(time * 3.2) * 0.06;

      ctx.save();
      ctx.translate(1, bodyY - 7);
      ctx.rotate(armAngle);

      // Sleeve & gauntlet
      ctx.fillStyle = '#252b36';
      ctx.strokeStyle = THEME.brassMid;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-3, 0, 6, 13);
      ctx.strokeRect(-3, 0, 6, 13);

      // Copper glove
      ctx.fillStyle = THEME.copperBright;
      ctx.beginPath();
      ctx.arc(0, 14, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Brass Clockwork Wrench held forward
      ctx.save();
      ctx.translate(1, 14);
      ctx.rotate(-0.35);
      ctx.fillStyle = THEME.brassBright;
      ctx.fillRect(0, -1.8, 16, 3.6);
      // Wrench jaw head
      ctx.fillStyle = THEME.brassHighlight;
      ctx.beginPath();
      ctx.arc(17, 0, 4.8, 0.55, Math.PI * 2 - 0.55);
      ctx.lineTo(15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
      ctx.restore();
    }

    _drawEngineerLeg(ctx, hipX, hipY, angle, isFront) {
      ctx.save();
      ctx.translate(hipX, hipY);
      ctx.rotate(angle);

      // Trouser leg
      ctx.fillStyle = isFront ? '#222834' : '#161a22';
      ctx.strokeStyle = '#0c0e13';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-3.5, 0, 7, 11);
      ctx.strokeRect(-3.5, 0, 7, 11);

      // Brass knee guard
      ctx.fillStyle = isFront ? THEME.brassBright : THEME.brassDark;
      ctx.fillRect(-3.8, 7, 7.6, 3.2);

      // Heavy steel & copper engineer boot
      ctx.fillStyle = isFront ? THEME.copperMid : THEME.copperDark;
      ctx.fillRect(-3.5, 11, 9.5, 6.5);
      ctx.fillStyle = isFront ? THEME.brassHighlight : THEME.brassMid;
      ctx.fillRect(2, 12.5, 4.5, 4.5);

      ctx.restore();
    }

    _drawLightingAndVignette(ctx, vw, vh, level, time, isMenuBackdrop) {
      // Subtle atmospheric warmth & volumetric forge shafts in gameplay
      if (!isMenuBackdrop) {
        const sway = Math.sin(time * 0.35) * 18;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 195, 115, 0.032)';
        ctx.beginPath();
        ctx.moveTo(vw * 0.18 + sway, 0);
        ctx.lineTo(vw * 0.34 + sway, 0);
        ctx.lineTo(vw * 0.48 + sway, vh);
        ctx.lineTo(vw * 0.25 + sway, vh);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(77, 232, 224, 0.024)';
        ctx.beginPath();
        ctx.moveTo(vw * 0.66 - sway, 0);
        ctx.lineTo(vw * 0.8 - sway, 0);
        ctx.lineTo(vw * 0.68 - sway, vh);
        ctx.lineTo(vw * 0.5 - sway, vh);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        const haze = ctx.createLinearGradient(0, vh * 0.72, 0, vh);
        haze.addColorStop(0, 'rgba(0, 0, 0, 0)');
        haze.addColorStop(1, level.glowColor);
        ctx.fillStyle = haze;
        ctx.fillRect(0, vh * 0.72, vw, vh * 0.28);
      }

      ctx.fillStyle = this._vigGrad || 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(0, 0, vw, vh);
    }
  }

  GYROFORGE.Renderer = Renderer;
})(window);
