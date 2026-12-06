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
    CollisionSystem,
    GyroscopeMechanism,
    PlatformBalancer,
    ConveyorSystem,
    WindSystem,
    ExternalJoltSystem,
    HazardSystem,
    getLevelByIndex,
    getLevelCount,
    validateLevelArchitecture,
  } = GYROFORGE;

  const SETTINGS_STORAGE_KEY = 'gyroforge_settings_v1';
  const PROGRESS_STORAGE_KEY = 'gyroforge_progress_v1';

  function loadStoredProgress() {
    const empty = {
      clearedLevels: [],
      maxUnlockedIndex: 0,
      highScore: 0,
      bestScoresByLevel: {},
      rewardsByLevel: {},
    };
    try {
      const raw = global.localStorage?.getItem(PROGRESS_STORAGE_KEY);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      const cleared = Array.isArray(parsed?.clearedLevels)
        ? parsed.clearedLevels.filter((n) => Number.isInteger(n) && n >= 0)
        : [];
      const maxUnlocked = Number.isInteger(parsed?.maxUnlockedIndex)
        ? Math.max(0, parsed.maxUnlockedIndex)
        : 0;
      const highScore =
        typeof parsed?.highScore === 'number' && Number.isFinite(parsed.highScore)
          ? Math.max(0, Math.round(parsed.highScore))
          : 0;
      const bestScoresByLevel =
        parsed?.bestScoresByLevel && typeof parsed.bestScoresByLevel === 'object'
          ? parsed.bestScoresByLevel
          : {};
      const rewardsByLevel =
        parsed?.rewardsByLevel && typeof parsed.rewardsByLevel === 'object'
          ? parsed.rewardsByLevel
          : {};
      return {
        clearedLevels: cleared,
        maxUnlockedIndex: Math.max(maxUnlocked, cleared.length > 0 ? Math.max(...cleared) + 1 : 0),
        highScore,
        bestScoresByLevel,
        rewardsByLevel,
      };
    } catch {
      return empty;
    }
  }

  function saveStoredProgress(
    clearedLevels,
    maxUnlockedIndex,
    highScore = 0,
    bestScoresByLevel = {},
    rewardsByLevel = {}
  ) {
    try {
      global.localStorage?.setItem(
        PROGRESS_STORAGE_KEY,
        JSON.stringify({
          clearedLevels: Array.from(clearedLevels),
          maxUnlockedIndex,
          highScore,
          bestScoresByLevel,
          rewardsByLevel,
        })
      );
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }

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
    constructor({
      input,
      renderer,
      audio,
      onStateChange,
      onHudUpdate,
      onNotification,
    }) {
      validateLevelArchitecture();

      this.input = input;
      this.renderer = renderer;
      this.audio = audio || null;
      this.onStateChange = onStateChange || (() => {});
      this.onHudUpdate = onHudUpdate || (() => {});
      this.onNotification = onNotification || (() => {});

      this.state = GAME_STATES.MENU;
      this.returnState = GAME_STATES.MENU;
      this.levelIndex = 0;
      const storedProgress = loadStoredProgress();
      this.clearedLevels = new Set(storedProgress.clearedLevels);
      this.maxUnlockedIndex = Math.min(
        getLevelCount() - 1,
        storedProgress.maxUnlockedIndex
      );
      this.score = 0;
      this.scoreFloat = 0;
      this.highScore = storedProgress.highScore || 0;
      this.bestScoresByLevel = { ...storedProgress.bestScoresByLevel };
      this.rewardsByLevel = { ...storedProgress.rewardsByLevel };
      this.lastCompletionReward = null;
      this.recordNotificationShown = this.highScore === 0;
      this.justUnlockedLevelIndex = null;
      this.levelProgress = {
        gyroCalibrated: false,
        platformsBalanced: false,
        conveyorReversals: 0,
        preciseBalanceSeconds: 0,
        lullStabilized: false,
        finalStabilitySeconds: 0,
        stage2Unlocked: false,
        levelElapsed: 0,
      };
      this.levelHazardDamage = GAME_CONFIG.player.hazardDamage;
      this.lastReportedObjectiveKey = '';
      this.lastReportedScoreKey = '0/0';
      this.settings = loadStoredSettings();
      this._applyAudioSettings();

      this.time = 0;
      this.lastFrameTime = 0;
      this.rafId = null;

      this.steamTimer = 0;
      this.emberTimer = 0;
      this.windParticleTimer = 0;
      this.stepTimer = 0;
      this.clangCooldown = 0;
      this.gearFeedbackCooldown = 0;
      this.warningSoundCooldown = 0;
      this.gyroHumCooldown = 0;
      this.conveyorHumCooldown = 0;
      this.balancePulseTimer = 0;
      this.prevPlatformStatus = 'BALANCED';
      this.levelTransition = {
        active: false,
        age: 0,
        duration: 0.72,
        roman: 'I',
        name: 'The Awakening',
        label: '',
      };
      this.unstableSparkTimer = 0;
      this.lastReportedStability = -1;
      this.lastReportedRingKey = '';
      this.lastReportedTiltKey = '';
      this.lastReportedWindKey = '';
      this.lastReportedJoltPhase = 'CALM';
      this.lastReportedActivationKey = '';
      this.lastReportedIntegrityKey = '';

      this.camera = new Camera2D({
        viewWidth: GAME_CONFIG.logicalWidth,
        viewHeight: GAME_CONFIG.logicalHeight,
        worldWidth: GAME_CONFIG.worldWidth,
        worldHeight: GAME_CONFIG.worldHeight,
      });
      this.collision = new CollisionSystem();
      this.gyroscope = new GyroscopeMechanism();
      this.platformBalancer = new PlatformBalancer();
      this.conveyorSystem = new ConveyorSystem();
      this.wind = new WindSystem();
      this.jolts = new ExternalJoltSystem();
      this.hazardSystem = new HazardSystem();
      this.platformBalance = {
        maxAbsTiltDeg: 0,
        dominantTiltDeg: 0,
        unstableCount: 0,
        status: 'BALANCED',
      };

      this.gears = [];
      this.movingGears = [];
      this.platforms = [];
      this.conveyors = [];
      this.solidGroups = [];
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
        groundSlopeAngle: 0,
        standingPlatformId: null,
        integrity: GAME_CONFIG.player.maxIntegrity,
        maxIntegrity: GAME_CONFIG.player.maxIntegrity,
        invulnTimer: 0,
        hitFlashTimer: 0,
        recoveryDelayTimer: 0,
        recovering: false,
        reconstituteTimer: 0,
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

    isLevelUnlocked(index) {
      return index >= 0 && index <= this.maxUnlockedIndex;
    }

    loadLevel(index, enterPlaying = true) {
      const count = getLevelCount();
      const safeIndex = Math.max(0, Math.min(count - 1, index));
      if (!this.isLevelUnlocked(safeIndex)) {
        if (enterPlaying) {
          this.audio?.playClang(0.35);
          const prevLvl = getLevelByIndex(Math.max(0, safeIndex - 1));
          this._notify(
            'failure',
            'CHAMBER LOCKED',
            `Clear Chamber ${prevLvl.roman} (${prevLvl.name}) to unlock.`
          );
        }
        return false;
      }
      this.levelIndex = safeIndex;
      this.justUnlockedLevelIndex = null;
      this.lastCompletionReward = null;
      this.score = 0;
      this.scoreFloat = 0;
      this.recordNotificationShown = this.highScore === 0;
      this.levelProgress = {
        gyroCalibrated: false,
        platformsBalanced: false,
        conveyorReversals: 0,
        preciseBalanceSeconds: 0,
        lullStabilized: false,
        finalStabilitySeconds: 0,
        stage2Unlocked: false,
        levelElapsed: 0,
      };
      const level = getLevelByIndex(safeIndex);

      this.gears = level.gears.map((g) => ({
        ...g,
        angle: 0,
      }));

      this.movingGears = (level.movingGears || []).map((g) => ({
        ...g,
        baseX: g.x,
        baseY: g.y,
        vx: 0,
        vy: 0,
        angle: 0,
        flashTimer: 0,
      }));

      this.platforms = this.platformBalancer.createPlatforms(level.platforms);
      this.conveyors = this.conveyorSystem.createConveyors(
        level.conveyors,
        level.gyroscopes
      );

      this.solidGroups = [
        this.platforms,
        level.pillars || [],
        this.conveyors,
      ];

      const diff = level.difficulty || {};
      this.levelHazardDamage = diff.hazardDamage ?? GAME_CONFIG.player.hazardDamage;

      const target = level.gyroTarget || { outerDeg: 0, innerDeg: 90 };
      this.gyroscope.setTargetOrientation(target.outerDeg, target.innerDeg);
      this.gyroscope.setToleranceDeg(diff.gyroToleranceDeg ?? 18);
      this.gyroscope.reset();
      this.platformBalancer.setDifficultyScale(diff.platformTorqueScale ?? 1);
      this.wind.reset(level.windMaxStrength || 0.65, {
        shiftRate: diff.windShiftRate ?? 1,
        lullChance: diff.windLullChance ?? 0.45,
      });
      this.jolts.reset(level.joltConfig);
      this.hazardSystem.reset(level.hazards || [], safeIndex);

      const gyroSnap = this.gyroscope.getStateSnapshot();
      const windSnap = this.wind.getSnapshot();
      this.lastReportedStability = gyroSnap.stabilityPercent;
      this.lastReportedRingKey = `${gyroSnap.outerDeg}/${gyroSnap.innerDeg}/${gyroSnap.bothAligned}`;
      this.platformBalance = {
        maxAbsTiltDeg: 0,
        dominantTiltDeg: 0,
        unstableCount: 0,
        status: 'BALANCED',
      };
      this.lastReportedTiltKey = '0/BALANCED';
      this.lastReportedWindKey = `${windSnap.dirSign}/${windSnap.percent}/${windSnap.label}`;
      this.lastReportedJoltPhase = 'CALM';
      this.lastReportedActivationKey = '0/false';
      this.lastReportedIntegrityKey = `${GAME_CONFIG.player.maxIntegrity}/false/0`;
      this.lastReportedObjectiveKey = '';
      this.lastReportedScoreKey = `0/${this.highScore}`;

      this.nodes = level.nodes.map((n) => ({
        ...n,
        attuned: false,
      }));

      this.particles = [];
      this.shockwaves = [];
      this.steamTimer = 0;
      this.emberTimer = 0;
      this.windParticleTimer = 0;
      this.stepTimer = 0;
      this.clangCooldown = 0;
      this.gearFeedbackCooldown = 0;
      this.warningSoundCooldown = 0;
      this.gyroHumCooldown = 0;
      this.conveyorHumCooldown = 0;
      this.balancePulseTimer = 0;
      this.prevPlatformStatus = 'BALANCED';
      this.unstableSparkTimer = 0;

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
      this.player.groundSlopeAngle = 0;
      this.player.standingPlatformId = null;
      this.player.integrity = this.player.maxIntegrity;
      this.player.invulnTimer = 0;
      this.player.hitFlashTimer = 0;
      this.player.recoveryDelayTimer = 0;
      this.player.recovering = false;
      this.player.reconstituteTimer = 0;

      this.camera.setWorldSize(
        level.worldWidth || GAME_CONFIG.worldWidth,
        level.worldHeight || GAME_CONFIG.worldHeight
      );
      this.camera.snapTo(this.player.x, this.player.y);

      if (enterPlaying) {
        this.levelTransition = {
          active: true,
          age: 0,
          duration: 0.72,
          roman: level.roman,
          name: level.name,
          label: level.difficulty?.label || '',
        };
        this.setState(GAME_STATES.PLAYING);
      } else {
        this._emitHud();
      }
      return true;
    }

    _applyAudioSettings() {
      if (!this.audio) return;
      this.audio.setEnabled(this.settings.soundEnabled);
      this.audio.setMusicEnabled?.(this.settings.musicEnabled ?? true);
      this.audio.setSfxVolume?.(this.settings.sfxVolume ?? 0.8);
      this.audio.setMusicVolume?.(this.settings.musicVolume ?? 0.45);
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
      this.audio?.setMusicDucked?.(nextState !== GAME_STATES.PLAYING);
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
      this._applyAudioSettings();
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
      this.maxUnlockedIndex = 0;
      this.score = 0;
      this.scoreFloat = 0;
      this.highScore = 0;
      this.bestScoresByLevel = {};
      this.rewardsByLevel = {};
      this.lastCompletionReward = null;
      this.justUnlockedLevelIndex = null;
      saveStoredProgress(
        this.clearedLevels,
        this.maxUnlockedIndex,
        this.highScore,
        this.bestScoresByLevel,
        this.rewardsByLevel
      );
      this.loadLevel(0, false);
      this._notify('warning', 'PROGRESS RESET', 'All chamber records cleared.');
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
      const next =
        this.levelIndex + 1 < getLevelCount() && this.isLevelUnlocked(this.levelIndex + 1)
          ? this.levelIndex + 1
          : 0;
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

      if (this.input.wasKeyJustPressed('KeyM')) {
        const nextSound = !this.settings.soundEnabled;
        this.updateSettings({ soundEnabled: nextSound });
        this._notify(
          nextSound ? 'success' : 'warning',
          nextSound ? 'AUDIO ENABLED' : 'AUDIO MUTED',
          nextSound ? 'Mechanical SFX & soundtrack active' : 'Press M to unmute'
        );
      }

      if (this.state !== GAME_STATES.EXITED) {
        for (let i = 1; i <= GAME_CONFIG.totalLevels; i += 1) {
          if (this.input.wasKeyJustPressed(`Digit${i}`)) {
            if (this.isLevelUnlocked(i - 1)) {
              this.loadLevel(i - 1, true);
            } else {
              this.audio?.playClang(0.35);
            }
            break;
          }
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

      for (const gear of this.movingGears) {
        const effSpeed = gear.speed * (gear.speedMultiplier || 1);
        gear.effectiveSpeed = effSpeed;
        gear.angle += effSpeed * dt;
        if (gear.flashTimer > 0) {
          gear.flashTimer = Math.max(0, gear.flashTimer - dt);
        }
        if (gear.moveRange > 0 && dt > 0) {
          const prevX = gear.x;
          const prevY = gear.y;
          const offset = Math.sin(this.time * gear.moveFreq + (gear.phase || 0)) * gear.moveRange;
          gear.x = gear.moveAxis === 'x' ? gear.baseX + offset : gear.baseX;
          gear.y = gear.moveAxis === 'y' ? gear.baseY + offset : gear.baseY;
          gear.vx = (gear.x - prevX) / dt;
          gear.vy = (gear.y - prevY) / dt;
        }
      }

      if (this.levelTransition.active) {
        this.levelTransition.age += dt;
        if (this.levelTransition.age >= this.levelTransition.duration) {
          this.levelTransition.active = false;
        }
      }
      if (this.balancePulseTimer > 0) {
        this.balancePulseTimer = Math.max(0, this.balancePulseTimer - dt);
      }

      this._updateSteamVents(level, dt);
      this._updateForgeEmbers(level, dt);
      this._updateParticles(dt);
      this._updateShockwaves(dt);

      if (this.state !== GAME_STATES.PLAYING) {
        this.gyroscope.update(0, 0, dt * 0.35, 0);
        this.player.animState = 'idle';
        this.camera.update(this.player.x, this.player.y, dt);
        return;
      }

      this.wind.update(dt);
      const windSnap = this.wind.getSnapshot();
      this._updateWindParticles(level, windSnap, dt);

      const joltEvent = this.jolts.update(dt, windSnap.signedForce);
      const hazardEvents = this.hazardSystem.update(dt, this.movingGears);
      if (this.warningSoundCooldown > 0) {
        this.warningSoundCooldown = Math.max(0, this.warningSoundCooldown - dt);
      }
      if (hazardEvents.warningCount > 0 && this.warningSoundCooldown <= 0) {
        this.warningSoundCooldown = 0.25;
        this.audio?.playWarningTick();
      }
      for (const slam of hazardEvents.slams) {
        this.platformBalancer.applyHazardImpulse(
          this.platforms,
          slam.x,
          slam.y,
          slam.intensity
        );
        this.gyroscope.perturb(0.05 * slam.intensity);
        this.camera.addShake(3.0 + slam.intensity * 3.5, 0.2);
        this.audio?.playPistonSlam();
        this._spawnSparks(slam.x, slam.y, THEME.amberGlow, 10);
      }
      for (const jet of hazardEvents.jetBursts) {
        this.platformBalancer.applyHazardImpulse(
          this.platforms,
          jet.x,
          jet.y,
          jet.intensity * 0.5
        );
        this._spawnSparks(jet.x, jet.y, THEME.amberGlow, 6);
      }
      const crankInput = this.input.getGyroCrankAxis();
      const trimInput = this.input.getGyroTrimAxis();

      if (this.gyroHumCooldown > 0) {
        this.gyroHumCooldown = Math.max(0, this.gyroHumCooldown - dt);
      }
      if (this.conveyorHumCooldown > 0) {
        this.conveyorHumCooldown = Math.max(0, this.conveyorHumCooldown - dt);
      }

      if ((crankInput !== 0 || trimInput !== 0) && this.gyroHumCooldown <= 0) {
        this.gyroHumCooldown = 0.22;
        const snap = this.gyroscope.getStateSnapshot();
        const spinSpeed = Math.max(
          Math.abs(snap.outerVelocity),
          Math.abs(snap.innerVelocity)
        );
        this.audio?.playGyroHum(Math.min(1, spinSpeed / 6));
      }

      if (this.input.wasGyroActivationJustPressed()) {
        const act = this.gyroscope.registerActivation();
        if (act.shouldReverse) {
          this.levelProgress.conveyorReversals += 1;
          const reversed = this.conveyorSystem.reverseAdjacentConveyors(this.conveyors);
          this._addScore(120, false);
          this._notify(
            'success',
            'CONVEYOR REVERSAL',
            `+120 Score • ${reversed.length} conveyor(s) reversed`
          );
          this.audio?.playConveyorReverse();
          this.camera.addShake(3.2, 0.18);

          const primaryGyro = level.gyroscopes?.[0];
          if (primaryGyro) {
            this.shockwaves.push({
              x: primaryGyro.x,
              y: primaryGyro.y,
              startRadius: primaryGyro.radius * 0.4,
              endRadius: primaryGyro.radius * 1.65,
              age: 0,
              duration: 0.5,
              color: THEME.aetherCyan,
            });
          }
          for (const conv of reversed) {
            this._spawnSparks(conv.x + 14, conv.y + conv.h * 0.5, THEME.aetherCyan, 6);
            this._spawnSparks(conv.x + conv.w - 14, conv.y + conv.h * 0.5, THEME.aetherCyan, 6);
          }
        }
      }

      const gyroEvents = this.gyroscope.update(
        crankInput,
        trimInput,
        dt,
        windSnap.signedForce,
        windSnap.lullFactor
      );

      if (joltEvent.triggered) {
        this.gyroscope.applyExternalImpact(joltEvent.direction, joltEvent.intensity);
        this.platformBalancer.applyJolt(
          this.platforms,
          joltEvent.direction,
          joltEvent.intensity
        );
        this.camera.addShake(4.5 + joltEvent.intensity * 7.5, 0.34);
        this.audio?.playJolt(joltEvent.intensity);

        const primaryGyro = level.gyroscopes?.[0];
        if (primaryGyro) {
          this.shockwaves.push({
            x: primaryGyro.x,
            y: primaryGyro.y,
            startRadius: primaryGyro.radius * 0.5,
            endRadius: primaryGyro.radius * 1.9,
            age: 0,
            duration: 0.52,
            color: '#ff6259',
          });
          this._spawnSparks(primaryGyro.x, primaryGyro.y, THEME.amberGlow, 14);
        }
        for (const vent of level.vents || []) {
          this._spawnSparks(vent.x, vent.y, '#ff9b36', 6);
        }
      }
      if (gyroEvents.crankTicked) {
        this.audio?.playCrankTick();
      }
      if (gyroEvents.justAligned) {
        this.audio?.playAttune();
        this.audio?.playBalanceSuccess();
        this.balancePulseTimer = 0.7;
        for (const plat of this.platforms) {
          if (plat.gyroLinked) {
            this._spawnSparks(plat.x + plat.w * 0.5, plat.y, THEME.aetherCyan, 4);
          }
        }
        const primaryGyro = level.gyroscopes?.[0];
        if (primaryGyro) {
          this.shockwaves.push({
            x: primaryGyro.x,
            y: primaryGyro.y,
            startRadius: primaryGyro.radius * 0.4,
            endRadius: primaryGyro.radius * 1.4,
            age: 0,
            duration: 0.48,
            color: THEME.aetherCyan,
          });
        }
      }
      const gyroSnap = this.gyroscope.getStateSnapshot();
      this.platformBalance = this.platformBalancer.update(
        this.platforms,
        gyroSnap,
        this.player,
        this.time,
        dt,
        windSnap.signedForce,
        windSnap.lullFactor
      );
      if (
        this.prevPlatformStatus !== 'BALANCED' &&
        this.platformBalance.status === 'BALANCED'
      ) {
        this.balancePulseTimer = 0.65;
        this.audio?.playBalanceSuccess();
        for (const plat of this.platforms) {
          if (plat.gyroLinked) {
            this._spawnSparks(plat.x + plat.w * 0.5, plat.y, THEME.aetherCyan, 3);
          }
        }
      }
      this.prevPlatformStatus = this.platformBalance.status;
      this.conveyorSystem.update(this.conveyors, gyroSnap, this.time, dt);

      // Track per-level & multi-stage objectives
      this.levelProgress.levelElapsed += dt;
      if (gyroSnap.bothAligned && !this.levelProgress.gyroCalibrated) {
        this.levelProgress.gyroCalibrated = true;
        this._addScore(100, false);
        this._notify('success', 'GYROSCOPE SYNCED', '+100 Score • Gimbal rings aligned');
      }
      if (
        this.levelProgress.gyroCalibrated &&
        this.platformBalance.status === 'BALANCED' &&
        !this.levelProgress.platformsBalanced
      ) {
        this.levelProgress.platformsBalanced = true;
      }
      if (gyroSnap.bothAligned && this.platformBalance.status === 'BALANCED') {
        this.levelProgress.preciseBalanceSeconds += dt;
        this._addScore(15 * dt, false);
      }
      if (
        windSnap.label === 'LULL' &&
        (gyroSnap.bothAligned ||
          (gyroSnap.stability >= 0.72 && this.platformBalance.status === 'BALANCED'))
      ) {
        this.levelProgress.lullStabilized = true;
      }

      // Stage 2 Final Stability Challenge progression (e.g. Level 5 The Grand Gyro)
      const hasFinalStage = (level.objectives || []).some(
        (o) => o.type === 'finalStabilityHold'
      );
      if (hasFinalStage) {
        const preSummary = this._getObjectiveStates(level);
        if (preSummary.stage1Complete) {
          if (!this.levelProgress.stage2Unlocked) {
            this.levelProgress.stage2Unlocked = true;
            this._addScore(200, false);
            this._notify(
              'success',
              'STAGE 2 UNLOCKED',
              '+200 Score • Hold Grand Gyro stability ≥75%!'
            );
            this.audio?.playAttune();
            const primaryGyro = level.gyroscopes?.[0];
            if (primaryGyro) {
              this.shockwaves.push({
                x: primaryGyro.x,
                y: primaryGyro.y,
                startRadius: primaryGyro.radius * 0.4,
                endRadius: primaryGyro.radius * 2.2,
                age: 0,
                duration: 0.65,
                color: THEME.aetherCyan,
              });
              this._spawnBurst(primaryGyro.x, primaryGyro.y, THEME.aetherCyan, 16);
            }
          }
          if (gyroSnap.stability >= 0.75 && this.platformBalance.status === 'BALANCED') {
            this.levelProgress.finalStabilitySeconds += dt * (gyroSnap.bothAligned ? 1.25 : 1);
          } else if (gyroSnap.stability < 0.42) {
            this.levelProgress.finalStabilitySeconds = Math.max(
              0,
              this.levelProgress.finalStabilitySeconds - dt * 0.45
            );
          }
        }
      }

      // Emit warning sparks from unstable platforms
      if (this.platformBalance.unstableCount > 0) {
        this.unstableSparkTimer += dt;
        if (this.unstableSparkTimer >= 0.28) {
          this.unstableSparkTimer = 0;
          for (const plat of this.platforms) {
            if (plat.isUnstable) {
              this._spawnSparks(plat.x + plat.w * 0.5, plat.y + plat.h, '#ff6259', 2);
            }
          }
        }
      } else {
        this.unstableSparkTimer = 0;
      }

      const joltSnap = this.jolts.getSnapshot();
      const ringKey = `${gyroSnap.outerDeg}/${gyroSnap.innerDeg}/${gyroSnap.bothAligned}`;
      const tiltKey = `${this.platformBalance.dominantTiltDeg}/${this.platformBalance.status}`;
      const windKey = `${windSnap.dirSign}/${windSnap.percent}/${windSnap.label}`;
      const actKey = `${gyroSnap.activationCount}/${gyroSnap.reversalNoticeActive}`;

      this._updatePlayerHealthAndRecovery(level, gyroSnap, dt);

      if (this.player.reconstituteTimer <= 0) {
        this._updatePlayer(level, dt, windSnap.signedForce);
        const hazardHit = this.hazardSystem.checkPlayerCollision(
          this.player,
          this.collision
        );
        if (hazardHit) {
          this._applyPlayerDamage(
            this.levelHazardDamage * hazardHit.damageScale,
            hazardHit.nx,
            hazardHit.ny,
            hazardHit.contactX,
            hazardHit.contactY
          );
        }
      }

      const objSummary = this._getObjectiveStates(level);
      const objectiveKey = objSummary.items
        .map((o) => `${o.current}/${o.target}/${o.locked ? 'L' : 'U'}`)
        .join('|');
      const scoreKey = `${this.score}/${this.highScore}`;
      const integrityKey = `${Math.round(this.player.integrity)}/${this.player.recovering}/${this.player.reconstituteTimer > 0 ? 1 : 0}`;
      if (
        gyroSnap.stabilityPercent !== this.lastReportedStability ||
        ringKey !== this.lastReportedRingKey ||
        tiltKey !== this.lastReportedTiltKey ||
        windKey !== this.lastReportedWindKey ||
        joltSnap.phase !== this.lastReportedJoltPhase ||
        actKey !== this.lastReportedActivationKey ||
        integrityKey !== this.lastReportedIntegrityKey ||
        objectiveKey !== this.lastReportedObjectiveKey ||
        scoreKey !== this.lastReportedScoreKey
      ) {
        this.lastReportedStability = gyroSnap.stabilityPercent;
        this.lastReportedRingKey = ringKey;
        this.lastReportedTiltKey = tiltKey;
        this.lastReportedWindKey = windKey;
        this.lastReportedJoltPhase = joltSnap.phase;
        this.lastReportedActivationKey = actKey;
        this.lastReportedIntegrityKey = integrityKey;
        this.lastReportedObjectiveKey = objectiveKey;
        this.lastReportedScoreKey = scoreKey;
        this._emitHud();
      }

      this.camera.update(this.player.x, this.player.y, dt);
      this._checkNodes();
      this._checkLevelCompletion();
    }

    _updatePlayer(level, dt, windForce = 0) {
      const cfg = GAME_CONFIG.player;
      const player = this.player;
      const halfH = player.height * 0.5;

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

      // Horizontal acceleration / braking (with gentle gravitational slide on steep tilted platforms)
      const slopeAngle = player.onGround ? player.groundSlopeAngle : 0;
      const isSteepSlope = Math.abs(slopeAngle) > 0.08;
      const slopeSlideVx = isSteepSlope ? Math.sin(slopeAngle) * 260 : 0;
      const targetVx = moveX !== 0 ? moveX * cfg.moveSpeed + slopeSlideVx * 0.35 : slopeSlideVx;
      const accel = player.onGround
        ? moveX !== 0
          ? cfg.groundAccel
          : isSteepSlope
          ? cfg.groundDecel * 0.25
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

      // Gravity & gentle aerodynamic wind drift when airborne
      player.vy = Math.min(cfg.maxFallSpeed, player.vy + cfg.gravity * dt);
      if (!player.onGround && Math.abs(windForce) > 0.08) {
        player.vx += windForce * 115 * dt;
      }

      if (this.clangCooldown > 0) {
        this.clangCooldown = Math.max(0, this.clangCooldown - dt);
      }
      if (this.gearFeedbackCooldown > 0) {
        this.gearFeedbackCooldown = Math.max(0, this.gearFeedbackCooldown - dt);
      }

      const worldW = level.worldWidth || GAME_CONFIG.worldWidth;
      const worldH = level.worldHeight || GAME_CONFIG.worldHeight;
      const bounds = {
        minX: GAME_CONFIG.arenaPadding + 7,
        maxX: worldW - GAME_CONFIG.arenaPadding - 7,
        minY: GAME_CONFIG.arenaPadding + 7,
        floorY: worldH - GAME_CONFIG.arenaPadding - 7,
      };

      const col = this.collision.stepPlayer(
        player,
        this.solidGroups,
        this.movingGears,
        bounds,
        dt
      );

      // Landing feedback
      if (col.landed) {
        const impact = Math.min(0.28, col.impactSpeed / 2300);
        player.scaleX = 1 + impact;
        player.scaleY = 1 - impact;
        const dustColor =
          col.standingSurface === 'conveyor'
            ? 'rgba(255, 155, 56, 0.85)'
            : 'rgba(219, 176, 92, 0.85)';
        this._spawnFootDust(player.x, player.y + halfH, 8, dustColor);
        this.audio?.playLand(Math.min(1, col.impactSpeed / 720));
        if (col.impactSpeed > 540) {
          this.camera.addShake(2.6, 0.12);
        }
      }

      // Wall / Ceiling impact feedback (throttled)
      if ((col.wallHit || col.ceilingHit) && this.clangCooldown <= 0) {
        this.clangCooldown = 0.18;
        const sx = col.ceilingHit ? player.x : col.wallContactX;
        const sy = col.ceilingHit ? player.y - halfH : col.wallContactY;
        this._spawnSparks(sx, sy, THEME.brassHighlight, 5);
        this.audio?.playClang(0.3);
      }

      // Moving gear collision feedback (sparks + rim flash + shake + gear mesh + gyro perturb)
      if (col.gearHit && this.gearFeedbackCooldown <= 0) {
        this.gearFeedbackCooldown = 0.2;
        this._spawnSparks(col.gearContactX, col.gearContactY, THEME.amberGlow, 10);
        this.camera.addShake(3.4, 0.14);
        this.audio?.playClang(0.75);
        this.audio?.playGearMesh(Math.min(1, col.gearImpactSpeed / 380));
        this.gyroscope.perturb(0.08);
        for (const gear of this.movingGears) {
          const dx = col.gearContactX - gear.x;
          const dy = col.gearContactY - gear.y;
          if (dx * dx + dy * dy <= (gear.radius + 16) * (gear.radius + 16)) {
            gear.flashTimer = 0.16;
          }
        }
      }

      if (col.gearHit && col.gearHazardous) {
        this._applyPlayerDamage(
          this.levelHazardDamage * 0.85,
          col.gearContactNx,
          col.gearContactNy,
          col.gearContactX,
          col.gearContactY
        );
      }

      // Spring squash/stretch smoothly back to (1, 1)
      const spring = 1 - Math.exp(-14 * dt);
      player.scaleX += (1 - player.scaleX) * spring;
      player.scaleY += (1 - player.scaleY) * spring;

      // Conveyor mechanical hum when riding moving belts
      if (
        player.onGround &&
        Math.abs(player.groundConveyorSpeed) > 35 &&
        this.conveyorHumCooldown <= 0
      ) {
        this.conveyorHumCooldown = 0.36;
        this.audio?.playConveyorHum(Math.sign(player.groundConveyorSpeed));
      }

      // Update animation state & walk cycle
      if (!player.onGround) {
        player.animState = player.vy < 0 ? 'jump' : 'fall';
      } else if (Math.abs(player.vx) > 20) {
        player.animState = 'walk';
        player.walkPhase += (Math.abs(player.vx) / 36) * dt * 2.1;
        this.stepTimer += dt;
        if (this.stepTimer >= cfg.stepInterval) {
          this.stepTimer = 0;
          this._spawnFootDust(
            player.x - player.facing * 6,
            player.y + halfH,
            2,
            'rgba(205, 195, 175, 0.6)'
          );
        }
      } else {
        player.animState = 'idle';
        player.walkPhase = 0;
        this.stepTimer = 0;
      }
    }

    _spawnSparks(x, y, color, count) {
      if (this.settings.steamFx === 'off') return;
      const n = this.settings.steamFx === 'reduced' ? Math.ceil(count * 0.5) : count;
      for (let i = 0; i < n; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 140;
        this._spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 40,
          size: 2 + Math.random() * 2,
          maxLife: 0.25 + Math.random() * 0.2,
          color,
          alpha: 0.95,
          glow: true,
          grow: false,
          gravity: 240,
        });
      }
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

      for (const node of this.nodes) {
        if (!node.attuned && this.collision.overlapsNode(this.player, node)) {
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
        if (node.attuned) {
          attunedCount += 1;
        }
      }

      if (newlyAttuned) {
        const nodePoints = Math.round(250 * (1 + this.levelIndex * 0.25));
        this._addScore(nodePoints, false);
        this._notify(
          'success',
          'NODE ATTUNED',
          `+${nodePoints} Score • ${attunedCount}/${this.nodes.length} synchronized`
        );
        if (this.player.integrity < this.player.maxIntegrity) {
          this.player.integrity = Math.min(
            this.player.maxIntegrity,
            this.player.integrity + 35
          );
          this.player.recoveryDelayTimer = 0;
        }
        this._emitHud();
      }
    }

    _addScore(points, emit = true) {
      if (!Number.isFinite(points) || points === 0) return;
      this.scoreFloat = Math.max(0, this.scoreFloat + points);
      this.score = Math.round(this.scoreFloat);
      if (this.score > this.highScore) {
        this.highScore = this.score;
        if (!this.recordNotificationShown) {
          this.recordNotificationShown = true;
          this._notify('success', 'NEW HIGH SCORE', `Record set: ${this.highScore}`);
        }
      }
      if (emit) {
        this._emitHud();
      }
    }

    _notify(kind, title, detail = '') {
      this.onNotification({
        kind,
        title,
        detail,
        time: this.time,
      });
    }

    _getObjectiveStates(level) {
      const attunedCount = this.nodes.filter((n) => n.attuned).length;
      const defs = level?.objectives || [
        {
          id: 'attune_nodes',
          type: 'attuneNodes',
          label: 'Attune Aether Nodes',
          target: this.nodes.length,
        },
      ];

      // Evaluate Stage 1 completion before gating any Stage 2 objective
      let stage1Complete = true;
      for (const def of defs) {
        if ((def.stage || 1) !== 1) continue;
        const target = def.target || 1;
        let current = 0;
        if (def.type === 'alignGyro') {
          current = this.levelProgress.gyroCalibrated ? 1 : 0;
        } else if (def.type === 'balancePlatforms') {
          current = this.levelProgress.platformsBalanced ? 1 : 0;
        } else if (def.type === 'triggerReversal') {
          current = Math.min(target, this.levelProgress.conveyorReversals);
        } else if (def.type === 'holdPreciseBalance') {
          current = Math.min(target, Math.floor(this.levelProgress.preciseBalanceSeconds));
        } else if (def.type === 'lullStabilize') {
          current = this.levelProgress.lullStabilized ? 1 : 0;
        } else {
          current = Math.min(target, attunedCount);
        }
        if (current < target) {
          stage1Complete = false;
        }
      }

      let completedCount = 0;
      let stage2Active = false;
      let stage2Progress = 0;
      const items = defs.map((def) => {
        const target = def.target || 1;
        const stage = def.stage || 1;
        const locked = stage > 1 && !stage1Complete;
        let current = 0;
        if (def.type === 'alignGyro') {
          current = this.levelProgress.gyroCalibrated ? 1 : 0;
        } else if (def.type === 'balancePlatforms') {
          current = this.levelProgress.platformsBalanced ? 1 : 0;
        } else if (def.type === 'triggerReversal') {
          current = Math.min(target, this.levelProgress.conveyorReversals);
        } else if (def.type === 'holdPreciseBalance') {
          current = Math.min(target, Math.floor(this.levelProgress.preciseBalanceSeconds));
        } else if (def.type === 'lullStabilize') {
          current = this.levelProgress.lullStabilized ? 1 : 0;
        } else if (def.type === 'finalStabilityHold') {
          stage2Active = !locked;
          current = locked ? 0 : Math.min(target, Math.floor(this.levelProgress.finalStabilitySeconds));
          stage2Progress = locked ? 0 : Math.min(1, this.levelProgress.finalStabilitySeconds / target);
        } else {
          current = Math.min(target, attunedCount);
        }
        const done = !locked && current >= target;
        if (done) {
          completedCount += 1;
        }
        return {
          id: def.id,
          type: def.type,
          stage,
          locked,
          label: def.label,
          current,
          target,
          done,
        };
      });

      return {
        items,
        completedCount,
        totalCount: items.length,
        stage1Complete,
        stage2Active,
        stage2Progress,
        allComplete: items.length > 0 && completedCount === items.length,
      };
    }

    _checkLevelCompletion() {
      if (this.state !== GAME_STATES.PLAYING) return;
      const level = getLevelByIndex(this.levelIndex);
      const summary = this._getObjectiveStates(level);
      if (!summary.allComplete) return;

      const baseBonus = 500 * (this.levelIndex + 1);
      const integrityPct = Math.max(0, Math.round(this.player.integrity));
      const integrityBonus = integrityPct * 5;
      const elapsedSec = Math.max(1, Math.round(this.levelProgress.levelElapsed));
      const speedBonus = Math.max(0, 120 - elapsedSec) * 4;
      const totalReward = baseBonus + integrityBonus + speedBonus;
      const prevHigh = this.highScore;
      this._addScore(totalReward, false);

      const rank =
        integrityPct >= 85 && elapsedSec <= 75
          ? 'S'
          : integrityPct >= 55
          ? 'A'
          : 'B';
      const medal =
        rank === 'S'
          ? 'Aether Crown'
          : rank === 'A'
          ? 'Brass Gear'
          : 'Copper Seal';

      const prevBest = this.bestScoresByLevel[this.levelIndex] || 0;
      if (this.score > prevBest) {
        this.bestScoresByLevel[this.levelIndex] = this.score;
      }

      const rankPriority = { S: 3, A: 2, B: 1 };
      const prevReward = this.rewardsByLevel[this.levelIndex];
      if (
        !prevReward ||
        rankPriority[rank] > (rankPriority[prevReward.rank] || 0) ||
        this.score > (prevReward.score || 0)
      ) {
        this.rewardsByLevel[this.levelIndex] = {
          rank,
          medal,
          score: this.score,
        };
      }

      this.lastCompletionReward = {
        baseBonus,
        integrityBonus,
        speedBonus,
        totalReward,
        rank,
        medal,
        levelScore: this.score,
        isNewHighScore: this.score > prevHigh,
      };

      this.clearedLevels.add(this.levelIndex);
      const nextIdx = this.levelIndex + 1;
      let unlockedNow = null;
      if (nextIdx < getLevelCount() && this.maxUnlockedIndex < nextIdx) {
        this.maxUnlockedIndex = nextIdx;
        unlockedNow = nextIdx;
      }
      this.justUnlockedLevelIndex = unlockedNow;
      saveStoredProgress(
        this.clearedLevels,
        this.maxUnlockedIndex,
        this.highScore,
        this.bestScoresByLevel,
        this.rewardsByLevel
      );

      this._notify(
        'success',
        `CHAMBER ${level.roman} ATTUNED`,
        `+${totalReward} Bonus • Rank ${rank} (${medal})`
      );
      if (unlockedNow !== null) {
        const nextLvl = getLevelByIndex(unlockedNow);
        this._notify(
          'success',
          `CHAMBER ${nextLvl.roman} UNLOCKED`,
          `${nextLvl.name} is now accessible`
        );
      }

      if (this.levelIndex === getLevelCount() - 1) {
        this.audio?.playVictory();
      } else {
        this.audio?.playRecover();
      }
      this.setState(GAME_STATES.LEVEL_COMPLETE);
    }

    _updatePlayerHealthAndRecovery(level, gyroSnap, dt) {
      const p = this.player;
      const cfg = GAME_CONFIG.player;

      if (p.invulnTimer > 0) {
        p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      }
      if (p.hitFlashTimer > 0) {
        p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
      }

      if (p.reconstituteTimer > 0) {
        p.reconstituteTimer = Math.max(0, p.reconstituteTimer - dt);
        p.recovering = false;
        if (p.reconstituteTimer === 0) {
          p.integrity = p.maxIntegrity;
          p.x = level.spawn.x;
          p.y = level.spawn.y;
          p.vx = 0;
          p.vy = 0;
          p.onGround = false;
          p.invulnTimer = 1.5;
          p.recoveryDelayTimer = 0;
          this._spawnBurst(p.x, p.y, THEME.aetherCyan, 18);
          this.shockwaves.push({
            x: p.x,
            y: p.y,
            startRadius: 12,
            endRadius: 72,
            age: 0,
            duration: 0.42,
            color: THEME.aetherCyan,
          });
          this.audio?.playRecover();
          this._emitHud();
        }
        return;
      }

      if (p.integrity < p.maxIntegrity) {
        if (p.recoveryDelayTimer > 0) {
          p.recoveryDelayTimer = Math.max(0, p.recoveryDelayTimer - dt);
          p.recovering = false;
        } else {
          p.recovering = true;
          const rateBoost = gyroSnap.bothAligned ? 1.45 : gyroSnap.stability >= 0.65 ? 1.15 : 0.85;
          p.integrity = Math.min(p.maxIntegrity, p.integrity + cfg.recoveryRate * rateBoost * dt);
          if (p.integrity >= p.maxIntegrity) {
            p.recovering = false;
            this.audio?.playRecover();
          }
        }
      } else {
        p.recovering = false;
      }
    }

    _applyPlayerDamage(amount, nx = 0, ny = -1, contactX = null, contactY = null) {
      const p = this.player;
      const cfg = GAME_CONFIG.player;
      if (p.invulnTimer > 0 || p.reconstituteTimer > 0) return;

      p.integrity = Math.max(0, p.integrity - amount);
      p.invulnTimer = cfg.invulnDuration;
      p.hitFlashTimer = 0.28;
      p.recoveryDelayTimer = cfg.recoveryDelay;
      p.recovering = false;

      // Knockback impulse away from hazard
      const pushX = Math.abs(nx) > 0.15 ? Math.sign(nx) : -p.facing;
      p.vx = pushX * 310;
      p.vy = Math.min(-240, (ny || -0.7) * 320);
      p.onGround = false;
      p.scaleX = 1.24;
      p.scaleY = 0.78;

      const fxX = contactX ?? p.x;
      const fxY = contactY ?? p.y;
      this._spawnBurst(fxX, fxY, '#ff6259', 14);
      this.shockwaves.push({
        x: fxX,
        y: fxY,
        startRadius: 10,
        endRadius: 68,
        age: 0,
        duration: 0.36,
        color: '#ff6259',
      });
      this.camera.addShake(6.5, 0.25);
      this.gyroscope.perturb(0.08);
      this.audio?.playDamage();

      if (p.integrity <= 0) {
        p.reconstituteTimer = 0.72;
        p.vx = 0;
        p.vy = 0;
        this._addScore(-150, false);
        this._notify(
          'failure',
          'INTEGRITY FAILURE',
          'Emergency reconstitution • -150 Score'
        );
        this._spawnBurst(p.x, p.y, THEME.amberGlow, 18);
      } else {
        this._notify(
          'failure',
          'HULL IMPACT',
          `-${Math.round(amount)}% Integrity • ${Math.round(p.integrity)}% remaining`
        );
      }

      this._emitHud();
    }

    _updateWindParticles(level, windSnap, dt) {
      if (this.settings.steamFx === 'off') return;
      const strength = Math.abs(windSnap.signedForce);
      const worldW = level.worldWidth || GAME_CONFIG.worldWidth;
      const worldH = level.worldHeight || GAME_CONFIG.worldHeight;
      const rateMult = this.settings.steamFx === 'reduced' ? 2.4 : 1;

      // Calm Lull atmosphere: gentle floating dust motes instead of sharp wind streaks
      if (windSnap.label === 'LULL' || strength < 0.16) {
        this.windParticleTimer += dt;
        if (this.windParticleTimer < 0.22 * rateMult) return;
        this.windParticleTimer = 0;

        this._spawnParticle({
          x: this.camera.x + Math.random() * GAME_CONFIG.logicalWidth,
          y: 120 + Math.random() * (worldH - 220),
          vx: windSnap.signedForce * 42 + (Math.random() - 0.5) * 14,
          vy: -(10 + Math.random() * 14),
          size: 2.2 + Math.random() * 1.6,
          maxLife: 2.0 + Math.random() * 1.1,
          color: 'rgba(130, 238, 240, 0.72)',
          alpha: 0.45,
          glow: true,
          grow: false,
          streak: false,
        });
        return;
      }

      const interval = Math.max(0.035, (0.14 - strength * 0.09) * rateMult);
      this.windParticleTimer += dt;
      if (this.windParticleTimer < interval) return;
      this.windParticleTimer = 0;

      const dir = windSnap.signedForce >= 0 ? 1 : -1;
      const speed = (320 + strength * 460) * dir;

      this._spawnParticle({
        x: dir > 0 ? Math.max(40, this.camera.x - 20) : Math.min(worldW - 40, this.camera.x + GAME_CONFIG.logicalWidth + 20),
        y: 80 + Math.random() * (worldH - 160),
        vx: speed,
        vy: (Math.random() - 0.5) * 24,
        size: 1.5 + strength * 1.2,
        maxLife: 0.9 + Math.random() * 0.6,
        color: windSnap.label === 'GUST' ? 'rgba(245, 214, 138, 0.82)' : 'rgba(140, 232, 232, 0.72)',
        alpha: 0.38 + strength * 0.32,
        glow: false,
        grow: false,
        streak: true,
      });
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
        if (pt.gravity) {
          pt.vy += pt.gravity * dt;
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
        movingGears: this.movingGears,
        hazards: this.hazardSystem.hazards,
        hazardTelemetry: this.hazardSystem.getSnapshot(),
        platforms: this.platforms,
        conveyors: this.conveyors,
        gyro: this.gyroscope.getStateSnapshot(),
        wind: this.wind.getSnapshot(),
        jolt: this.jolts.getSnapshot(),
        nodes: this.nodes,
        objectives: this._getObjectiveStates(level),
        particles: this.particles,
        shockwaves: this.shockwaves,
        player: this.player,
        balancePulse: this.balancePulseTimer,
        transition: this.levelTransition,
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
        maxUnlockedIndex: this.maxUnlockedIndex,
        justUnlockedLevelIndex: this.justUnlockedLevelIndex,
        score: this.score,
        highScore: this.highScore,
        bestScoresByLevel: { ...this.bestScoresByLevel },
        rewardsByLevel: { ...this.rewardsByLevel },
        completionReward: this.lastCompletionReward,
        objectives: this._getObjectiveStates(level),
        settings: { ...this.settings },
        gyro: this.gyroscope.getStateSnapshot(),
        platformBalance: { ...this.platformBalance },
        wind: this.wind.getSnapshot(),
        jolt: this.jolts.getSnapshot(),
        hazardTelemetry: this.hazardSystem.getSnapshot(),
        playerStatus: {
          integrity: this.player.integrity,
          maxIntegrity: this.player.maxIntegrity,
          invulnTimer: this.player.invulnTimer,
          recovering: this.player.recovering,
          reconstituteTimer: this.player.reconstituteTimer,
        },
        runSummary: {
          integrity: Math.round(this.player.integrity),
          reversals: this.levelProgress.conveyorReversals,
          elapsedSeconds: Math.max(1, Math.round(this.levelProgress.levelElapsed)),
          clearedCount: this.clearedLevels.size,
          score: this.score,
          highScore: this.highScore,
        },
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
