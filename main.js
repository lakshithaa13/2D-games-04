/**
 * GYROFORGE — Application Entry Point & UI Controller
 */
(function initMain(global) {
  'use strict';

  const GYROFORGE = global.GYROFORGE;

  function initGame() {
    if (!GYROFORGE) {
      throw new Error('GYROFORGE namespace failed to initialize.');
    }

    const {
      GAME_CONFIG,
      GAME_STATES,
      LEVELS,
      SoundManager,
      InputManager,
      Renderer,
      GyroforgeEngine,
    } = GYROFORGE;

    const canvas = document.getElementById('game-canvas');
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error('Missing #game-canvas element.');
    }

    const dom = {
      hudLevel: document.getElementById('hud-level'),
      hudNodes: document.getElementById('hud-nodes'),
      hudObjectives: document.getElementById('hud-objectives'),
      hudStability: document.getElementById('hud-stability'),
      hudRings: document.getElementById('hud-rings'),
      hudTilt: document.getElementById('hud-tilt'),
      hudWind: document.getElementById('hud-wind'),
      hudActivations: document.getElementById('hud-activations'),
      hudIntegrity: document.getElementById('hud-integrity'),
      hudScore: document.getElementById('hud-score'),
      hudBest: document.getElementById('hud-best'),
      hudState: document.getElementById('hud-state'),
      hudToastFeed: document.getElementById('hud-toast-feed'),
      footerLevelName: document.getElementById('footer-level-name'),
      levelGrid: document.getElementById('level-grid'),
      completePlate: document.getElementById('complete-plate'),
      completeKicker: document.getElementById('complete-kicker'),
      completeTitle: document.getElementById('complete-title'),
      completeDesc: document.getElementById('complete-desc'),
      completeReward: document.getElementById('complete-reward'),
      completeStats: document.getElementById('complete-stats'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnPause: document.getElementById('btn-pause'),
      btnMute: document.getElementById('btn-mute'),
      settingSteam: document.getElementById('setting-steam'),
      settingGlow: document.getElementById('setting-glow'),
      settingPointer: document.getElementById('setting-pointer'),
      settingSound: document.getElementById('setting-sound'),
      settingMusic: document.getElementById('setting-music'),
      settingSfxVol: document.getElementById('setting-sfx-vol'),
      settingMusicVol: document.getElementById('setting-music-vol'),
      overlays: {
        [GAME_STATES.MENU]: document.getElementById('overlay-menu'),
        [GAME_STATES.LEVEL_SELECT]: document.getElementById('overlay-levels'),
        [GAME_STATES.SETTINGS]: document.getElementById('overlay-settings'),
        [GAME_STATES.EXITED]: document.getElementById('overlay-exit'),
        [GAME_STATES.PAUSED]: document.getElementById('overlay-pause'),
        [GAME_STATES.LEVEL_COMPLETE]: document.getElementById('overlay-complete'),
      },
    };

    const audio = new SoundManager(true);
    const input = new InputManager(
      canvas,
      GAME_CONFIG.logicalWidth,
      GAME_CONFIG.logicalHeight
    );
    const renderer = new Renderer(canvas);

    function renderLevelCards(snapshot) {
      if (!dom.levelGrid) return;
      dom.levelGrid.innerHTML = '';

      LEVELS.forEach((lvl, idx) => {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card';
        card.setAttribute('role', 'listitem');

        const unlocked = idx <= (snapshot.maxUnlockedIndex ?? 0);
        const cleared = snapshot.clearedLevels.has(idx);

        if (idx === snapshot.levelIndex) {
          card.classList.add('is-active');
        }
        if (cleared) {
          card.classList.add('is-cleared');
        }
        if (!unlocked) {
          card.classList.add('is-locked');
          card.disabled = true;
        }

        const prevRoman = idx > 0 ? LEVELS[idx - 1].roman : 'I';
        const diffLabel = lvl.difficulty?.label ? ` • ${lvl.difficulty.label}` : '';
        const reward = snapshot.rewardsByLevel?.[idx];
        const rewardTag = reward ? ` • Rank ${reward.rank} (${reward.score})` : '';
        const statusText = !unlocked
          ? `Locked (Clear ${prevRoman})`
          : cleared
          ? `Attuned${rewardTag || diffLabel}`
          : `${lvl.nodes.length} Nodes${diffLabel}`;

        card.innerHTML = `
          <span class="level-card__num">CHAMBER ${lvl.roman}${!unlocked ? ' • LOCKED' : ''}</span>
          <span class="level-card__name">${lvl.name}</span>
          <span class="level-card__status">${statusText}</span>
        `;

        card.addEventListener('click', () => {
          if (!unlocked) return;
          audio.playClick();
          engine.loadLevel(idx, true);
        });

        dom.levelGrid.appendChild(card);
      });
    }

    function syncSettingsControls(settings) {
      if (!settings) return;
      if (dom.settingSteam instanceof HTMLSelectElement) {
        dom.settingSteam.value = settings.steamFx;
      }
      if (dom.settingGlow instanceof HTMLSelectElement) {
        dom.settingGlow.value = settings.glowQuality;
      }
      if (dom.settingPointer) {
        const enabled = Boolean(settings.pointerControl);
        dom.settingPointer.setAttribute('aria-pressed', String(enabled));
        dom.settingPointer.textContent = enabled ? 'Enabled' : 'Disabled';
      }
      if (dom.settingSound) {
        const enabled = Boolean(settings.soundEnabled);
        dom.settingSound.setAttribute('aria-pressed', String(enabled));
        dom.settingSound.textContent = enabled ? 'Enabled' : 'Muted';
      }
      if (dom.settingMusic) {
        const enabled = Boolean(settings.musicEnabled);
        dom.settingMusic.setAttribute('aria-pressed', String(enabled));
        dom.settingMusic.textContent = enabled ? 'Enabled' : 'Muted';
      }
      if (dom.settingSfxVol instanceof HTMLInputElement) {
        dom.settingSfxVol.value = String(Math.round((settings.sfxVolume ?? 0.8) * 100));
      }
      if (dom.settingMusicVol instanceof HTMLInputElement) {
        dom.settingMusicVol.value = String(Math.round((settings.musicVolume ?? 0.45) * 100));
      }
      if (dom.btnMute) {
        const enabled = Boolean(settings.soundEnabled);
        dom.btnMute.textContent = enabled ? 'Audio: ON' : 'Muted';
        dom.btnMute.classList.toggle('is-muted', !enabled);
      }
    }

    function syncOverlays(snapshot) {
      Object.entries(dom.overlays).forEach(([stateKey, el]) => {
        if (!el) return;
        const active = snapshot.state === stateKey;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-hidden', String(!active));
        if ('inert' in el) {
          el.inert = !active;
        }
      });

      if (snapshot.state === GAME_STATES.LEVEL_SELECT) {
        renderLevelCards(snapshot);
      }

      if (snapshot.state === GAME_STATES.SETTINGS) {
        syncSettingsControls(snapshot.settings);
      }
      if (snapshot.settings && dom.btnMute) {
        const enabled = Boolean(snapshot.settings.soundEnabled);
        dom.btnMute.textContent = enabled ? 'Audio: ON' : 'Muted';
        dom.btnMute.classList.toggle('is-muted', !enabled);
      }

      if (snapshot.state === GAME_STATES.LEVEL_COMPLETE) {
        const isFinal = snapshot.levelIndex === snapshot.totalLevels - 1;
        if (dom.completePlate) {
          dom.completePlate.classList.toggle('is-victory', isFinal);
        }
        if (dom.completeKicker) {
          dom.completeKicker.textContent = isFinal
            ? 'GRAND GYRO HARMONIZED • VICTORY'
            : 'RESONANCE ACHIEVED';
        }
        if (dom.completeTitle) {
          dom.completeTitle.textContent = isFinal
            ? 'The Grand Gyro Mastered'
            : `Chamber ${snapshot.level.roman} Attuned`;
        }
        if (dom.completeDesc) {
          const unlockedLvl =
            typeof snapshot.justUnlockedLevelIndex === 'number'
              ? LEVELS[snapshot.justUnlockedLevelIndex]
              : null;
          dom.completeDesc.textContent = isFinal
            ? 'All five GYROFORGE chambers resonate in harmony! You conquered turbulent winds, external jolts, reversing conveyors, and the Grand Gyro.'
            : unlockedLvl
            ? `${snapshot.level.name} synchronized! Chamber ${unlockedLvl.roman} (${unlockedLvl.name}) is now unlocked.`
            : `${snapshot.level.name} synchronized. Proceed to the next chamber.`;
        }
        if (dom.completeReward) {
          const rw = snapshot.completionReward;
          if (rw) {
            dom.completeReward.innerHTML = `
              <span class="completion-reward__rank">RANK ${rw.rank}</span>
              <span>${rw.medal} &bull; +${rw.totalReward} Reward (Score: ${rw.levelScore})</span>
            `;
            dom.completeReward.style.display = 'inline-flex';
          } else {
            dom.completeReward.style.display = 'none';
          }
        }
        if (dom.completeStats && snapshot.runSummary) {
          const rs = snapshot.runSummary;
          dom.completeStats.innerHTML = `
            <div class="victory-stat">
              <span class="victory-stat__label">TIME</span>
              <span class="victory-stat__val">${rs.elapsedSeconds}s</span>
            </div>
            <div class="victory-stat">
              <span class="victory-stat__label">INTEGRITY</span>
              <span class="victory-stat__val">${rs.integrity}%</span>
            </div>
            <div class="victory-stat">
              <span class="victory-stat__label">REVERSALS</span>
              <span class="victory-stat__val">${rs.reversals}</span>
            </div>
            <div class="victory-stat">
              <span class="victory-stat__label">CHAMBERS</span>
              <span class="victory-stat__val">${rs.clearedCount} / ${snapshot.totalLevels}</span>
            </div>
          `;
        }
        if (dom.btnNextLevel) {
          dom.btnNextLevel.textContent = isFinal ? 'Return to Chamber I' : 'Next Chamber';
        }
      }

      if (dom.btnPause) {
        dom.btnPause.textContent = snapshot.state === GAME_STATES.PAUSED ? 'Resume' : 'Pause';
      }
    }

    function syncHud(snapshot) {
      const paddedLevel = String(snapshot.level.id).padStart(2, '0');
      const paddedTotal = String(snapshot.totalLevels).padStart(2, '0');

      if (dom.hudLevel) {
        dom.hudLevel.textContent = `${paddedLevel} / ${paddedTotal}`;
      }
      if (dom.hudNodes) {
        dom.hudNodes.textContent = `${snapshot.attunedCount} / ${snapshot.totalNodes}`;
      }
      if (dom.hudObjectives && snapshot.objectives) {
        const obj = snapshot.objectives;
        dom.hudObjectives.textContent = `${obj.completedCount} / ${obj.totalCount}`;
        dom.hudObjectives.classList.remove('is-aligned', 'is-partial');
        dom.hudObjectives.classList.add(obj.allComplete ? 'is-aligned' : 'is-partial');
      }
      if (dom.hudStability && snapshot.gyro) {
        const pct = snapshot.gyro.stabilityPercent;
        const tier =
          snapshot.gyro.stability >= 0.65
            ? 'STABLE'
            : snapshot.gyro.stability >= 0.35
            ? 'CAUTION'
            : 'CRIT';
        dom.hudStability.textContent = `${pct}% ${tier}`;
        dom.hudStability.classList.remove('is-stable', 'is-caution', 'is-unstable', 'is-jolting');
        if (snapshot.gyro.stability >= 0.65) {
          dom.hudStability.classList.add('is-stable');
        } else if (snapshot.gyro.stability >= 0.35) {
          dom.hudStability.classList.add('is-caution');
        } else {
          dom.hudStability.classList.add('is-unstable');
        }
        if (snapshot.jolt?.impactActive) {
          dom.hudStability.classList.add('is-jolting');
        }
      }
      if (dom.hudRings && snapshot.gyro) {
        const oStr = String(snapshot.gyro.outerDeg).padStart(3, '0');
        const iStr = String(snapshot.gyro.innerDeg).padStart(3, '0');
        dom.hudRings.textContent = `${oStr}° / ${iStr}°`;
        dom.hudRings.classList.remove('is-aligned', 'is-partial', 'is-caution');
        if (snapshot.gyro.bothAligned) {
          dom.hudRings.classList.add('is-aligned');
        } else if (snapshot.gyro.outerAligned || snapshot.gyro.innerAligned) {
          dom.hudRings.classList.add('is-partial');
        } else {
          dom.hudRings.classList.add('is-caution');
        }
      }
      if (dom.hudTilt && snapshot.platformBalance) {
        const bal = snapshot.platformBalance;
        const deg = bal.dominantTiltDeg || 0;
        const sign = deg > 0 ? '+' : deg < 0 ? '-' : '';
        const degPad = String(Math.abs(deg)).padStart(2, '0');
        const shortStatus =
          bal.status === 'UNSTABLE' ? 'WARN' : bal.status === 'TILTING' ? 'TILT' : 'BAL';
        dom.hudTilt.textContent = `${sign}${degPad}° ${shortStatus}`;
        dom.hudTilt.classList.remove('is-stable', 'is-caution', 'is-unstable');
        if (bal.status === 'BALANCED') {
          dom.hudTilt.classList.add('is-stable');
        } else if (bal.status === 'TILTING') {
          dom.hudTilt.classList.add('is-caution');
        } else {
          dom.hudTilt.classList.add('is-unstable');
        }
      }
      if (dom.hudWind && snapshot.wind) {
        const w = snapshot.wind;
        const arrow = w.dirSign > 0 ? '→' : w.dirSign < 0 ? '←' : '•';
        const pct = String(w.percent).padStart(2, '0');
        const modeTag = w.label === 'LULL' ? 'LULL' : w.label === 'GUST' ? 'GUST' : 'BRZ';
        dom.hudWind.textContent = `${arrow} ${pct}% ${modeTag}`;
        dom.hudWind.classList.remove('is-stable', 'is-partial', 'is-caution', 'is-unstable');
        if (w.label === 'LULL') {
          dom.hudWind.classList.add('is-stable');
        } else if (w.label === 'GUST') {
          dom.hudWind.classList.add('is-unstable');
        } else {
          dom.hudWind.classList.add('is-partial');
        }
      }
      if (dom.hudActivations && snapshot.gyro) {
        const countStr = String(snapshot.gyro.activationCount).padStart(2, '0');
        const step = snapshot.gyro.cycleStep;
        const suffix = snapshot.gyro.reversalNoticeActive ? 'REV!' : `${step}/3`;
        dom.hudActivations.textContent = `${countStr} • ${suffix}`;
        dom.hudActivations.classList.remove('is-aligned', 'is-partial', 'is-caution', 'is-jolting');
        if (snapshot.gyro.reversalNoticeActive) {
          dom.hudActivations.classList.add('is-aligned', 'is-jolting');
        } else if (step === 2) {
          dom.hudActivations.classList.add('is-caution');
        } else {
          dom.hudActivations.classList.add('is-partial');
        }
      }
      if (dom.hudIntegrity && snapshot.playerStatus) {
        const ps = snapshot.playerStatus;
        const pct = Math.max(0, Math.round(ps.integrity));
        dom.hudIntegrity.classList.remove(
          'is-stable',
          'is-aligned',
          'is-caution',
          'is-unstable',
          'is-jolting'
        );
        if (ps.reconstituteTimer > 0) {
          dom.hudIntegrity.textContent = 'REBOOTING';
          dom.hudIntegrity.classList.add('is-unstable', 'is-jolting');
        } else if (ps.recovering) {
          dom.hudIntegrity.textContent = `${pct}% REC`;
          dom.hudIntegrity.classList.add('is-aligned');
        } else if (pct >= 70) {
          dom.hudIntegrity.textContent = `${pct}% OK`;
          dom.hudIntegrity.classList.add('is-stable');
        } else if (pct >= 35) {
          dom.hudIntegrity.textContent = `${pct}% HIT`;
          dom.hudIntegrity.classList.add('is-caution');
        } else {
          dom.hudIntegrity.textContent = `${pct}% CRIT`;
          dom.hudIntegrity.classList.add('is-unstable');
        }
      }
      if (dom.hudScore) {
        const s = Math.max(0, Math.round(snapshot.score || 0));
        dom.hudScore.textContent = String(s).padStart(5, '0');
      }
      if (dom.hudBest) {
        const best = Math.max(0, Math.round(snapshot.highScore || 0));
        dom.hudBest.textContent = String(best).padStart(5, '0');
        dom.hudBest.classList.remove('is-aligned', 'is-partial');
        dom.hudBest.classList.add(
          snapshot.score > 0 && snapshot.score >= best ? 'is-aligned' : 'is-partial'
        );
      }
      if (dom.hudState) {
        dom.hudState.textContent = snapshot.state.replace('_', ' ');
      }
      if (dom.footerLevelName) {
        const diffTag = snapshot.level.difficulty?.label
          ? ` [${snapshot.level.difficulty.label}]`
          : '';
        dom.footerLevelName.textContent = `Chamber ${snapshot.level.roman} — ${snapshot.level.name}${diffTag}`;
      }
    }

    function pushToastNotification(note) {
      if (!dom.hudToastFeed || !note) return;

      while (dom.hudToastFeed.children.length >= 3) {
        dom.hudToastFeed.firstElementChild?.remove();
      }

      const toast = document.createElement('div');
      const kindClass =
        note.kind === 'failure'
          ? 'is-failure'
          : note.kind === 'warning'
          ? 'is-warning'
          : 'is-success';
      toast.className = `hud-toast ${kindClass}`;

      const titleSpan = document.createElement('span');
      titleSpan.className = 'hud-toast__title';
      titleSpan.textContent = note.title || '';

      const detailSpan = document.createElement('span');
      detailSpan.className = 'hud-toast__detail';
      detailSpan.textContent = note.detail || '';

      toast.appendChild(titleSpan);
      toast.appendChild(detailSpan);
      dom.hudToastFeed.appendChild(toast);

      global.setTimeout(() => {
        toast.classList.add('is-leaving');
        global.setTimeout(() => {
          toast.remove();
        }, 260);
      }, 2400);
    }

    const engine = new GyroforgeEngine({
      input,
      renderer,
      audio,
      onStateChange: syncOverlays,
      onHudUpdate: syncHud,
      onNotification: pushToastNotification,
    });

    function bindClick(id, handler) {
      document.getElementById(id)?.addEventListener('click', (e) => {
        e.currentTarget?.blur?.();
        audio.playClick();
        handler();
      });
    }

    // Main Menu & Navigation Buttons
    bindClick('btn-start', () => engine.startNewOrResume());
    bindClick('btn-open-select', () => engine.setState(GAME_STATES.LEVEL_SELECT));
    bindClick('btn-open-settings', () => engine.setState(GAME_STATES.SETTINGS));
    bindClick('btn-exit', () => engine.exitSession());

    // Header Actions
    bindClick('btn-mute', () => {
      const nextSound = !engine.settings.soundEnabled;
      engine.updateSettings({ soundEnabled: nextSound });
      if (nextSound) {
        audio.playClick();
      }
    });
    bindClick('btn-levels', () => engine.setState(GAME_STATES.LEVEL_SELECT));
    bindClick('btn-pause', () => {
      if (engine.state === GAME_STATES.PLAYING || engine.state === GAME_STATES.PAUSED) {
        engine.togglePause();
      } else {
        engine.startNewOrResume();
      }
    });
    bindClick('btn-reset', () => engine.resetCurrentLevel());

    // Level Select Back
    bindClick('btn-close-select', () => engine.returnToPreviousScreen());

    // Settings Controls
    dom.settingSteam?.addEventListener('change', (e) => {
      e.currentTarget?.blur?.();
      audio.playClick();
      engine.updateSettings({ steamFx: e.target.value });
    });

    dom.settingGlow?.addEventListener('change', (e) => {
      e.currentTarget?.blur?.();
      audio.playClick();
      engine.updateSettings({ glowQuality: e.target.value });
    });

    bindClick('setting-pointer', () => {
      engine.updateSettings({ pointerControl: !engine.settings.pointerControl });
    });

    bindClick('setting-sound', () => {
      const nextSound = !engine.settings.soundEnabled;
      engine.updateSettings({ soundEnabled: nextSound });
      if (nextSound) {
        audio.playClick();
      }
    });

    bindClick('setting-music', () => {
      engine.updateSettings({ musicEnabled: !engine.settings.musicEnabled });
    });

    dom.settingSfxVol?.addEventListener('input', (e) => {
      const val = Math.max(0, Math.min(1, Number(e.target.value) / 100));
      engine.updateSettings({ sfxVolume: val });
    });

    dom.settingMusicVol?.addEventListener('input', (e) => {
      const val = Math.max(0, Math.min(1, Number(e.target.value) / 100));
      engine.updateSettings({ musicVolume: val });
    });

    bindClick('btn-reset-settings', () => engine.resetSettings());
    bindClick('btn-reset-progress', () => engine.resetProgress());
    bindClick('btn-close-settings', () => engine.returnToPreviousScreen());

    // Exit Standby
    bindClick('btn-reignite', () => engine.setState(GAME_STATES.MENU));

    // Pause Overlay
    bindClick('btn-resume', () => engine.togglePause());
    bindClick('btn-pause-levels', () => engine.setState(GAME_STATES.LEVEL_SELECT));
    bindClick('btn-pause-settings', () => engine.setState(GAME_STATES.SETTINGS));
    bindClick('btn-pause-menu', () => engine.setState(GAME_STATES.MENU));

    // Complete Overlay
    bindClick('btn-next-level', () => engine.advanceToNextLevel());
    bindClick('btn-replay-level', () => engine.resetCurrentLevel());
    bindClick('btn-complete-menu', () => engine.setState(GAME_STATES.MENU));

    // Responsive HiDPI canvas resize
    const handleResize = () => renderer.resize();
    window.addEventListener('resize', handleResize);

    // Sync initial settings display & boot game loop
    syncSettingsControls(engine.settings);
    engine.start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGame, { once: true });
  } else {
    initGame();
  }
})(window);
