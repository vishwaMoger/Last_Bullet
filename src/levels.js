/* Level data. World is 1280x720, ground line usually y=640.
   ground: [x, y, w, h] terrain rects (top-left)
   blocks: {m: wood|stone|metal|glass|tnt, x, y (centre), w, h, a (deg), s (1 static / 0 dynamic), shape: rect|circle|tri, fx}
   enemies: [type z|r|c, x, feetY]
   ropes: [anchorX, anchorY, blockIndex]
   portals: [x1, y1, facingDeg1, x2, y2, facingDeg2, colour]
*/
(function (global) {
  'use strict';
  const FLOOR = [0, 640, 1280, 80];
  const S = (x, y, w, h, o) => Object.assign({ m: 'stone', x, y, w, h }, o || {});
  const Mt = (x, y, w, h, o) => Object.assign({ m: 'metal', x, y, w, h }, o || {});
  const Wd = (x, y, w, h, o) => Object.assign({ m: 'wood', x, y, w, h }, o || {});
  const Gl = (x, y, w, h, o) => Object.assign({ m: 'glass', x, y, w, h }, o || {});
  const T = (x, y, w, h, o) => Object.assign({ m: 'tnt', x, y, w: w || 60, h: h || 60 }, o || {});
  const P = (x, y) => ({ m: 'prism', x, y, w: 56, h: 56, shape: 'circle' });

  const WORLDS = [
    { id: 'meadow', name: 'Mossy Meadow', blurb: 'Where the outbreak began.' },
    { id: 'desert', name: 'Dustbowl Dunes', blurb: 'TNT, ropes and bulletproof robots.' },
    { id: 'frost', name: 'Frosty Keep', blurb: 'Portals, metal and madness.' },
    { id: 'spooky', name: 'Twilight Hollow', blurb: 'Prisms, giants and things that go bump.' },
  ];

  const LEVELS = [
    // ───────────── WORLD 1 · MOSSY MEADOW ─────────────
    {
      name: 'First Contact', world: 'meadow', shots: 3, par: 1, hero: [130, 640],
      hint: 'Drag anywhere to aim. Let go to fire!',
      ground: [FLOOR],
      blocks: [S(1010, 605, 140, 70), Wd(1170, 605, 70, 70), Wd(1170, 535, 70, 70), Wd(1240, 605, 70, 70)],
      enemies: [['z', 1010, 570]],
    },
    {
      name: 'Bank Shot', world: 'meadow', shots: 3, par: 1, hero: [130, 640],
      hint: 'Stone bounces bullets. Try the ceiling!',
      ground: [FLOOR],
      blocks: [S(640, 470, 70, 340), S(860, 120, 760, 40), S(1250, 390, 60, 500)],
      enemies: [['z', 960, 640], ['z', 1110, 640]],
    },
    {
      name: 'Shish Kebab', world: 'meadow', shots: 2, par: 1, hero: [120, 640],
      hint: 'One bullet can pop a whole row of zombies.',
      ground: [FLOOR, [450, 511, 140, 129], [730, 421, 140, 219], [1010, 332, 140, 308]],
      blocks: [],
      enemies: [['z', 520, 511], ['z', 800, 421], ['z', 1080, 332]],
    },
    {
      name: 'The Tunnel', world: 'meadow', shots: 3, par: 2, hero: [255, 330],
      hint: 'Bounce off the floor to sneak inside.',
      ground: [[0, 330, 300, 390], [300, 640, 980, 80]],
      blocks: [S(930, 520, 700, 40), S(1245, 590, 70, 100)],
      enemies: [['z', 700, 500], ['z', 980, 640], ['z', 1130, 640]],
    },
    {
      name: 'Timber!', world: 'meadow', shots: 3, par: 2, hero: [130, 640],
      hint: 'Knock things over to squash zombies.',
      ground: [FLOOR],
      blocks: [S(860, 540, 40, 200), S(1200, 510, 40, 260), Wd(866, 330, 34, 220)],
      enemies: [['z', 990, 640], ['z', 1100, 640], ['z', 1200, 380]],
    },
    {
      name: 'Glass House', world: 'meadow', shots: 3, par: 2, hero: [120, 640],
      hint: 'Glass shatters. Bullets fly right through.',
      ground: [FLOOR, [560, 470, 260, 170]],
      blocks: [Gl(585, 410, 20, 120, { s: 1 }), Gl(795, 410, 20, 120, { s: 1 }), Gl(690, 340, 230, 20, { s: 1 }),
        Gl(390, 575, 24, 130, { s: 1 }), S(1150, 355, 200, 30)],
      enemies: [['z', 690, 470], ['z', 470, 640], ['z', 1150, 340]],
    },
    {
      name: 'Pinball', world: 'meadow', shots: 4, par: 2, hero: [120, 640],
      ground: [FLOOR],
      blocks: [S(640, 20, 1280, 40), S(1260, 330, 40, 620), S(700, 520, 280, 24), S(590, 470, 24, 76),
        S(1150, 300, 200, 24), S(1060, 250, 20, 76), S(430, 250, 24, 200)],
      enemies: [['z', 700, 640], ['z', 760, 508], ['z', 1160, 288]],
    },
    {
      name: 'Fort Rotten', world: 'meadow', shots: 4, par: 3, hero: [120, 640],
      ground: [FLOOR, [760, 560, 520, 160]],
      blocks: [Wd(800, 500, 24, 120), Wd(1000, 500, 24, 120), Wd(1200, 500, 24, 120), Wd(1000, 428, 460, 24),
        Wd(820, 358, 24, 116), Wd(1000, 358, 24, 116), Wd(1180, 358, 24, 116), Wd(1000, 288, 440, 24),
        S(900, 60, 760, 36)],
      enemies: [['z', 900, 560], ['z', 1100, 560], ['z', 905, 416], ['z', 1095, 416], ['z', 1000, 276]],
    },

    // ───────────── WORLD 2 · DUSTBOWL DUNES ─────────────
    {
      name: 'Kaboom!', world: 'desert', shots: 3, par: 1, hero: [130, 640],
      hint: 'Hit TNT to blow up everything nearby.',
      ground: [FLOOR],
      blocks: [S(800, 520, 40, 240), S(1200, 520, 40, 240), S(1000, 150, 520, 30), T(1000, 610, 60, 60)],
      enemies: [['z', 890, 640], ['z', 1110, 640], ['z', 1000, 580]],
    },
    {
      name: 'Hang Time', world: 'desert', shots: 2, par: 1, hero: [130, 640],
      hint: 'Shoot the rope!',
      ground: [FLOOR],
      blocks: [Mt(900, 520, 40, 240), Mt(1060, 520, 40, 240), S(980, 330, 110, 110, { s: 0 })],
      ropes: [[980, 60, 2]],
      enemies: [['z', 980, 640]],
    },
    {
      name: 'Tin Can', world: 'desert', shots: 3, par: 2, hero: [130, 640],
      hint: 'Robots are bulletproof. Blow them up or drop something on them!',
      ground: [FLOOR],
      blocks: [S(900, 100, 700, 30), T(1000, 350, 60, 60)],
      ropes: [[1000, 115, 1]],
      enemies: [['r', 1000, 640], ['z', 700, 640]],
    },
    {
      name: 'Chain Reaction', world: 'desert', shots: 2, par: 1, hero: [120, 640],
      ground: [FLOOR],
      blocks: [S(850, 500, 700, 30), T(570, 460, 50, 50), T(710, 460, 50, 50), T(850, 460, 50, 50), T(990, 460, 50, 50), T(1130, 460, 50, 50)],
      enemies: [['z', 600, 640], ['r', 740, 640], ['z', 880, 640], ['r', 1020, 640], ['z', 1160, 640]],
    },
    {
      name: 'Dominoes', world: 'desert', shots: 2, par: 1, hero: [130, 640],
      hint: 'Wood topples. Start a chain reaction.',
      ground: [FLOOR, [560, 400, 512, 240]],
      blocks: [Wd(600, 305, 26, 190), Wd(672, 305, 26, 190), Wd(744, 305, 26, 190), Wd(816, 305, 26, 190), Wd(888, 305, 26, 190), Wd(960, 305, 26, 190),
        Wd(1015, 360, 80, 80, { shape: 'circle' })],
      enemies: [['r', 1105, 640], ['r', 1192, 640]],
    },
    {
      name: 'Hostages', world: 'desert', shots: 3, par: 2, hero: [130, 640],
      hint: "Don't hit the civilians!",
      ground: [FLOOR],
      blocks: [S(800, 150, 900, 30)],
      enemies: [['c', 500, 640], ['z', 760, 640], ['c', 1000, 640], ['z', 1200, 640]],
    },
    {
      name: 'Heavy Load', world: 'desert', shots: 3, par: 1, hero: [120, 640],
      ground: [FLOOR],
      blocks: [S(640, 20, 1280, 40), S(600, 300, 100, 80, { s: 0 }), T(1000, 330, 60, 60), S(800, 530, 60, 220)],
      ropes: [[600, 40, 1], [1000, 40, 2]],
      enemies: [['r', 600, 640], ['r', 1000, 640], ['z', 800, 420]],
    },
    {
      name: 'Sandstorm Siege', world: 'desert', shots: 4, par: 2, hero: [120, 640],
      ground: [FLOOR, [700, 520, 580, 200]],
      blocks: [S(990, 120, 600, 30), Wd(760, 460, 24, 120), Wd(1240, 460, 24, 120), Wd(1000, 388, 520, 24),
        T(900, 490, 60, 60), T(1100, 490, 60, 60), S(1000, 300, 90, 70, { s: 0 })],
      ropes: [[1000, 135, 6]],
      enemies: [['r', 830, 520], ['z', 1000, 520], ['r', 1170, 520], ['c', 400, 640], ['z', 950, 376], ['z', 1050, 376]],
    },

    // ───────────── WORLD 3 · FROSTY KEEP ─────────────
    {
      name: 'Wormhole', world: 'frost', shots: 2, par: 1, hero: [130, 640],
      hint: 'Portals teleport bullets. In one, out the other!',
      ground: [FLOOR],
      blocks: [Mt(900, 520, 30, 240), Mt(1140, 520, 30, 240), Mt(1020, 415, 270, 30)],
      enemies: [['z', 990, 640]],
      portals: [[620, 520, 180, 1100, 580, 180, 0]],
    },
    {
      name: 'Round Trip', world: 'frost', shots: 3, par: 1, hero: [130, 640],
      ground: [FLOOR],
      blocks: [S(640, 20, 1280, 40), S(800, 430, 60, 420), S(1045, 400, 430, 30)],
      enemies: [['z', 1000, 640], ['z', 1150, 640]],
      portals: [[500, 634, -90, 1235, 570, 180, 0]],
    },
    {
      name: 'Metal Mayhem', world: 'frost', shots: 4, par: 2, hero: [120, 640],
      ground: [FLOOR],
      blocks: [Mt(640, 20, 1280, 40), Mt(1260, 330, 40, 620), Mt(880, 540, 30, 200), Mt(1150, 315, 160, 30), Mt(1060, 265, 20, 70),
        Mt(400, 265, 160, 30), { m: 'metal', shape: 'tri', x: 640, y: 605, w: 70, h: 70 }],
      enemies: [['z', 980, 640], ['z', 1150, 300], ['z', 400, 250]],
    },
    {
      name: 'Ice Palace', world: 'frost', shots: 3, par: 2, hero: [120, 640],
      ground: [FLOOR, [600, 500, 140, 140]],
      blocks: [Gl(670, 400, 120, 20, { s: 1 }), Gl(610, 450, 20, 80, { s: 1 }), Gl(730, 450, 20, 80, { s: 1 }),
        Mt(940, 120, 660, 30), Gl(930, 570, 24, 140, { s: 1 }), Mt(1060, 595, 24, 90), T(1060, 520, 60, 60), Gl(1200, 570, 24, 140, { s: 1 })],
      enemies: [['z', 670, 500], ['r', 990, 640], ['r', 1130, 640]],
    },
    {
      name: 'Portal Bomb', world: 'frost', shots: 3, par: 2, hero: [130, 440],
      hint: 'Robots shrug off bullets. TNT does not.',
      ground: [FLOOR, [0, 440, 260, 280], [820, 300, 460, 40]],
      blocks: [Mt(840, 490, 40, 300), T(1050, 610, 60, 60)],
      enemies: [['r', 960, 640], ['r', 1150, 640], ['z', 1100, 300]],
      portals: [[600, 392, 180, 1050, 395, 90, 1]],
    },
    {
      name: 'Crowd Control', world: 'frost', shots: 3, par: 2, hero: [130, 640],
      ground: [FLOOR],
      blocks: [S(640, 20, 1280, 40), S(900, 470, 30, 340)],
      enemies: [['c', 450, 640], ['z', 620, 640], ['c', 760, 640], ['z', 1000, 640], ['c', 1100, 640], ['z', 1200, 640]],
      portals: [[300, 200, 0, 1150, 300, 180, 0]],
    },
    {
      name: 'Drop Zone', world: 'frost', shots: 3, par: 1, hero: [130, 640],
      ground: [FLOOR],
      blocks: [Mt(640, 20, 1280, 40), Mt(860, 380, 40, 520), S(1060, 260, 120, 100, { s: 0 })],
      ropes: [[1060, 40, 2]],
      enemies: [['r', 1060, 640], ['z', 1180, 640]],
      portals: [[560, 400, 180, 1240, 150, 180, 1]],
    },
    {
      name: 'The Frozen Keep', world: 'frost', shots: 5, par: 3, hero: [120, 640],
      ground: [FLOOR, [760, 480, 520, 240]],
      blocks: [Mt(1020, 40, 520, 30), Wd(800, 420, 24, 120), Wd(1240, 420, 24, 120), Wd(1020, 348, 480, 24),
        Gl(900, 300, 20, 72, { s: 1 }), Gl(1140, 300, 20, 72, { s: 1 }), T(1020, 450, 60, 60), S(1020, 200, 100, 80, { s: 0 })],
      ropes: [[1020, 55, 7]],
      enemies: [['r', 880, 480], ['r', 1160, 480], ['z', 960, 336], ['z', 1080, 336], ['c', 420, 640], ['z', 1020, 480]],
      portals: [[560, 300, 180, 1240, 260, 180, 0]],
    },

    // ───────────── WORLD 4 · TWILIGHT HOLLOW ─────────────
    {
      name: 'Split Decision', world: 'spooky', shots: 3, par: 1, hero: [130, 640],
      hint: 'Shoot the crystal to split your bullet in three!',
      ground: [FLOOR],
      blocks: [P(560, 420), S(800, 247, 120, 30), S(1000, 301, 140, 30), S(1100, 479, 140, 30)],
      enemies: [['z', 800, 232], ['z', 1000, 286], ['z', 1100, 464]],
    },
    {
      name: 'Big Bertha', world: 'spooky', shots: 3, par: 1, hero: [140, 640],
      hint: 'Giants take three hits. Make the bullet come back for more!',
      ground: [FLOOR],
      blocks: [S(30, 450, 40, 380), S(1250, 450, 40, 380)],
      enemies: [['b', 1000, 640], ['z', 1170, 640]],
    },
    {
      name: 'Crystal Garden', world: 'spooky', shots: 4, par: 2, hero: [130, 640],
      ground: [FLOOR],
      blocks: [S(640, 20, 1280, 40), P(450, 300), P(760, 470), S(700, 200, 140, 24), S(950, 330, 140, 24), S(1180, 180, 140, 24), S(1060, 520, 30, 240)],
      enemies: [['z', 700, 188], ['z', 950, 318], ['z', 1180, 168], ['z', 900, 640], ['z', 1170, 640]],
    },
    {
      name: 'Lantern Ropes', world: 'spooky', shots: 3, par: 1, hero: [130, 640],
      ground: [FLOOR],
      blocks: [S(900, 20, 800, 40), P(420, 250), T(700, 300), T(900, 300), T(1100, 300)],
      ropes: [[700, 40, 2], [900, 40, 3], [1100, 40, 4]],
      enemies: [['r', 700, 640], ['b', 900, 640], ['r', 1100, 640]],
    },
    {
      name: 'Hall of Mirrors', world: 'spooky', shots: 3, par: 1, hero: [120, 640],
      ground: [FLOOR],
      blocks: [Mt(640, 20, 1280, 40), Mt(1260, 330, 40, 620), { m: 'metal', shape: 'tri', x: 560, y: 605, w: 70, h: 70 },
        Mt(800, 315, 140, 24), Mt(1150, 265, 140, 24), Mt(900, 540, 30, 200), P(640, 300)],
      enemies: [['b', 1060, 640], ['z', 800, 300], ['z', 1150, 250]],
    },
    {
      name: 'Graveyard Shift', world: 'spooky', shots: 3, par: 1, hero: [140, 640],
      hint: 'Keep it high. The townsfolk are trick-or-treating.',
      ground: [FLOOR],
      blocks: [S(30, 420, 40, 440), S(640, 20, 1280, 40)],
      enemies: [['c', 480, 640], ['c', 780, 640], ['b', 1080, 640], ['z', 1200, 640]],
      portals: [[420, 260, 180, 1240, 520, 180, 1]],
    },
    {
      name: 'Haunted Mill', world: 'spooky', shots: 3, par: 1, hero: [130, 640],
      ground: [FLOOR, [560, 400, 512, 240]],
      blocks: [Wd(600, 305, 26, 190), Wd(672, 305, 26, 190), Wd(744, 305, 26, 190), Wd(816, 305, 26, 190), Wd(888, 305, 26, 190), Wd(960, 305, 26, 190),
        Wd(1015, 360, 80, 80, { shape: 'circle' }), T(1110, 610), S(900, 30, 700, 30)],
      enemies: [['r', 1180, 640], ['b', 1230, 640], ['z', 760, 400]],
    },
    {
      name: 'The Twilight King', world: 'spooky', shots: 5, par: 3, hero: [120, 640],
      ground: [FLOOR, [760, 480, 520, 240]],
      blocks: [Mt(960, 30, 640, 30), S(880, 160, 90, 90, { s: 0 }), P(470, 300), Gl(800, 420, 20, 120, { s: 1 }), T(1160, 450), S(560, 605, 70, 70)],
      ropes: [[880, 45, 1]],
      enemies: [['b', 1000, 480], ['r', 880, 480], ['r', 1095, 480], ['c', 420, 640], ['z', 660, 640], ['b', 1228, 480]],
    },
  ];
  LEVELS.forEach((l, i) => { l.id = i; l.num = (i % 8) + 1; l.wi = (i / 8) | 0; });
  global.RRLevels = { LEVELS, WORLDS };
})(typeof window !== 'undefined' ? window : globalThis);
