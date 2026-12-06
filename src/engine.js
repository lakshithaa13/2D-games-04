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
      this.stepTimer = 0;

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
        width: GAME_CONFIG.player.width,
        height: GAME_CONFIG.player.height,
        facing: 1,
        onGround: false,
        coyoteTimer: 0,
        jumpBufferTimer: 0,
        animState: 'idle',
        walkPhase: 0,
        scaleX: 1,
        scaleY: 1,
        groundConveyorSpeed: 0,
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
      this.stepTimer = 0;

      this.player.x = level.spawn.x;
      this.player.y = level.spawn.y;
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.facing = 1;
      this.player.onGround = false;
      this.player.coyoteTimer = 0;
      this.player.jumpBufferTimer = 0;
      this.player.animState = 'idle';
      this.player.walkPhase = 0;
      this.player.scaleX = 1;
      this.player.scaleY = 1;
      this.player.groundConveyorSpeed = 0;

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
        this.player.animState = 'idle';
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
      const halfW = player.width * 0.5;
      const halfH = player.height * 0.5;
      const wasOnGround = player.onGround;

      // Horizontal input (A/D, ArrowLeft/ArrowRight, or optional Pointer Thrust)
      let moveX = this.input.getHorizontalAxis();
      let pointerJump = false;
      const pointer = this.input.getPointerState();

      if (this.settings.pointerControl && pointer.active && moveX === 0) {
        const worldPointerX = pointer.x + this.camera.x;
        const worldPointerY = pointer.y + this.camera.y;
        const dx = worldPointerX - player.x;
        const dy = worldPointerY - player.y;
        if (Math.abs(dx) > 22) {
          moveX = Math.sign(dx);
        }
        if (pointer.justPressed && dy < -50) {
          pointerJump = true;
        }
      }

      if (moveX !== 0) {
        player.facing = moveX > 0 ? 1 : -1;
      }

      // Coyote time & jump buffering
      if (player.onGround) {
        player.coyoteTimer = cfg.coyoteTime;
      } else {
        player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
      }

      if (this.input.wasJumpJustPressed() || pointerJump) {
        player.jumpBufferTimer = cfg.jumpBufferTime;
      } else {
        player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
      }

      // Horizontal acceleration / crisp ground braking
      const targetVx = moveX * cfg.moveSpeed;
      const accel = player.onGround
        ? moveX !== 0
          ? cfg.groundAccel
          : cfg.groundDecel
        : moveX !== 0
        ? cfg.airAccel
        : cfg.airAccel * 0.35;

      if (player.vx < targetVx) {
        player.vx = Math.min(targetVx, player.vx + accel * dt);
      } else if (player.vx > targetVx) {
        player.vx = Math.max(targetVx, player.vx - accel * dt);
      }

      // Execute Jump (W / ArrowUp / Space)
      if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
        player.vy = cfg.jumpVelocity;
        player.onGround = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        player.scaleX = 0.82;
        player.scaleY = 1.2;
        this._spawnFootDust(player.x, player.y + halfH, 7, THEME.aetherCyan);
        this.audio?.playJump();
      }

      // Variable jump height when key released early
      if (!this.input.isJumpHeld() && player.vy < -160) {
        player.vy += cfg.gravity * (1 / cfg.jumpCutMultiplier - 1) * dt;
      }

      // Gravity
      player.vy = Math.min(cfg.maxFallSpeed, player.vy + cfg.gravity * dt);

      const solids = [
        ...(level.platforms || []),
        ...(level.pillars || []),
        ...(level.conveyors || []),
      ];

      const worldW = level.worldWidth || GAME_CONFIG.worldWidth;
      const worldH = level.worldHeight || GAME_CONFIG.worldHeight;
      const minX = GAME_CONFIG.arenaPadding + 7;
      const maxX = worldW - GAME_CONFIG.arenaPadding - 7;
      const minY = GAME_CONFIG.arenaPadding + 7;
      const floorY = worldH - GAME_CONFIG.arenaPadding - 7;

      // 1. Move X (including standing conveyor carry) & resolve horizontal collisions
      const totalVx = player.vx + (player.onGround ? player.groundConveyorSpeed : 0);
      player.x += totalVx * dt;

      if (player.x - halfW < minX) {
        player.x = minX + halfW;
        player.vx = 0;
      } else if (player.x + halfW > maxX) {
        player.x = maxX - halfW;
        player.vx = 0;
      }

      for (const rect of solids) {
        if (this._aabbOverlaps(player.x, player.y, halfW, halfH, rect)) {
          if (totalVx > 0) {
            player.x = rect.x - halfW;
          } else if (totalVx < 0) {
            player.x = rect.x + rect.w + halfW;
          }
          player.vx = 0;
        }
      }

      // 2. Move Y & resolve vertical collisions (platforms, pillars, conveyors, floor)
      const prevVy = player.vy;
      player.y += player.vy * dt;
      player.onGround = false;
      player.groundConveyorSpeed = 0;

      if (player.y - halfH < minY) {
        player.y = minY + halfH;
        if (player.vy < 0) player.vy = 0;
      }

      if (player.y + halfH >= floorY) {
        player.y = floorY - halfH;
        player.vy = 0;
        player.onGround = true;
      }

      for (const rect of solids) {
        if (this._aabbOverlaps(player.x, player.y, halfW, halfH, rect)) {
          if (player.vy >= 0) {
            player.y = rect.y - halfH;
            player.vy = 0;
            player.onGround = true;
            if (typeof rect.dirX === 'number' && rect.dirX !== 0) {
              player.groundConveyorSpeed = rect.dirX * rect.speed;
            }
          } else {
            player.y = rect.y + rect.h + halfH;
            player.vy = 0;
          }
        }
      }

      // Smooth landing squash & foot dust
      if (!wasOnGround && player.onGround && prevVy > 150) {
        const impact = Math.min(0.26, prevVy / 2400);
        player.scaleX = 1 + impact;
        player.scaleY = 1 - impact;
        this._spawnFootDust(player.x, player.y + halfH, 8, 'rgba(219, 176, 92, 0.85)');
      }

      // Spring squash/stretch smoothly back to (1, 1)
      const spring = 1 - Math.exp(-14 * dt);
      player.scaleX += (1 - player.scaleX) * spring;
      player.scaleY += (1 - player.scaleY) * spring;

      // Update animation state & walk cycle
      if (!player.onGround) {
        player.animState = player.vy < 0 ? 'jump' : 'fall';
      } else if (Math.abs(player.vx) > 20) {
        player.animState = 'walk';
        player.walkPhase += (Math.abs(player.vx) / 36) * dt * 2.1;
        this.stepTimer += dt;
        if (this.stepTimer >= cfg.stepInterval) {
          this.stepTimer = 0;
          this._spawnFootDust(player.x - player.facing * 6, player.y + halfH, 2, 'rgba(205, 195, 175, 0.6)');
        }
      } else {
        player.animState = 'idle';
        player.walkPhase = 0;
        this.stepTimer = 0;
      }
    }

    _aabbOverlaps(cx, cy, halfW, halfH, rect) {
      return (
        cx + halfW > rect.x &&
        cx - halfW < rect.x + rect.w &&
        cy + halfH > rect.y &&
        cy - halfH < rect.y + rect.h
      );
    }

    _spawnFootDust(x, y, count, color) {
      if (this.settings.steamFx === 'off') return;
      const n = this.settings.steamFx === 'reduced' ? Math.ceil(count * 0.5) : count;
      for (let i = 0; i < n; i += 1) {
        this._spawnParticle({
          x: x + (Math.random() - 0.5) * 18,
          y: y - 2,
          vx: (Math.random() - 0.5) * 90,
          vy: -(18 + Math.random() * 48),
          size: 3 + Math.random() * 3,
          maxLife: 0.32 + Math.random() * 0.22,
          color,
          alpha: 0.65,
          glow: false,
          grow: true,
        });
      }
    }

    _checkNodes() {
      let newlyAttuned = false;
      let attunedCount = 0;
      const halfW = this.player.width * 0.5;
      const halfH = this.player.height * 0.5;

      for (const node of this.nodes) {
        if (!node.attuned) {
          const closestX = Math.max(
            this.player.x - halfW,
            Math.min(node.x, this.player.x + halfW)
          );
          const closestY = Math.max(
            this.player.y - halfH,
            Math.min(node.y, this.player.y + halfH)
          );
          const dx = node.x - closestX;
          const dy = node.y - closestY;
          if (dx * dx + dy * dy <= node.radius * node.radius) {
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
