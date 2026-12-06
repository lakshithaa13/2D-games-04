/**
 * GYROFORGE — Procedural Steampunk Web Audio Synthesizer (Zero External Assets)
 */
(function initAudio(global) {
  'use strict';

  const GYROFORGE = (global.GYROFORGE = global.GYROFORGE || {});

  class SoundManager {
    constructor(enabled = true) {
      this.enabled = enabled;
      this.musicEnabled = true;
      this.sfxVolume = 0.8;
      this.musicVolume = 0.45;
      this.ctx = null;
      this.sfxGain = null;
      this.musicGain = null;
      this.musicTimer = null;
      this.musicStep = 0;
      this.musicDucked = false;

      if (global.document) {
        global.document.addEventListener('visibilitychange', () => {
          if (!this.ctx) return;
          if (global.document.hidden) {
            this.ctx.suspend().catch(() => {});
          } else if (this.enabled) {
            this.ctx.resume().catch(() => {});
          }
        });
      }
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
      this._syncGains();
      if (!this.enabled) {
        this.stopMusic();
      }
    }

    setMusicEnabled(enabled) {
      this.musicEnabled = Boolean(enabled);
      this._syncGains();
      if (!this.musicEnabled) {
        this.stopMusic();
      } else if (this.enabled && this.ctx) {
        this.startMusic();
      }
    }

    setSfxVolume(volume) {
      this.sfxVolume = Math.max(0, Math.min(1, Number(volume) || 0));
      this._syncGains();
    }

    setMusicVolume(volume) {
      this.musicVolume = Math.max(0, Math.min(1, Number(volume) || 0));
      this._syncGains();
    }

    setMusicDucked(ducked) {
      this.musicDucked = Boolean(ducked);
      this._syncGains();
    }

    _syncGains() {
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        if (this.sfxGain) {
          const targetSfx = this.enabled ? this.sfxVolume : 0;
          this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.03);
        }
        if (this.musicGain) {
          const duck = this.musicDucked ? 0.35 : 1;
          const targetMusic =
            this.enabled && this.musicEnabled
              ? this.musicVolume * this.sfxVolume * duck
              : 0;
          this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.08);
        }
      } catch {
        // Ignore gain scheduling errors
      }
    }

    _ensureContext(allowWhenMuted = false) {
      if (!this.enabled && !allowWhenMuted) return null;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        if (!this.ctx) {
          this.ctx = new AudioCtx();
          this.sfxGain = this.ctx.createGain();
          this.musicGain = this.ctx.createGain();
          this.sfxGain.connect(this.ctx.destination);
          this.musicGain.connect(this.ctx.destination);
          this._syncGains();
        }
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        if (this.enabled && this.musicEnabled && !this.musicTimer) {
          this.startMusic();
        }
        return this.enabled ? this.ctx : null;
      } catch {
        return null;
      }
    }

    _getSfxDest() {
      return this.sfxGain || this.ctx?.destination;
    }

    startMusic() {
      if (!this.enabled || !this.musicEnabled) return;
      const ctx = this._ensureContext(true);
      if (!ctx || !this.musicGain) return;
      if (this.musicTimer !== null) return;

      // Procedural dark steampunk clockwork ambient loop (zero external audio files)
      const scale = [110, 130.81, 146.83, 164.81, 196, 220, 261.63, 293.66];
      const pattern = [0, 3, 4, 2, 0, 5, 4, 3];

      const scheduleStep = () => {
        if (!this.enabled || !this.musicEnabled || !this.ctx || !this.musicGain) return;
        if (this.ctx.state === 'suspended') return;
        try {
          const now = this.ctx.currentTime;
          const step = this.musicStep % 16;
          this.musicStep += 1;

          // Clockwork escapement tick every step
          const tickOsc = this.ctx.createOscillator();
          const tickGain = this.ctx.createGain();
          tickOsc.type = 'triangle';
          tickOsc.frequency.setValueAtTime(step % 4 === 0 ? 920 : 680, now);
          tickOsc.frequency.exponentialRampToValueAtTime(220, now + 0.025);
          tickGain.gain.setValueAtTime(step % 4 === 0 ? 0.028 : 0.015, now);
          tickGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
          tickOsc.connect(tickGain);
          tickGain.connect(this.musicGain);
          tickOsc.start(now);
          tickOsc.stop(now + 0.036);

          // Warm Dorian harmonic pulse every 2 steps
          if (step % 2 === 0) {
            const noteFreq = scale[pattern[(step / 2) % pattern.length]];
            const padOsc = this.ctx.createOscillator();
            const padGain = this.ctx.createGain();
            padOsc.type = 'sine';
            padOsc.frequency.setValueAtTime(noteFreq, now);
            padGain.gain.setValueAtTime(0.001, now);
            padGain.gain.linearRampToValueAtTime(0.042, now + 0.14);
            padGain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
            padOsc.connect(padGain);
            padGain.connect(this.musicGain);
            padOsc.start(now);
            padOsc.stop(now + 0.88);
          }

          // Deep forge boiler sub-drone every 8 steps
          if (step % 8 === 0) {
            const bassOsc = this.ctx.createOscillator();
            const bassGain = this.ctx.createGain();
            bassOsc.type = 'triangle';
            bassOsc.frequency.setValueAtTime(step === 0 ? 55 : 65.41, now);
            bassGain.gain.setValueAtTime(0.001, now);
            bassGain.gain.linearRampToValueAtTime(0.055, now + 0.35);
            bassGain.gain.exponentialRampToValueAtTime(0.001, now + 3.1);
            bassOsc.connect(bassGain);
            bassGain.connect(this.musicGain);
            bassOsc.start(now);
            bassOsc.stop(now + 3.15);
          }
        } catch {
          // Ignore transient Web Audio errors
        }
      };

      scheduleStep();
      this.musicTimer = global.setInterval(scheduleStep, 420);
    }

    stopMusic() {
      if (this.musicTimer !== null) {
        global.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      this._syncGains();
    }

    playClick() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(190, now + 0.055);

        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.065);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playAttune() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);

        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.24);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playPulse() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);

        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.18);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playJump() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.11);

        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.14);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playLand(intensity = 0.5) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const vol = Math.min(0.08, 0.025 + intensity * 0.045);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, now);
        osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);

        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.11);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playClang(intensity = 0.5) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const vol = Math.min(0.075, 0.02 + intensity * 0.045);
        osc.type = 'square';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);

        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.13);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playCrankTick() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(320, now + 0.035);

        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.045);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playJolt(intensity = 0.6) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(92, now);
        osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);

        gain.gain.setValueAtTime(Math.min(0.11, 0.045 + intensity * 0.055), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.32);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playConveyorReverse() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(310, now);
        osc1.frequency.exponentialRampToValueAtTime(620, now + 0.16);

        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(465, now + 0.06);
        osc2.frequency.exponentialRampToValueAtTime(280, now + 0.24);

        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this._getSfxDest());

        osc1.start(now);
        osc2.start(now + 0.06);
        osc1.stop(now + 0.27);
        osc2.stop(now + 0.27);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playWarningTick() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(760, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);

        gain.gain.setValueAtTime(0.032, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.055);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playPistonSlam() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.2);

        gain.gain.setValueAtTime(0.085, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.23);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playDamage() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(240, now);
        osc1.frequency.exponentialRampToValueAtTime(75, now + 0.24);

        osc2.type = 'square';
        osc2.frequency.setValueAtTime(165, now);
        osc2.frequency.exponentialRampToValueAtTime(55, now + 0.24);

        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this._getSfxDest());

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.27);
        osc2.stop(now + 0.27);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playRecover() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.22);

        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.25);
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playVictory() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const notes = [330, 440, 554.37, 659.25, 880];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const start = now + idx * 0.08;
          osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freq, start);

          gain.gain.setValueAtTime(0.06, start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);

          osc.connect(gain);
          gain.connect(this._getSfxDest());
          osc.start(start);
          osc.stop(start + 0.44);
        });
      } catch {
        // Ignore audio errors on restricted devices
      }
    }

    playGearMesh(intensity = 0.5) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(280 + intensity * 140, now);
        osc.frequency.exponentialRampToValueAtTime(115, now + 0.055);
        gain.gain.setValueAtTime(0.028 + intensity * 0.02, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.065);
      } catch {
        // Ignore audio errors
      }
    }

    playGyroHum(speedRatio = 0.5) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const base = 175 + Math.min(1, speedRatio) * 95;
        osc.frequency.setValueAtTime(base, now);
        osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.09);
        gain.gain.setValueAtTime(0.022, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.12);
      } catch {
        // Ignore audio errors
      }
    }

    playConveyorHum(dirSign = 1) {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const f1 = dirSign >= 0 ? 140 : 120;
        const f2 = dirSign >= 0 ? 170 : 95;
        osc.frequency.setValueAtTime(f1, now);
        osc.frequency.exponentialRampToValueAtTime(f2, now + 0.07);
        gain.gain.setValueAtTime(0.022, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(gain);
        gain.connect(this._getSfxDest());
        osc.start(now);
        osc.stop(now + 0.085);
      } catch {
        // Ignore audio errors
      }
    }

    playBalanceSuccess() {
      const ctx = this._ensureContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        [523.25, 659.25].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const t = now + idx * 0.055;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.045, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
          osc.connect(gain);
          gain.connect(this._getSfxDest());
          osc.start(t);
          osc.stop(t + 0.2);
        });
      } catch {
        // Ignore audio errors
      }
    }
  }

  GYROFORGE.SoundManager = SoundManager;
})(window);
