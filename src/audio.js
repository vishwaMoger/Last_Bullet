/* Sound effects (WebAudio) + music (HTMLAudio) */
(function (global) {
  'use strict';
  const NAMES = ['shot', 'shot2', 'ric_metal0', 'ric_metal1', 'ric_metal2', 'ric_stone0', 'ric_stone1', 'wood0', 'wood1', 'glass0', 'glass1',
    'thud0', 'thud1', 'robot', 'boom0', 'boom1', 'boomlow', 'splat0', 'splat1', 'portal', 'rope', 'click', 'select', 'back', 'star1', 'star2',
    'star3', 'error', 'pluck', 'win', 'lose', 'combo', 'rise', 'bones', 'split'];
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

  const A = {
    ctx: null, buf: {}, sfxOn: store('rr_sfx') !== '0', musicOn: store('rr_music') !== '0', music: {}, current: null, lastPlay: {},
    unlock() {
      if (!this.ctx) {
        const C = global.AudioContext || global.webkitAudioContext; if (!C) return;
        this.ctx = new C();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.8; this.master.connect(this.ctx.destination);
        NAMES.forEach((n) => fetch('assets/sfx/' + n + '.mp3').then((r) => r.arrayBuffer()).then((ab) => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej))).then((b) => { this.buf[n] = b; }).catch(() => {}));
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (this.wantTrack && this.musicOn) this.playMusic(this.wantTrack);
    },
    play(name, o) {
      o = o || {};
      if (!this.sfxOn || !this.ctx || !this.buf[name]) return;
      const now = this.ctx.currentTime;
      if (this.lastPlay[name] && now - this.lastPlay[name] < (o.gap || 0.035)) return;
      this.lastPlay[name] = now;
      const s = this.ctx.createBufferSource(); s.buffer = this.buf[name];
      s.playbackRate.value = (o.rate || 1) * (1 + (o.jitter == null ? 0.06 : o.jitter) * (Math.random() * 2 - 1));
      const g = this.ctx.createGain(); g.gain.value = o.vol == null ? 0.7 : o.vol;
      s.connect(g); g.connect(this.master); s.start();
    },
    pick(base, n, o) { this.play(base + ((Math.random() * n) | 0), o); },
    playMusic(track) {
      this.wantTrack = track;
      if (!this.musicOn) return;
      if (this.current === track && this.music[track] && !this.music[track].paused) return;
      for (const k in this.music) if (k !== track) this._fade(this.music[k], 0, true);
      let el = this.music[track];
      if (!el) { el = this.music[track] = new Audio('assets/sfx/' + track + '.mp3'); el.loop = true; el.volume = 0; }
      this.current = track;
      const p = el.play(); if (p && p.catch) p.catch(() => {});
      this._fade(el, track === 'music_menu' ? 0.45 : 0.32, false);
    },
    _fade(el, to, pauseAtEnd) {
      clearInterval(el._fi);
      el._fi = setInterval(() => {
        const d = to - el.volume;
        if (Math.abs(d) < 0.03) { el.volume = to; clearInterval(el._fi); if (pauseAtEnd && to === 0) el.pause(); return; }
        el.volume = Math.max(0, Math.min(1, el.volume + Math.sign(d) * 0.03));
      }, 40);
    },
    duck(on) { const el = this.music[this.current]; if (el && this.musicOn) this._fade(el, on ? 0.1 : (this.current === 'music_menu' ? 0.45 : 0.32), false); },
    setMusic(on) { this.musicOn = on; store('rr_music', on ? '1' : '0'); if (!on) for (const k in this.music) this._fade(this.music[k], 0, true); else if (this.wantTrack) { this.current = null; this.playMusic(this.wantTrack); } },
    // full silence while an ad (or the platform) holds the game: master gain to zero, music paused
    suspend(on) {
      this.suspended = on;
      if (this.master) this.master.gain.value = on ? 0 : 0.8;
      for (const k in this.music) { const el = this.music[k]; if (on) el.pause(); else if (k === this.current && this.musicOn) el.play().catch(() => {}); }
    },
    setSfx(on) { this.sfxOn = on; store('rr_sfx', on ? '1' : '0'); },
  };
  global.RRAudio = A;
})(window);
