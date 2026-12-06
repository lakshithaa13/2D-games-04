/**
 * GYROFORGE — Dark Steampunk Canvas 2D Rendering System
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

      this.resize();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.canvas.width = Math.round(this.logicalWidth * dpr);
      this.canvas.height = Math.round(this.logicalHeight * dpr);
    }

    render(scene) {
      const { ctx, logicalWidth: w, logicalHeight: h, dpr } = this;
      this.glowScale = scene.settings?.glowQuality === 'standard' ? 0.45 : 1;
      const isMenuBackdrop =
        scene.state === GAME_STATES.MENU ||
        scene.state === GAME_STATES.LEVEL_SELECT ||
        scene.state === GAME_STATES.SETTINGS ||
        scene.state === GAME_STATES.EXITED;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      this._drawBackdrop(ctx, w, h, scene.level, scene.time);
      this._drawGears(ctx, scene.gears, 'back');

      if (isMenuBackdrop) {
        this._drawMenuGyroscope(
          ctx,
          w * 0.5,
          h * 0.5,
          scene.time,
          scene.state === GAME_STATES.EXITED
        );
        this._drawParticles(ctx, scene.particles);
        this._drawArenaFrame(ctx, w, h, scene.level);
      } else {
        this._drawConduits(ctx, scene.nodes, scene.time);
        this._drawGears(ctx, scene.gears, 'mid');
        this._drawArenaFrame(ctx, w, h, scene.level);
        this._drawPillars(ctx, scene.level.pillars);
        this._drawVents(ctx, scene.level.vents);
        this._drawNodes(ctx, scene.nodes, scene.time);
        this._drawParticles(ctx, scene.particles);
        this._drawShockwaves(ctx, scene.shockwaves);
        this._drawPlayer(ctx, scene.player, scene.time);
      }

      this._drawVignette(ctx, w, h);

      ctx.restore();
    }

    _drawMenuGyroscope(ctx, cx, cy, time, isStandby) {
      const dim = isStandby ? 0.35 : 1;
      const t = isStandby ? 0.4 : time;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = dim;

      // Ambient warm brass & cyan furnace core glow
      const coreGlow = ctx.createRadialGradient(0, 0, 24, 0, 0, 340);
      coreGlow.addColorStop(0, isStandby ? 'rgba(86, 97, 117, 0.2)' : 'rgba(255, 155, 56, 0.24)');
      coreGlow.addColorStop(0.45, 'rgba(77, 232, 224, 0.08)');
      coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 340, 0, Math.PI * 2);
      ctx.fill();

      // Planetary spur gears orbiting the gyroscope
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

      // Outer calibrated azimuth brass ring with degree ticks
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

      // Elliptical counter-rotating copper gimbal ring (3D tilt illusion)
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

      // Second orthogonal gimbal ring (brass)
      ctx.save();
      ctx.rotate(-t * 0.31 + Math.PI / 3);
      ctx.scale(0.62 + Math.cos(t * 0.65) * 0.14, 1);
      ctx.strokeStyle = THEME.brassBright;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 192, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Inner slotted escapement wheel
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

      // Central glowing aether gyroscope core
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

    _drawBackdrop(ctx, w, h, level, time) {
      const baseGrad = ctx.createLinearGradient(0, 0, w, h);
      baseGrad.addColorStop(0, '#090b0f');
      baseGrad.addColorStop(0.5, '#12161e');
      baseGrad.addColorStop(1, '#08090d');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, w, h);

      const pulse = 0.88 + Math.sin(time * 1.4) * 0.12;
      const amb = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, 580 * pulse);
      amb.addColorStop(0, level.glowColor);
      amb.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = amb;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(219, 176, 92, 0.055)';
      ctx.lineWidth = 1;
      const cell = 80;

      ctx.beginPath();
      for (let x = cell; x < w; x += cell) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = cell; y < h; y += cell) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(77, 232, 224, 0.05)';
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, 190, 0, Math.PI * 2);
      ctx.moveTo(w * 0.5 + 310, h * 0.5);
      ctx.arc(w * 0.5, h * 0.5, 310, 0, Math.PI * 2);
      ctx.stroke();
    }

    _drawGears(ctx, gears, layer) {
      for (const gear of gears) {
        if (gear.layer !== layer) continue;
        this._drawSingleGear(ctx, gear, layer === 'back' ? 0.42 : 0.72);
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
          ctx.shadowBlur = 12;
        } else {
          ctx.setLineDash([8, 10]);
          ctx.lineDashOffset = -time * 24;
          ctx.strokeStyle = 'rgba(219, 176, 92, 0.16)';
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
      ctx.lineWidth = 6;
      ctx.strokeRect(pad, pad, innerW, innerH);

      ctx.strokeStyle = level.accentColor;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pad + 6, pad + 6, innerW - 12, innerH - 12);
      ctx.globalAlpha = 1;

      const corners = [
        [pad, pad],
        [w - pad, pad],
        [pad, h - pad],
        [w - pad, h - pad],
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 7, 0, Math.PI * 2);
        ctx.fillStyle = THEME.brassBright;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#111318';
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawPillars(ctx, pillars) {
      for (const p of pillars) {
        ctx.save();
        const grad = ctx.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
        grad.addColorStop(0, '#2c3340');
        grad.addColorStop(0.5, '#1b2029');
        grad.addColorStop(1, '#101319');

        ctx.fillStyle = grad;
        ctx.fillRect(p.x, p.y, p.w, p.h);

        ctx.lineWidth = 2;
        ctx.strokeStyle = THEME.brassMid;
        ctx.strokeRect(p.x, p.y, p.w, p.h);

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
        ctx.globalAlpha = 0.6;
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

        const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.1);
        halo.addColorStop(0, node.attuned ? 'rgba(77, 232, 224, 0.5)' : 'rgba(255, 155, 56, 0.42)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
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

    _drawParticles(ctx, particles) {
      for (const pt of particles) {
        const t = pt.life / pt.maxLife;
        const alpha = Math.max(0, 1 - t);
        ctx.save();
        ctx.globalAlpha = alpha * pt.alpha;
        ctx.fillStyle = pt.color;
        if (pt.glow && this.glowScale > 0) {
          ctx.shadowColor = pt.color;
          ctx.shadowBlur = 10 * this.glowScale;
        }
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (pt.grow ? 1 + t * 1.4 : 1 - t * 0.35), 0, Math.PI * 2);
        ctx.fill();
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
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawPlayer(ctx, player, time) {
      const { x, y, radius, vx, vy, spinAngle, pulseCooldown } = player;
      const speed = Math.hypot(vx, vy);

      ctx.save();
      ctx.translate(x, y);

      if (speed > 18) {
        const thrustAngle = Math.atan2(-vy, -vx);
        const flameLen = Math.min(28, 10 + speed * 0.045);
        ctx.save();
        ctx.rotate(thrustAngle);
        const flameGrad = ctx.createLinearGradient(radius * 0.7, 0, radius * 0.7 + flameLen, 0);
        flameGrad.addColorStop(0, 'rgba(77, 232, 224, 0.9)');
        flameGrad.addColorStop(0.5, 'rgba(255, 155, 56, 0.75)');
        flameGrad.addColorStop(1, 'rgba(255, 155, 56, 0)');
        ctx.fillStyle = flameGrad;
        ctx.beginPath();
        ctx.moveTo(radius * 0.65, -7);
        ctx.lineTo(radius * 0.7 + flameLen, 0);
        ctx.lineTo(radius * 0.65, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const aura = ctx.createRadialGradient(0, 0, radius * 0.3, 0, 0, radius * 2.2);
      aura.addColorStop(0, 'rgba(77, 232, 224, 0.4)');
      aura.addColorStop(1, 'rgba(77, 232, 224, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.rotate(spinAngle);
      ctx.strokeStyle = THEME.brassHighlight;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = THEME.copperBright;
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * radius, Math.sin(a) * radius, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.rotate(-spinAngle * 1.6);
      ctx.strokeStyle = THEME.aetherCyan;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.66, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (pulseCooldown <= 0) {
        const readyAlpha = 0.25 + Math.sin(time * 5) * 0.12;
        ctx.strokeStyle = `rgba(77, 232, 224, ${readyAlpha})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      const core = ctx.createRadialGradient(-3, -3, 1, 0, 0, radius * 0.44);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.5, THEME.aetherCyan);
      core.addColorStop(1, THEME.aetherDeep);
      ctx.fillStyle = core;
      ctx.shadowColor = THEME.aetherCyan;
      ctx.shadowBlur = 14 * this.glowScale;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    _drawVignette(ctx, w, h) {
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.34, w * 0.5, h * 0.5, w * 0.68);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }
  }

  GYROFORGE.Renderer = Renderer;
})(window);
