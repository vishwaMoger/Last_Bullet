/* Platform layer: storage, lifecycle messages, pause and audio requests.
   On portals (Playgama Bridge loaded by the page) everything goes through the Bridge, as Playgama requires:
   one storage.get for all keys at start, writes only on meaningful changes, game_ready once playable,
   pause/mute when the host asks. Elsewhere it falls back to localStorage and no-ops. */
(function (global) {
  'use strict';
  const KEYS = ['hx_progress', 'rr_sfx', 'rr_music'];
  const P = {
    kind: 'web', cache: {}, lang: 'en', audioEnabled: true,
    get(k) {
      if (this.kind === 'bridge') return this.cache[k] == null ? null : this.cache[k];
      try { return global.localStorage.getItem(k); } catch (e) { return null; }
    },
    set(k, v) {
      if (this.kind === 'bridge') { this.cache[k] = v; global.bridge.storage.set([k], [v]).catch(() => {}); return; }
      try { global.localStorage.setItem(k, v); } catch (e) { /* storage blocked: progress lives for this visit only */ }
    },
    // called by the Playgama page before any game script loads
    async boot() {
      const b = global.bridge; if (!b) return;
      await b.initialize();
      this.kind = 'bridge';
      try { const vals = await b.storage.get(KEYS); KEYS.forEach((k, i) => { const v = vals && vals[i]; this.cache[k] = v == null ? null : typeof v === 'string' ? v : JSON.stringify(v); }); } catch (e) { /* first run */ }
      this.lang = (b.platform && b.platform.language) || 'en';
      this.audioEnabled = !(b.platform && b.platform.isAudioEnabled === false);
    },
    message(m, data) { if (this.kind === 'bridge') { try { global.bridge.platform.sendMessage(m, data); } catch (e) { /* not relayed here */ } } },
    // the one telemetry adapter: performance_sample goes out as a Bridge analytics (custom) event; elsewhere it is dropped
    event(name, data) {
      if (this.kind !== 'bridge') return;
      try { const a = global.bridge.analytics; if (a && typeof a.send === 'function') a.send(name, data); } catch (e) { /* analytics unavailable */ }
    },
    onHost(onPause, onAudio) {
      if (this.kind !== 'bridge') return;
      const b = global.bridge;
      b.platform.on(b.EVENT_NAME.PAUSE_STATE_CHANGED, onPause);
      b.platform.on(b.EVENT_NAME.AUDIO_STATE_CHANGED, (on) => { this.audioEnabled = on; onAudio(on); });
    },
  };
  global.RRPlatform = P;
})(window);
