/* Ad layer. One API for the game, two backends:
   - Playgama Bridge (window.bridge, initialised by the host page) on real portals;
   - a clearly labelled placeholder ad everywhere else, so every reward flow can be played and tested.
   Rules followed (Playgama Bridge docs): grant a reward only on the 'rewarded' state; the game picks where an
   interstitial may go, the SDK decides how often; hide rewarded buttons when they are unsupported; pause and
   mute the game while any ad is open. */
(function (global) {
  'use strict';
  const hooks = { pause: () => {}, resume: () => {} };
  const Ads = {
    kind: 'mock',
    get rewardedSupported() { return this.kind === 'bridge' ? !!global.bridge.advertisement.isRewardedSupported : true; },
    get interstitialSupported() { return this.kind === 'bridge' ? !!global.bridge.advertisement.isInterstitialSupported : true; },
    setHooks(h) { Object.assign(hooks, h); },
    init() {
      const b = global.bridge;
      this.kind = b && b.advertisement && b.EVENT_NAME ? 'bridge' : 'mock';
      return this.kind;
    },

    // resolves true only when the player watched the whole ad
    rewarded(placement) {
      if (this.kind === 'bridge') {
        const ad = global.bridge.advertisement, EV = global.bridge.EVENT_NAME.REWARDED_STATE_CHANGED;
        return new Promise((res) => {
          let got = false;
          const on = (st) => {
            if (st === 'opened') hooks.pause();
            if (st === 'rewarded') got = true;
            if (st === 'closed' || st === 'failed') { ad.off && ad.off(EV, on); hooks.resume(); res(got); }
          };
          ad.on(EV, on); ad.showRewarded(placement);
        });
      }
      return mock(true, placement);
    },

    // resolves when the ad is over (or was skipped by the SDK's own frequency rules)
    interstitial(placement) {
      if (this.kind === 'bridge') {
        const ad = global.bridge.advertisement, EV = global.bridge.EVENT_NAME.INTERSTITIAL_STATE_CHANGED;
        return new Promise((res) => {
          const on = (st) => {
            if (st === 'opened') hooks.pause();
            if (st === 'closed' || st === 'failed') { ad.off && ad.off(EV, on); hooks.resume(); res(); }
          };
          ad.on(EV, on); ad.showInterstitial(placement);
        });
      }
      // the placeholder mimics the SDK's default spacing (60 s) so testing feels like a real portal
      const now = Date.now();
      if (now - (Ads._lastInter || 0) < 60000) return Promise.resolve();
      Ads._lastInter = now;
      return mock(false, placement);
    },
  };

  // placeholder ad: a full-screen card with a countdown; rewarded ads can't be skipped before the end
  function mock(rewarded, placement) {
    return new Promise((res) => {
      hooks.pause();
      const el = document.createElement('div'); el.className = 'adbox';
      el.innerHTML = `<div class="adcard"><div class="ribbon neutral">Advertisement</div>
        <p class="ad-what">Ad placeholder · ${rewarded ? 'rewarded' : 'between levels'}</p>
        <p class="ad-note">On Playgama and other portals a real ad plays here.</p>
        <div class="ad-count"><span>5</span></div>
        <button class="btn" disabled>${rewarded ? 'Claim reward' : 'Continue'}</button></div>`;
      document.getElementById('app').appendChild(el);
      const n = el.querySelector('.ad-count span'), btn = el.querySelector('button');
      let t = rewarded ? 5 : 3; n.textContent = t;
      const iv = setInterval(() => { t--; n.textContent = Math.max(0, t); if (t <= 0) { clearInterval(iv); btn.disabled = false; btn.focus(); } }, 1000);
      btn.onclick = () => { clearInterval(iv); el.remove(); hooks.resume(); res(rewarded ? true : undefined); };
    });
  }

  global.RRAds = Ads;
})(window);
