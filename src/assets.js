/* Asset manifest + loader (pixel art by Ansimuz, CC0) */
(function (global) {
  'use strict';
  const IMG = {};
  const list = [];
  const add = (key, path) => list.push([key, 'assets/' + path + '.png']);

  ['vex', 'kade'].forEach((h) => ['body', 'arm', 'idle', 'hurt', 'jump'].forEach((p) => add(`${h}_${p}`, `px/${h}_${p}`)));
  ['skel', 'skelc', 'rise', 'risec', 'death', 'ghost', 'egg_idle', 'egg_shoot', 'gato', 'fx_boom', 'fx_boom2', 'fx_shot', 'fx_hit', 'fx_muzzle']
    .forEach((k) => add(k, 'px/' + k));
  ['woman', 'oldman', 'bearded', 'hat-man'].forEach((v) => add('civ_' + v, 'px/civ_' + v));

  ['neon_skyline-a', 'neon_skyline-b', 'neon_buildings-bg', 'neon_near-buildings-bg', 'warped_tiles', 'cyber_tiles',
    'red_back', 'red_middle', 'red_front', 'cem_background', 'cem_mountains', 'cem_graveyard', 'cem_tileset',
    'town_background', 'town_middleground', 'town_tileset', 'stone_tile'].forEach((k) => add(k, 'env/' + k));
  ['banner-neon', 'banner-sushi', 'banner-coke', 'banner-scroll', 'banner-big', 'banner-side', 'monitorface', 'hotel-sign', 'antenna']
    .forEach((k) => add('prop_' + k, 'env/prop_' + k));
  ['banner-a', 'banner-b', 'banner-c', 'banner-d', 'banner-e', 'lights'].forEach((k) => add('rprop_' + k, 'env/rprop_' + k));
  ['v-red', 'v-yellow', 'v-police', 'v-truck'].forEach((k) => add('car_' + k, 'env/car_' + k));
  ['statue', 'stone-1', 'stone-2', 'stone-3', 'stone-4', 'tree-1', 'tree-2', 'tree-3', 'bush-large', 'bush-small'].forEach((k) => add('cprop_' + k, 'env/cprop_' + k));
  ['house-a', 'house-b', 'house-c', 'street-lamp', 'well', 'wagon', 'sign', 'crate', 'barrel', 'crate-stack'].forEach((k) => add('tprop_' + k, 'env/tprop_' + k));
  ['wall', 'wall-b', 'ground', 'ground-wall', 'ground-wall-b', 'roof', 'window', 'window-bars', 'top-wood', 'wood-legs'].forEach((k) => add('ttile_' + k, 'env/ttile_' + k));

  function load(onProgress) {
    let done = 0;
    const total = list.length + 1;
    const imgs = Promise.all(list.map(([k, src]) => new Promise((res) => {
      const im = new Image();
      im.onload = () => { IMG[k] = im; done++; onProgress && onProgress(done / total); res(); };
      im.onerror = () => { console.warn('missing', src); done++; res(); };
      im.src = src;
    })));
    const meta = fetch('assets/px/meta.json').then((r) => r.json()).then((m) => { global.RRMeta = m; done++; });
    return Promise.all([imgs, meta]);
  }
  global.RRAssets = { IMG, load, count: () => list.length };
})(window);
