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
      hudState: document.getElementById('hud-state'),
      footerLevelName: document.getElementById('footer-level-name'),
      levelGrid: document.getElementById('level-grid'),
      completeTitle: document.getElementById('complete-title'),
      completeDesc: document.getElementById('complete-desc'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnPause: document.getElementById('btn-pause'),
      overlays: {
        [GAME_STATES.MENU]: document.getElementById('overlay-menu'),
        [GAME_STATES.LEVEL_SELECT]: document.getElementById('overlay-levels'),
        [GAME_STATES.PAUSED]: document.getElementById('overlay-pause'),
        [GAME_STATES.LEVEL_COMPLETE]: document.getElementById('overlay-complete'),
      },
    };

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

        if (idx === snapshot.levelIndex) {
          card.classList.add('is-active');
        }
        if (snapshot.clearedLevels.has(idx)) {
          card.classList.add('is-cleared');
        }

        const statusText = snapshot.clearedLevels.has(idx)
          ? 'Attuned'
          : `${lvl.nodes.length} Nodes`;

        card.innerHTML = `
          <span class="level-card__num">CHAMBER ${lvl.roman}</span>
          <span class="level-card__name">${lvl.name}</span>
          <span class="level-card__status">${statusText}</span>
        `;

        card.addEventListener('click', () => {
          engine.loadLevel(idx, true);
        });

        dom.levelGrid.appendChild(card);
      });
    }

    function syncOverlays(snapshot) {
      Object.entries(dom.overlays).forEach(([stateKey, el]) => {
        if (!el) return;
        el.hidden = snapshot.state !== stateKey;
      });

      if (snapshot.state === GAME_STATES.LEVEL_SELECT) {
        renderLevelCards(snapshot);
      }

      if (snapshot.state === GAME_STATES.LEVEL_COMPLETE) {
        const isFinal = snapshot.levelIndex === snapshot.totalLevels - 1;
        if (dom.completeTitle) {
          dom.completeTitle.textContent = isFinal
            ? 'Forge Mastered'
            : `Chamber ${snapshot.level.roman} Attuned`;
        }
        if (dom.completeDesc) {
          dom.completeDesc.textContent = isFinal
            ? 'All five GYROFORGE chambers resonate in harmony.'
            : `${snapshot.level.name} synchronized. Proceed to the next chamber.`;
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
      if (dom.hudState) {
        dom.hudState.textContent = snapshot.state.replace('_', ' ');
      }
      if (dom.footerLevelName) {
        dom.footerLevelName.textContent = `Chamber ${snapshot.level.roman} — ${snapshot.level.name}`;
      }
    }

    const engine = new GyroforgeEngine({
      input,
      renderer,
      onStateChange: syncOverlays,
      onHudUpdate: syncHud,
    });

    document.getElementById('btn-start')?.addEventListener('click', () => {
      engine.startNewOrResume();
    });

    document.getElementById('btn-open-select')?.addEventListener('click', () => {
      engine.setState(GAME_STATES.LEVEL_SELECT);
    });

    document.getElementById('btn-levels')?.addEventListener('click', () => {
      engine.setState(GAME_STATES.LEVEL_SELECT);
    });

    document.getElementById('btn-close-select')?.addEventListener('click', () => {
      engine.setState(GAME_STATES.MENU);
    });

    document.getElementById('btn-pause')?.addEventListener('click', () => {
      if (engine.state === GAME_STATES.PLAYING || engine.state === GAME_STATES.PAUSED) {
        engine.togglePause();
      } else {
        engine.startNewOrResume();
      }
    });

    document.getElementById('btn-reset')?.addEventListener('click', () => {
      engine.resetCurrentLevel();
    });

    document.getElementById('btn-resume')?.addEventListener('click', () => {
      engine.togglePause();
    });

    document.getElementById('btn-pause-levels')?.addEventListener('click', () => {
      engine.setState(GAME_STATES.LEVEL_SELECT);
    });

    document.getElementById('btn-pause-menu')?.addEventListener('click', () => {
      engine.setState(GAME_STATES.MENU);
    });

    document.getElementById('btn-next-level')?.addEventListener('click', () => {
      engine.advanceToNextLevel();
    });

    document.getElementById('btn-replay-level')?.addEventListener('click', () => {
      engine.resetCurrentLevel();
    });

    const handleResize = () => renderer.resize();
    window.addEventListener('resize', handleResize);

    engine.start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGame, { once: true });
  } else {
    initGame();
  }
})(window);
