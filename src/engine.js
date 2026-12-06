/**
 * GYROFORGE — Core Game Engine & requestAnimationFrame Loop
 */
(function initEngine(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});
  const {
    GAME_CONFIG,
    GAME_STATES,
    THEME,
    DEFAULT_SETTINGS,
    Camera2D,
    getLevelByIndex,
    getLevelCount,
    validateLevelArchitecture,
  } = GYROFORGE;

  const SETTINGS_STORAGE_KEY = 'gyroforge_settings_v1';

  function loadStoredSettings() {
    try {
      const raw = global.localStorage?.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw);
      return {
        ...DEFAULT_SETTINGS,
        ...(parsed && typeof parsed === 'object' ? parsed : {}),
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveStoredSettings(settings) {
    try {
      global.localStorage?.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }

  class GyroforgeEngine {
    /**
     * @param {Object} options
     * @param {Object} options.input
     * @param {Object} options.renderer
     * @param {(snapshot: Object) => void} [options.onStateChange]
     * @param {(snapshot: Object) => void} [options.onHudUpdate]
     */
    constructor({ input, renderer, audio, onStateChange, onHudUpdate }) {
      validateLevelArchitecture();

      this.input = input;
      this.renderer = renderer;
      this.audio = audio || null;
      this.onStateChange = onStateChange || (() => {});
      this.onHudUpdate = onHudUpdate || (() => {});

      this.state = GAME_STATES.MENU;
      this.returnState = GAME_STATES.MENU;
      this.levelIndex = 0;
      this.clearedLevels = new Set();
      this.settings = loadStoredSettings();
      if (this.audio) {
        this.audio.setEnabled(this.settings.soundEnabled);
      }

      this.time = 0;
      this.lastFrameTime = 0;
      this.rafId = null;

      this.steamTimer = 0;
      this.emberTimer = 0;
      this.trailTimer = 0;

      this.camera = new Camera2D({
        viewWidth: GAME_CONFIG.logicalWidth,
        viewHeight: GAME_CONFIG.logicalHeight,
        worldWidth: GAME_CONFIG.worldWidth,
        worldHeight: GAME_CONFIG.worldHeight,
      });

      this.gears = [];
      this.nodes = [];
      this.particles = [];
      this.shockwaves = [];

      this.player = {
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: GAME_CONFIG.player.radius,
        spinAngle: 0,
        pulseCooldown: 0,
      };

      this._loop = this._loop.bind(this);
      this.loadLevel(0, false);
    }

    start() {
      if (this.rafId !== null) return;
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame(this._loop);
      this._emitState();
      this._emitHud();
    }

    stop() {
      if (this.rafId !== null) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    loadLevel(index, enterPlaying = true) {
      const count = getLevelCount();
      const safeIndex = Math.max(0, Math.min(count - 1, index));
      this.levelIndex = safeIndex;
      const level = getLevelByIndex(safeIndex);

      this.gears = level.gears.map((g) => ({
        ...g,
        angle: 0,
      }));

      this.nodes = level.nodes.map((n) => ({
        ...n,
        attuned: false,
      }));

      this.particles = [];
      this.shockwaves = [];
      this.steamTimer = 0;
      this.emberTimer = 0;
      this.trailTimer = 0;

      this.player.x = level.spawn.x;
      this.player.y = level.spawn.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.spinAngle = 0;
      this.player.pulseCooldown = 0;

      this.camera.setWorldSize(
        level.worldWidth || GAME_CONFIG.worldWidth,
        level.worldHeight || GAME_CONFIG.worldHeight
      );
      this.camera.snapTo(this.player.x, this.player.y);

      if (enterPlaying) {
        this.setState(GAME_STATES.PLAYING);
      } else {
        this._emitHud();
      }
    }

    setState(nextState) {
      if (this.state === nextState) return;
      if (
        nextState === GAME_STATES.SETTINGS ||
        nextState === GAME_STATES.LEVEL_SELECT
      ) {
        if (this.state === GAME_STATES.MENU || this.state === GAME_STATES.PAUSED) {
          this.returnState = this.state;
        }
      }
      this.state = nextState;
      this._emitState();
      this._emitHud();
    }

    returnToPreviousScreen() {
      const target =
        this.returnState === GAME_STATES.PAUSED ? GAME_STATES.PAUSED : GAME_STATES.MENU;
      this.setState(target);
    }

    updateSettings(partial) {
      this.settings = {
        ...this.settings,
        ...partial,
      };
      saveStoredSettings(this.settings);
      if (this.audio) {
        this.audio.setEnabled(this.settings.soundEnabled);
      }
      if (this.settings.steamFx === 'off') {
        this.particles = [];
      }
      this._emitState();
    }

    resetSettings() {
      this.updateSettings({ ...DEFAULT_SETTINGS });
    }

    resetProgress() {
      this.clearedLevels.clear();
      this.loadLevel(0, false);
      this._emitState();
      this._emitHud();
    }

    exitSession() {
      this.setState(GAME_STATES.EXITED);
    }

    startNewOrResume() {
      this.loadLevel(this.levelIndex, true);
    }

    togglePause() {
      if (this.state === GAME_STATES.PLAYING) {
        this.setState(GAME_STATES.PAUSED);
      } else if (this.state === GAME_STATES.PAUSED) {
        this.setState(GAME_STATES.PLAYING);
      }
    }

    resetCurrentLevel() {
      this.loadLevel(this.levelIndex, true);
    }

    advanceToNextLevel() {
      const next = (this.levelIndex + 1) % getLevelCount();
      this.loadLevel(next, true);
    }

    _loop(now) {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0), GAME_CONFIG.maxDeltaSeconds);

      this._handleGlobalShortcuts();
      this._update(dt);
      this._render();
      this.input.endFrame();

      this.rafId = requestAnimationFrame(this._loop);
    }

    _handleGlobalShortcuts() {
      if (this.input.wasKeyJustPressed('KeyP') || this.input.wasKeyJustPressed('Escape')) {
        if (this.state === GAME_STATES.PLAYING || this.state === GAME_STATES.PAUSED) {
          this.togglePause();
        } else if (
          this.state === GAME_STATES.LEVEL_SELECT ||
          this.state === GAME_STATES.SETTINGS
        ) {
          this.returnToPreviousScreen();
        } else if (this.state === GAME_STATES.EXITED) {
          this.setState(GAME_STATES.MENU);
        }
      }

      if (this.input.wasKeyJustPressed('KeyR') && this.state === GAME_STATES.PLAYING) {
        this.resetCurrentLevel();
      }

      for (let i = 1; i <= GAME_CONFIG.totalLevels; i += 1) {
        if (this.input.wasKeyJustPressed(`Digit${i}`)) {
          this.loadLevel(i - 1, true);
          break;
        }
      }
    }

    _update(dt) {
      if (this.state === GAME_STATES.PAUSED || this.state === GAME_STATES.EXITED) {
        return;
      }

      this.time += dt;
      const level = getLevelByIndex(this.levelIndex);

      for (const gear of this.gears) {
        gear.angle += gear.speed * dt;
      }

      this._updateSteamVents(level, dt);
      this._updateForgeEmbers(level, dt);
      this._updateParticles(dt);
      this._updateShockwaves(dt);

      if (this.state !== GAME_STATES.PLAYING) {
        this.player.spinAngle += 1.4 * dt;
        this.camera.update(this.player.x, this.player.y, dt);
        return;
      }

      this._updatePlayer(level, dt);
      this.camera.update(this.player.x, this.player.y, dt);
      this._checkNodes();
    }

    _updatePlayer(level, dt) {
      const cfg = GAME_CONFIG.player;
      const player = this.player;

      if (player.pulseCooldown > 0) {
        player.pulseCooldown = Math.max(0, player.pulseCooldown - dt);
      }

      const move = this.input.getMovementVector();
      let ax = move.x * cfg.acceleration;
      let ay = move.y * cfg.acceleration;

      const pointer = this.input.getPointerState();
      if (
        this.settings.pointerControl &&
        pointer.active &&
        move.x === 0 &&
        move.y === 0
      ) {
        const worldPointerX = pointer.x + this.camera.x;
        const worldPointerY = pointer.y + this.camera.y;
        const dx = worldPointerX - player.x;
        const dy = worldPointerY - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 12) {
          ax = (dx / dist) * cfg.acceleration;
          ay = (dy / dist) * cfg.acceleration;
        }
      }

      if (this.input.wasKeyJustPressed('Space') && player.pulseCooldown <= 0) {
        player.pulseCooldown = cfg.pulseCooldown;
        const speed = Math.hypot(player.vx, player.vy);
        if (move.x !== 0 || move.y !== 0) {
          player.vx += move.x * cfg.pulseSpeed;
          player.vy += move.y * cfg.pulseSpeed;
        } else if (speed > 10) {
          player.vx += (player.vx / speed) * cfg.pulseSpeed;
          player.vy += (player.vy / speed) * cfg.pulseSpeed;
        }
        this.shockwaves.push({
          x: player.x,
          y: player.y,
          startRadius: player.radius,
          endRadius: 96,
          age: 0,
          duration: 0.36,
          color: THEME.aetherCyan,
        });
        this._spawnBurst(player.x, player.y, THEME.aetherCyan, 12);
        this.camera.addShake(4.5, 0.16);
        this.audio?.playPulse();
      }

      // Conveyor belt traction impulse
      const conveyors = level.conveyors || [];
      for (const conv of conveyors) {
        if (
          player.x >= conv.x &&
          player.x <= conv.x + conv.w &&
          player.y >= conv.y &&
          player.y <= conv.y + conv.h
        ) {
          player.vx += conv.dirX * conv.speed * 3.2 * dt;
          player.vy += conv.dirY * conv.speed * 3.2 * dt;
        }
      }

      player.vx += ax * dt;
      player.vy += ay * dt;

      const dampFactor = Math.exp(-cfg.damping * dt);
      if (ax === 0) player.vx *= dampFactor;
      if (ay === 0) player.vy *= dampFactor;

      const speed = Math.hypot(player.vx, player.vy);
      if (speed > cfg.maxSpeed) {
        const scale = cfg.maxSpeed / speed;
        player.vx *= scale;
        player.vy *= scale;
      }

      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.spinAngle += (1.8 + speed * 0.015) * dt;

      const worldW = level.worldWidth || GAME_CONFIG.worldWidth;
      const worldH = level.worldHeight || GAME_CONFIG.worldHeight;
      const minX = GAME_CONFIG.arenaPadding + player.radius + 7;
      const maxX = worldW - GAME_CONFIG.arenaPadding - player.radius - 7;
      const minY = GAME_CONFIG.arenaPadding + player.radius + 7;
      const maxY = worldH - GAME_CONFIG.arenaPadding - player.radius - 7;

      if (player.x < minX) {
        player.x = minX;
        player.vx = Math.abs(player.vx) * 0.35;
      } else if (player.x > maxX) {
        player.x = maxX;
        player.vx = -Math.abs(player.vx) * 0.35;
      }

      if (player.y < minY) {
        player.y = minY;
        player.vy = Math.abs(player.vy) * 0.35;
      } else if (player.y > maxY) {
        player.y = maxY;
        player.vy = -Math.abs(player.vy) * 0.35;
      }

      const solids = [...(level.pillars || []), ...(level.platforms || [])];
      for (const rect of solids) {
        this._resolveCircleRectCollision(player, rect);
      }

      if (speed > 45) {
        this.trailTimer += dt;
        if (this.trailTimer >= cfg.trailInterval) {
          this.trailTimer = 0;
          this._spawnParticle({
            x: player.x - (player.vx / speed) * player.radius * 0.65,
            y: player.y - (player.vy / speed) * player.radius * 0.65,
            vx: (Math.random() - 0.5) * 30,
            vy: (Math.random() - 0.5) * 30,
            size: 3 + Math.random() * 2.5,
            maxLife: 0.35 + Math.random() * 0.2,
            color: Math.random() > 0.4 ? THEME.aetherCyan : THEME.amberGlow,
            alpha: 0.75,
            glow: true,
            grow: false,
          });
        }
      }
    }

    _resolveCircleRectCollision(circle, rect) {
      const closestX = Math.max(rect.x, Math.min(circle.x, rect.x + rect.w));
      const closestY = Math.max(rect.y, Math.min(circle.y, rect.y + rect.h));

      const dx = circle.x - closestX;
      const dy = circle.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= circle.radius * circle.radius) return;

      const dist = Math.sqrt(distSq);
      let nx = 0;
      let ny = 0;

      if (dist > 0.0001) {
        nx = dx / dist;
        ny = dy / dist;
      } else {
        const leftPen = Math.abs(circle.x - rect.x);
        const rightPen = Math.abs(rect.x + rect.w - circle.x);
        const topPen = Math.abs(circle.y - rect.y);
        const bottomPen = Math.abs(rect.y + rect.h - circle.y);
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) nx = -1;
        else if (minPen === rightPen) nx = 1;
        else if (minPen === topPen) ny = -1;
        else ny = 1;
      }

      const overlap = circle.radius - dist;
      circle.x += nx * overlap;
      circle.y += ny * overlap;

      const dot = circle.vx * nx + circle.vy * ny;
      if (dot < 0) {
        circle.vx -= 1.25 * dot * nx;
        circle.vy -= 1.25 * dot * ny;
      }
    }

    _checkNodes() {
      let newlyAttuned = false;
      let attunedCount = 0;

      for (const node of this.nodes) {
        if (!node.attuned) {
          const dx = this.player.x - node.x;
          const dy = this.player.y - node.y;
          const hitDist = this.player.radius + node.radius;
          if (dx * dx + dy * dy <= hitDist * hitDist) {
            node.attuned = true;
            newlyAttuned = true;
            this.shockwaves.push({
              x: node.x,
              y: node.y,
              startRadius: node.radius * 0.8,
              endRadius: 88,
              age: 0,
              duration: 0.45,
              color: THEME.aetherCyan,
            });
            this._spawnBurst(node.x, node.y, THEME.aetherCyan, 16);
            this.camera.addShake(5.5, 0.2);
            this.audio?.playAttune();
          }
        }
        if (node.attuned) {
          attunedCount += 1;
        }
      }

      if (newlyAttuned) {
        this._emitHud();
        if (attunedCount === this.nodes.length) {
          this.clearedLevels.add(this.levelIndex);
          this.setState(GAME_STATES.LEVEL_COMPLETE);
        }
      }
    }

    _updateSteamVents(level, dt) {
      if (this.settings.steamFx === 'off') return;
      const rateMultiplier = this.settings.steamFx === 'reduced' ? 2.2 : 1;
      this.steamTimer += dt;
      if (this.steamTimer < GAME_CONFIG.particles.steamRate * rateMultiplier) return;
      this.steamTimer = 0;

      for (const vent of level.vents) {
        const spread = (Math.random() - 0.5) * 0.45;
        const speed = 38 + Math.random() * 34;
        const angle = vent.angle + spread;
        this._spawnParticle({
          x: vent.x + (Math.random() - 0.5) * 10,
          y: vent.y + (Math.random() - 0.5) * 6,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 6 + Math.random() * 6,
          maxLife: 1.1 + Math.random() * 0.6,
          color: 'rgba(205, 214, 224, 0.9)',
          alpha: 0.14,
          glow: false,
          grow: true,
        });
      }
    }

    _updateForgeEmbers(level, dt) {
      if (this.settings.steamFx === 'off') return;
      const rateMultiplier = this.settings.steamFx === 'reduced' ? 2.4 : 1;
      this.emberTimer += dt;
      if (this.emberTimer < GAME_CONFIG.particles.emberRate * rateMultiplier) return;
      this.emberTimer = 0;

      const worldW = level.worldWidth || GAME_CONFIG.worldWidth;
      const worldH = level.worldHeight || GAME_CONFIG.worldHeight;
      const inMenu =
        this.state === GAME_STATES.MENU ||
        this.state === GAME_STATES.LEVEL_SELECT ||
        this.state === GAME_STATES.SETTINGS;

      const spawnX = inMenu
        ? Math.random() * GAME_CONFIG.logicalWidth
        : Math.random() * worldW;
      const spawnY = inMenu ? GAME_CONFIG.logicalHeight - 20 : worldH - 40;

      this._spawnParticle({
        x: spawnX,
        y: spawnY,
        vx: (Math.random() - 0.5) * 28,
        vy: -(32 + Math.random() * 48),
        size: 1.8 + Math.random() * 2.2,
        maxLife: 1.8 + Math.random() * 1.4,
        color: Math.random() > 0.3 ? THEME.amberGlow : THEME.brassHighlight,
        alpha: 0.72,
        glow: true,
        grow: false,
      });
    }

    _updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i -= 1) {
        const pt = this.particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
      }
    }

    _updateShockwaves(dt) {
      for (let i = this.shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = this.shockwaves[i];
        sw.age += dt;
        if (sw.age >= sw.duration) {
          this.shockwaves.splice(i, 1);
        }
      }
    }

    _spawnBurst(x, y, color, count) {
      if (this.settings.steamFx === 'off') return;
      const actualCount = this.settings.steamFx === 'reduced' ? Math.ceil(count * 0.5) : count;
      for (let i = 0; i < actualCount; i += 1) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.25;
        const spd = 70 + Math.random() * 140;
        this._spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          size: 2.5 + Math.random() * 2.5,
          maxLife: 0.4 + Math.random() * 0.25,
          color,
          alpha: 0.9,
          glow: true,
          grow: false,
        });
      }
    }

    _spawnParticle(particle) {
      if (this.settings.steamFx === 'off') return;
      if (this.particles.length >= GAME_CONFIG.particles.maxCount) {
        this.particles.shift();
      }
      this.particles.push(particle);
    }

    _render() {
      const level = getLevelByIndex(this.levelIndex);
      this.renderer.render({
        state: this.state,
        settings: this.settings,
        camera: this.camera.getRenderPosition(),
        time: this.time,
        level,
        gears: this.gears,
        nodes: this.nodes,
        particles: this.particles,
        shockwaves: this.shockwaves,
        player: this.player,
      });
    }

    getSnapshot() {
      const level = getLevelByIndex(this.levelIndex);
      const attunedCount = this.nodes.filter((n) => n.attuned).length;
      return {
        state: this.state,
        levelIndex: this.levelIndex,
        totalLevels: getLevelCount(),
        level,
        attunedCount,
        totalNodes: this.nodes.length,
        clearedLevels: new Set(this.clearedLevels),
        settings: { ...this.settings },
      };
    }

    _emitState() {
      this.onStateChange(this.getSnapshot());
    }

    _emitHud() {
      this.onHudUpdate(this.getSnapshot());
    }
  }

  GYROFORGE.GyroforgeEngine = GyroforgeEngine;
})(window);
