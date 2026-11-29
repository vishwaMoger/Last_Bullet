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
  ['nat_forest_back', 'nat_forest_middle', 'nat_tree', 'nat_forest_tiles', 'nat_sunny_back', 'nat_sunny_tiles', 'nat_far', 'nat_clouds',
    'nat_mtn_bg', 'nat_mtn_far', 'nat_mtn_mountains', 'nat_mtn_trees', 'nat_mtn_fg'].forEach((k) => add(k, 'env/' + k));
  ['banner-neon', 'banner-sushi', 'banner-coke', 'banner-scroll', 'banner-big', 'banner-side', 'monitorface', 'hotel-sign', 'antenna']
    .forEach((k) => add('prop_' + k, 'env/prop_' + k));
  ['banner-a', 'banner-b', 'banner-c', 'banner-d', 'banner-e', 'lights'].forEach((k) => add('rprop_' + k, 'env/rprop_' + k));
  ['v-red', 'v-yellow', 'v-police', 'v-truck'].forEach((k) => add('car_' + k, 'env/car_' + k));
  ['statue', 'stone-1', 'stone-2', 'stone-3', 'stone-4', 'tree-1', 'tree-2', 'tree-3', 'bush-large', 'bush-small'].forEach((k) => add('cprop_' + k, 'env/cprop_' + k));
  ['house-a', 'house-b', 'house-c', 'street-lamp', 'well', 'wagon', 'sign', 'crate', 'barrel', 'crate-stack'].forEach((k) => add('tprop_' + k, 'env/tprop_' + k));
  ['wall', 'wall-b', 'ground', 'ground-wall', 'ground-wall-b', 'roof', 'window', 'window-bars', 'top-wood', 'wood-legs'].forEach((k) => add('ttile_' + k, 'env/ttile_' + k));

  // Kenney CC0 Particle Pack + UI Pack Sci-Fi sprites used on the canvas (tinted at runtime)
  ['circle_02', 'circle_03', 'circle_05', 'trace_01', 'trace_02', 'trace_06', 'trace_07', 'smoke_01', 'smoke_04', 'smoke_07', 'smoke_08',
    'star_04', 'star_06', 'flare_01', 'spark_05', 'spark_06', 'spark_07', 'twirl_01', 'twirl_02', 'twirl_03', 'magic_03', 'magic_04',
    'scorch_01', 'scorch_02', 'flame_05', 'flame_06', 'symbol_02', 'window_03', 'dirt_01', 'light_01',
    'debrisGlass_1', 'debrisGlass_2', 'debrisGlass_3', 'debrisStone_1', 'debrisStone_2', 'debrisStone_3', 'rope'].forEach((k) => add('fx_' + k, 'fx/' + k));
  ['crosshair', 'crosshair_red', 'marker_red', 'marker_gold', 'pip_red', 'pip_grey', 'ic_warning'].forEach((k) => add('ui_' + k, 'ui/' + k));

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
