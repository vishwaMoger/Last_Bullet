/* Asset manifest + loader */
(function (global) {
  'use strict';
  const IMG = {};
  const list = [];
  const add = (key, path) => list.push([key, 'assets/img/' + path + '.png']);

  ['zombie', 'robot', 'civ'].forEach((c) => {
    const poses = c === 'zombie' ? ['idle', 'talk', 'hurt', 'fallDown', 'cheer0', 'cheer1', 'walk0', 'walk1', 'hold', 'down']
      : ['idle', c === 'civ' ? 'think' : 'talk', 'hurt', 'fallDown', 'cheer0', 'cheer1', 'hold', 'down'];
    poses.forEach((p) => add(`${c}_${p}`, `char/${c}_${p}`));
  });
  ['ranger', 'scout', 'dude', 'bolt', 'zed'].forEach((h) => {
    ['idle', 'cheer0', 'cheer1', 'hurt', 'think'].forEach((p) => add(`h_${h}_${p}`, `char/h_${h}_${p}`));
    ['arm', 'body', 'hand', 'head', 'headFocus', 'headShock', 'leg'].forEach((p) => add(`h_${h}_part_${p}`, `char/h_${h}_part_${p}`));
  });

  ['wood', 'stone', 'metal', 'explosive', 'glass'].forEach((m) => {
    ['s', 'w2', 'w3', 't2', 'b2', 'b3', 't3', 'b4', 'circle', 'tri'].forEach((k) => add(`${m}_${k}`, `block/${m}_${k}`));
  });
  ['Glass', 'Wood', 'Stone'].forEach((m) => [1, 2, 3].forEach((i) => add(`debris${m}${i}`, `block/debris${m}_${i}`)));
  ['grass', 'dirt', 'sand', 'snow', 'rock', 'starGold', 'starSilver', 'starBronze', 'fill_grass', 'fill_sand', 'fill_snow'].forEach((t) => add('tile_' + t, 'tile/' + t));

  ['backgroundColorGrass', 'backgroundColorDesert', 'backgroundCastles', 'backgroundColorForest', 'backgroundForest', 'backgroundColorFall'].forEach((b) => add(b, 'bg/' + b));
  ['cloud1', 'cloud2', 'cloud3', 'cloud4', 'cloud5', 'cloud6', 'cloud7', 'cloud8', 'tree', 'treeLong', 'treePine', 'treeSmall_green1',
    'treeSmall_green2', 'treePalm', 'cactus1', 'cactus2', 'cactus3', 'pyramid', 'pyramidMayan', 'castleSmall', 'castleSmallAlt', 'castleWall',
    'tower', 'towerAlt', 'treeFrozen', 'treePineFrozen', 'treeLongFrozen', 'treeSnow', 'treePineSnow', 'house1', 'houseAlt1', 'houseSmall1',
    'houseSmallAlt1', 'bush1', 'bush2', 'bush3', 'bushAlt1', 'bushAlt2', 'bushOrange1', 'fence', 'fenceIron', 'sun', 'moon', 'treeDead',
    'treeOrange', 'treePineOrange'].forEach((e) => add('el_' + e, 'bg/el_' + e));

  ['muzzle_01', 'muzzle_02', 'muzzle_03', 'spark_01', 'spark_02', 'spark_04', 'spark_05', 'spark_06', 'trace_01', 'trace_02', 'smoke_01',
    'smoke_04', 'smoke_07', 'star_01', 'star_04', 'star_06', 'magic_01', 'magic_02', 'magic_03', 'magic_04', 'magic_05', 'twirl_01',
    'twirl_02', 'twirl_03', 'light_01', 'light_02', 'flare_01', 'circle_05', 'dirt_01', 'dirt_02', 'scorch_01', 'scorch_02', 'window_01']
    .forEach((f) => add('fx_' + f, 'fx/' + f));
  for (let i = 0; i < 9; i++) { add('explosion' + i, 'fx/explosion0' + i); add('puff' + i, 'fx/puff0' + i); }
  for (let i = 0; i < 7; i++) add('bsmoke' + i, 'fx/bsmoke0' + i);
  ['rifle', 'bullet_gold_long', 'bullet_empty_long', 'star', 'star_outline', 'red_square_flat', 'grey_square_flat'].forEach((u) => add('ui_' + u, 'ui/' + u));

  function load(onProgress) {
    let done = 0;
    return Promise.all(list.map(([k, src]) => new Promise((res) => {
      const im = new Image();
      im.onload = () => { IMG[k] = im; done++; onProgress && onProgress(done / list.length); res(); };
      im.onerror = () => { console.warn('missing', src); done++; res(); };
      im.src = src;
    })));
  }
  global.RRAssets = { IMG, load, count: () => list.length };
})(window);
