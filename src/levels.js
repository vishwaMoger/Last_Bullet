/* Level data. World is 1280x720, ground line usually y=640.
   ground: [x, y, w, h] terrain rects (top-left)
   blocks: {m: wood|stone|metal|glass|tnt, x, y (centre), w, h, a (deg), s (1 static / 0 dynamic), shape: rect|circle|tri, fx, f (friction override)}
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
    { id: 'neon', name: 'Neon Rooftops', blurb: 'Where the dead first rose.' },
    { id: 'wild', name: 'Wildwood', blurb: 'Sunlit forests, sea cliffs and mountain dusk.', theme: 'forest' },
    { id: 'town', name: 'Old Town', blurb: 'TNT, ropes and bulletproof sentries.' },
    { id: 'grave', name: 'The Graveyard', blurb: 'Portals under a blood moon.' },
    { id: 'red', name: 'Red District', blurb: 'Soul crystals and bone brutes.' },
  ];

  const LEVELS = [
    // ───────────── NEON ─────────────
    {
      name: 'First Contact', mood: 'dusk', world: 'neon', shots: 3, par: 1, hero: [130, 640],
      hint: 'Drag anywhere to aim. Let go to fire!',
      ground: [FLOOR],
      blocks: [S(1010, 605, 140, 70), Wd(1170, 605, 70, 70), Wd(1170, 535, 70, 70), Wd(1240, 605, 70, 70)],
      enemies: [['z', 1010, 570]],
    },
    {
      name: 'Bank Shot', mood: 'day', world: 'neon', shots: 3, par: 1, hero: [130, 640],
      hint: 'Stone bounces bullets. Try the ceiling!',
      ground: [FLOOR],
      blocks: [S(640, 470, 70, 340), S(860, 120, 760, 40), S(1250, 390, 60, 500)],
      enemies: [['z', 960, 640], ['z', 1110, 640]],
    },
    {
      name: 'Shish Kebab', mood: 'night', world: 'neon', shots: 2, par: 1, hero: [120, 640],
      hint: 'One bullet can drop a whole row of skeletons.',
      ground: [FLOOR, [450, 511, 140, 129], [730, 421, 140, 219], [1010, 332, 140, 308]],
      blocks: [],
      enemies: [['z', 520, 511], ['z', 800, 421], ['z', 1080, 332]],
    },
    {
      name: 'Under Pressure', mood: 'day', world: 'neon', shots: 3, par: 1, hero: [130, 640],
      hint: 'Glass holds weight. Until it does not.',
      ground: [FLOOR],
      blocks: [Mt(700, 590, 30, 100), Wd(950, 380, 320, 24), Gl(950, 516, 24, 248, { s: 1 }), Wd(870, 343, 50, 50), Wd(1030, 343, 50, 50), Wd(950, 343, 50, 50)],
      enemies: [['z', 860, 640], ['z', 1050, 640]],
    },
    {
      name: 'The Tunnel', mood: 'dusk', world: 'neon', shots: 3, par: 2, hero: [255, 330],
      hint: 'Bounce off the floor to sneak inside.',
      ground: [[0, 330, 300, 390], [300, 640, 980, 80]],
      blocks: [S(930, 520, 700, 40), S(1245, 590, 70, 100)],
      enemies: [['z', 700, 500], ['z', 980, 640], ['z', 1130, 640]],
    },
    {
      name: 'Timber!', mood: 'night', world: 'neon', shots: 3, par: 2, hero: [130, 640],
      hint: 'Knock things over to crush skeletons.',
      ground: [FLOOR],
      blocks: [S(860, 540, 40, 200), S(1200, 510, 40, 260), Wd(866, 330, 34, 220)],
      enemies: [['z', 990, 640], ['z', 1100, 640], ['z', 1200, 380]],
    },
    {
      name: 'Fuse Line', mood: 'night', world: 'neon', shots: 2, par: 1, hero: [120, 640],
      hint: 'Seven barrels. One spark.',
      ground: [FLOOR],
      blocks: [Mt(470, 520, 30, 240),
        S(760, 575, 170, 30), S(890, 495, 170, 30), S(1020, 415, 170, 30), S(1150, 335, 170, 30), S(1020, 255, 170, 30), S(890, 175, 170, 30),
        T(600, 612, 56, 56), T(720, 532, 56, 56), T(850, 452, 56, 56), T(980, 372, 56, 56), T(1110, 292, 56, 56), T(1060, 212, 56, 56), T(930, 132, 56, 56)],
      enemies: [['z', 800, 560], ['z', 930, 480], ['z', 1060, 400], ['z', 1190, 320], ['z', 980, 240], ['z', 850, 160], ['z', 680, 640]],
    },
    {
      name: 'Glass House', mood: 'day', world: 'neon', shots: 3, par: 2, hero: [120, 640],
      hint: 'Glass shatters. Bullets fly right through.',
      ground: [FLOOR, [560, 470, 260, 170]],
      blocks: [Gl(585, 410, 20, 120, { s: 1 }), Gl(795, 410, 20, 120, { s: 1 }), Gl(690, 340, 230, 20, { s: 1 }),
        Gl(390, 575, 24, 130, { s: 1 }), S(1150, 355, 200, 30)],
      enemies: [['z', 690, 470], ['z', 470, 640], ['z', 1150, 340]],
    },
    {
      name: 'Window Shopping', mood: 'night', world: 'neon', shots: 3, par: 1, hero: [130, 640],
      ground: [FLOOR],
      blocks: [Mt(760, 40, 800, 30), Mt(600, 590, 30, 100), S(850, 244, 120, 30), S(1000, 376, 120, 30), S(1150, 508, 120, 30),
        Gl(800, 184, 16, 90, { s: 1 }), Gl(950, 316, 16, 90, { s: 1 }), Gl(1100, 448, 16, 90, { s: 1 })],
      enemies: [['z', 855, 229], ['z', 1005, 361], ['z', 1155, 493]],
    },
    {
      name: 'Pinball', mood: 'dusk', world: 'neon', shots: 4, par: 1, hero: [120, 640],
      ground: [FLOOR],
      blocks: [S(640, 20, 1280, 40), S(1260, 330, 40, 620), S(700, 520, 280, 24), S(590, 470, 24, 76),
        S(1150, 300, 200, 24), S(1060, 250, 20, 76), S(430, 250, 24, 200)],
      enemies: [['z', 700, 640], ['z', 760, 508], ['z', 1160, 288]],
    },
    {
      name: 'Ping Pong', mood: 'night', world: 'neon', shots: 3, par: 1, hero: [130, 640],
      hint: 'Metal walls make a great pinball machine.',
      ground: [FLOOR],
      blocks: [Mt(760, 445, 30, 390), Mt(1180, 350, 30, 580), Mt(970, 45, 450, 30), S(1110, 345, 110, 30), S(830, 485, 110, 30)],
      enemies: [['z', 1110, 330], ['z', 830, 470], ['z', 1000, 640]],
    },
    {
      name: 'Rooftop Fort', mood: 'night', world: 'neon', shots: 5, par: 3, hero: [120, 640],
      hint: 'Three floors, three barrels. Make each one count.',
      // a three-storey steel scaffold on the roof, open at the front: every floor has its own skeletons and a barrel
      ground: [FLOOR, [760, 560, 520, 160]],
      blocks: [Mt(1215, 410, 26, 300), Mt(1010, 432, 420, 20), Mt(1010, 292, 420, 20), Mt(900, 60, 760, 36),
        T(1000, 532, 56, 56), T(1165, 394, 50, 50), T(935, 254, 50, 50)],
      enemies: [['z', 900, 560], ['z', 1110, 560], ['z', 1060, 422], ['z', 1105, 422], ['z', 1030, 282]],
    },

    // ───────────── WILDWOOD (forest · coast · sunset) ─────────────
    {
      name: 'Morning Hike', mood: 'day', world: 'wild', theme: 'forest', shots: 3, par: 1, hero: [130, 640],
      hint: 'Hills block the view. The rocks above do not.',
      ground: [FLOOR, [470, 520, 260, 120]],
      blocks: [S(820, 150, 860, 30)],
      enemies: [['z', 880, 640], ['z', 1040, 640]],
    },
    {
      name: 'Log Jam', mood: 'day', world: 'wild', theme: 'forest', shots: 3, par: 1, hero: [130, 640],
      hint: 'Three ropes. Can one bullet cut them all?',
      ground: [FLOOR],
      blocks: [S(700, 248, 160, 24), S(900, 148, 160, 24), S(1100, 48, 160, 24),
        Wd(700, 440, 150, 28), Wd(900, 360, 150, 28), Wd(1100, 270, 150, 28),
        Mt(600, 590, 24, 100), Mt(800, 590, 24, 100), Mt(1000, 590, 24, 100)],
      ropes: [[700, 260, 3], [900, 160, 4], [1100, 60, 5]],
      enemies: [['z', 670, 640], ['z', 730, 640], ['z', 870, 640], ['z', 930, 640], ['z', 1070, 640], ['z', 1130, 640]],
    },
    {
      name: 'Woodpile', mood: 'dusk', world: 'wild', theme: 'forest', shots: 4, par: 1, hero: [130, 640],
      hint: 'Topple the stack off the cliff.',
      ground: [FLOOR, [640, 440, 240, 200], [560, 40, 720, 44]],
      blocks: [Wd(845, 405, 50, 70), Wd(845, 335, 50, 70), Wd(845, 265, 50, 70), Mt(1200, 520, 30, 240)],
      enemies: [['z', 700, 440], ['z', 960, 640], ['z', 1060, 640]],
    },
    {
      name: 'Boulder Run', mood: 'day', world: 'wild', theme: 'forest', shots: 3, par: 2, hero: [150, 420],
      hint: 'Break the glass. Rocks roll downhill.',
      ground: [FLOOR, [0, 420, 260, 300]],
      blocks: [S(640, 530, 400, 220, { shape: 'tri' }), S(512, 424, 64, 64, { shape: 'circle', s: 0 }), Gl(570, 420, 14, 100, { s: 1 })],
      enemies: [['z', 945, 640], ['z', 995, 640], ['z', 1045, 640]],
    },
    {
      name: 'Tide Pools', mood: 'day', world: 'wild', theme: 'coast', shots: 3, par: 2, hero: [200, 400],
      hint: 'Skip the bullet off the sand.',
      ground: [FLOOR, [0, 400, 300, 320]],
      blocks: [S(980, 430, 520, 36)],
      enemies: [['z', 820, 640], ['z', 1000, 640], ['z', 1160, 640], ['z', 1100, 412]],
    },
    {
      name: 'Lighthouse', mood: 'dusk', world: 'wild', theme: 'coast', shots: 3, par: 2, hero: [130, 640],
      hint: 'Keep the keeper safe.',
      ground: [FLOOR],
      blocks: [S(1000, 500, 60, 280), S(850, 90, 900, 30), S(1265, 380, 30, 520)],
      enemies: [['c', 1000, 360], ['z', 880, 640], ['z', 1120, 640]],
    },
    {
      name: 'Driftwood', mood: 'day', world: 'wild', theme: 'coast', shots: 3, par: 2, hero: [120, 420],
      hint: 'Sentries shrug off bullets. Not barrels.',
      // a sea stack on the right with a driftwood shelf bracketed to it; sentries guard the cave mouth below
      ground: [FLOOR, [0, 420, 250, 220], [1150, 250, 130, 390]],
      blocks: [S(930, 380, 440, 30), T(985, 610, 60, 60), Wd(1090, 345, 36, 40)],
      enemies: [['r', 890, 640], ['r', 1080, 640], ['z', 800, 365], ['z', 960, 365], ['z', 1215, 250]],
    },
    {
      name: 'Cliff Hanger', mood: 'dusk', world: 'wild', theme: 'coast', shots: 4, par: 1, hero: [120, 330],
      hint: 'Two ropes. Can one bullet cut both?',
      // shoot from the headland across a gorge: two boulders hang over the sentries on the beach below
      ground: [[0, 330, 260, 390], [260, 640, 1020, 80], [1110, 420, 170, 300]],
      blocks: [S(640, 400, 80, 80, { shape: 'circle', s: 0 }), S(900, 400, 80, 80, { shape: 'circle', s: 0 }), Mt(770, 580, 26, 120)],
      ropes: [[640, 60, 0], [900, 60, 1]],
      enemies: [['r', 640, 640], ['r', 900, 640], ['z', 1185, 420]],
    },
    {
      name: 'Golden Hour', mood: 'dusk', world: 'wild', theme: 'sunset', shots: 3, par: 1, hero: [130, 640],
      hint: 'Line them up. One shot.',
      // a mountain flank climbs to the right; three hikers-turned-skeletons stand on its ledges, an overhang above
      ground: [FLOOR, [1180, 95, 100, 545], [840, 95, 340, 50]],
      blocks: [S(910, 450, 540, 380, { shape: 'tri', fx: true }),
        S(600, 447, 140, 30), S(820, 367, 140, 30)],
      enemies: [['z', 600, 432], ['z', 820, 352], ['z', 1040, 372], ['z', 1130, 310]],
    },
    {
      name: 'Rockslide', mood: 'dusk', world: 'wild', theme: 'sunset', shots: 3, par: 2, hero: [130, 640],
      hint: 'The barrel takes the camp. The lookout on the ridge needs a clean shot.',
      // a scree slope above the camp: boulders wait behind a plank; the barrel sits among the skeletons below
      ground: [FLOOR, [980, 230, 300, 410]],
      blocks: [S(830, 435, 300, 410, { shape: 'tri', fx: true }), S(1040, 200, 60, 60, { shape: 'circle', s: 0, f: 0.05 }), S(1110, 200, 60, 60, { shape: 'circle', s: 0, f: 0.05 }),
        Wd(990, 200, 16, 60), T(560, 612, 56, 56), S(1215, 150, 56, 160)],
      enemies: [['z', 470, 640], ['z', 620, 640], ['z', 1215, 70]],
    },
    {
      name: 'Avalanche', mood: 'dusk', world: 'wild', theme: 'sunset', shots: 4, par: 1, hero: [110, 110],
      hint: 'Break the gate. The mountain does the rest.',
      ground: [[0, 640, 1090, 80], [1090, 712, 190, 8], [0, 110, 200, 530], [280, 260, 320, 380]],
      blocks: [S(800, 450, 400, 380, { shape: 'tri', f: 0.05 }), Gl(612, 190, 16, 140, { s: 1 }), S(440, 200, 320, 120, { shape: 'tri', f: 0.05 }),
        S(320, 110, 70, 70, { shape: 'circle', s: 0, f: 0.05 }), S(395, 138, 70, 70, { shape: 'circle', s: 0, f: 0.05 }), S(470, 166, 70, 70, { shape: 'circle', s: 0, f: 0.05 }), S(545, 194, 70, 70, { shape: 'circle', s: 0, f: 0.05 }),
        Mt(1265, 520, 30, 380), Mt(1120, 300, 300, 26), Mt(1000, 40, 560, 26)],
      enemies: [['z', 1030, 640], ['z', 1180, 712], ['z', 1080, 287], ['z', 1170, 287]],
    },
    {
      name: 'Summit', mood: 'dusk', world: 'wild', theme: 'sunset', shots: 3, par: 1, hero: [120, 200],
      hint: 'One shot. Boulders, barrels, a log. Keep the hiker safe.',
      ground: [FLOOR, [0, 200, 200, 520], [520, 220, 120, 420]],
      blocks: [S(700, 200, 300, 70, { shape: 'tri', f: 0.05 }), Gl(858, 125, 16, 170, { s: 1 }),
        S(590, 160, 54, 54, { shape: 'circle', s: 0, f: 0.05 }), S(650, 175, 54, 54, { shape: 'circle', s: 0, f: 0.05 }), S(710, 190, 54, 54, { shape: 'circle', s: 0, f: 0.05 }), S(770, 205, 54, 54, { shape: 'circle', s: 0, f: 0.05 }),
        T(900, 612, 56, 56), T(1010, 470, 50, 50), S(1060, 510, 180, 30), Wd(1215, 250, 130, 28), S(1245, 384, 70, 24)],
      ropes: [[1215, 0, 9]],
      enemies: [['z', 980, 640], ['z', 1060, 640], ['z', 1070, 495], ['z', 1120, 495], ['z', 1180, 640], ['z', 1245, 640], ['c', 1245, 372]],
    },

    // ───────────── WORLD 2 · DUSTBOWL DUNES ─────────────,
    // ───────────── TOWN ─────────────
    {
      name: 'Kaboom!', mood: 'day', world: 'town', shots: 3, par: 1, hero: [130, 640],
      hint: 'Hit TNT to blow up everything nearby.',
      ground: [FLOOR],
      blocks: [S(800, 520, 40, 240), S(1200, 520, 40, 240), S(1000, 150, 520, 30), T(1000, 610, 60, 60)],
      enemies: [['z', 890, 640], ['z', 1110, 640], ['z', 1000, 580]],
    },
    {
      name: 'Hang Time', mood: 'dusk', world: 'town', shots: 2, par: 1, hero: [130, 640],
      hint: 'Shoot the rope!',
      ground: [FLOOR],
      blocks: [Mt(900, 520, 40, 240), Mt(1060, 520, 40, 240), S(980, 330, 110, 110, { s: 0 })],
      ropes: [[980, 60, 2]],
      enemies: [['z', 980, 640]],
    },
    {
      name: 'Tin Can', mood: 'day', world: 'town', shots: 4, par: 2, hero: [130, 640],
      hint: 'Sentries are bulletproof. Blow them up or drop something on them!',
      ground: [FLOOR],
      blocks: [S(900, 100, 700, 30), T(1000, 470, 60, 60)],
      ropes: [[1000, 115, 1]],
      enemies: [['r', 1000, 640], ['z', 700, 640]],
    },
    {
      name: 'Bell Tower', mood: 'night', world: 'town', shots: 3, par: 2, hero: [130, 640],
      hint: 'Thread the needle through the tower window.',
      ground: [FLOOR],
      blocks: [S(900, 130, 30, 140), S(900, 450, 30, 380), S(1100, 350, 30, 580), S(1000, 45, 230, 30), S(1000, 330, 90, 90, { s: 0, shape: 'circle' })],
      ropes: [[1000, 60, 4]],
      enemies: [['r', 1000, 640], ['z', 700, 640]],
    },
    {
      name: 'Chain Reaction', mood: 'dusk', world: 'town', shots: 2, par: 1, hero: [120, 640],
      ground: [FLOOR],
      blocks: [S(850, 500, 700, 30), T(570, 460, 50, 50), T(710, 460, 50, 50), T(850, 460, 50, 50), T(990, 460, 50, 50), T(1130, 460, 50, 50)],
      enemies: [['z', 600, 640], ['r', 740, 640], ['z', 880, 640], ['r', 1020, 640], ['z', 1160, 640]],
    },
    {
      name: 'Dominoes', mood: 'day', world: 'town', shots: 4, par: 1, hero: [130, 640],
      hint: 'Topple the first plank. The stone ball does the rest.',
      ground: [FLOOR, [560, 400, 512, 240]],
      blocks: [Wd(600, 305, 26, 190), Wd(672, 305, 26, 190), Wd(744, 305, 26, 190), Wd(816, 305, 26, 190), Wd(888, 305, 26, 190), Wd(960, 305, 26, 190),
        S(1030, 350, 100, 100, { shape: 'circle', s: 0 }), Mt(1266, 560, 28, 160)],
      enemies: [['r', 1110, 640], ['r', 1165, 640]],
    },
    {
      name: 'Barrel Roll', mood: 'dusk', world: 'town', shots: 4, par: 1, hero: [100, 520],
      hint: 'Barrels roll. Give it a nudge.',
      ground: [FLOOR, [0, 520, 200, 200], [300, 380, 140, 260]],
      blocks: [{ m: 'stone', shape: 'tri', x: 620, y: 510, w: 360, h: 260 }, Wd(335, 350, 60, 60, { shape: 'circle', f: 0.02 }), T(830, 610), Mt(760, 30, 900, 24)],
      enemies: [['r', 905, 640], ['r', 980, 640]],
    },
    {
      name: 'Hostages', mood: 'night', world: 'town', shots: 3, par: 1, hero: [130, 640],
      hint: "Don't hit the townsfolk!",
      ground: [FLOOR],
      blocks: [S(800, 150, 900, 30)],
      enemies: [['c', 500, 640], ['z', 760, 640], ['c', 1000, 640], ['z', 1200, 640]],
    },
    {
      name: 'Wrecking Ball', mood: 'dusk', world: 'town', shots: 3, par: 1, hero: [120, 640],
      hint: 'Cut the tether. Let it swing.',
      ground: [FLOOR],
      blocks: [S(430, 330, 96, 96, { shape: 'circle', s: 0 }), S(860, 560, 300, 30), Mt(600, 120, 30, 120)],
      ropes: [[760, 30, 0], [300, 330, 0]],
      enemies: [['z', 790, 545], ['z', 860, 545], ['z', 930, 545]],
    },
    {
      name: 'Powder Keg', mood: 'dusk', world: 'town', shots: 3, par: 2, hero: [130, 640],
      hint: 'Pick your barrel carefully.',
      ground: [FLOOR],
      blocks: [S(900, 80, 700, 30), T(520, 610), T(1070, 610), Mt(880, 485, 140, 20), T(880, 445)],
      enemies: [['r', 600, 640], ['c', 880, 640], ['r', 1150, 640]],
    },
    {
      name: 'Heavy Load', mood: 'night', world: 'town', shots: 4, par: 1, hero: [120, 640],
      ground: [FLOOR],
      blocks: [S(640, 20, 1280, 40), S(600, 300, 100, 80, { s: 0 }), T(1000, 470, 60, 60), S(800, 530, 60, 220)],
      ropes: [[600, 40, 1], [1000, 40, 2]],
      enemies: [['r', 600, 640], ['r', 1000, 640], ['z', 800, 420]],
    },
    {
      name: 'Siege of Old Town', mood: 'night', world: 'town', shots: 3, par: 1, hero: [120, 640],
      ground: [FLOOR, [700, 520, 580, 200]],
      blocks: [S(990, 120, 600, 30), S(700, 600, 2, 2), Wd(1240, 460, 24, 120), Wd(1000, 388, 520, 24, { s: 1 }),
        T(900, 490, 60, 60), T(1100, 490, 60, 60), S(1000, 300, 90, 70, { s: 0 })],
      ropes: [[1000, 135, 6]],
      enemies: [['r', 830, 520], ['z', 1000, 520], ['r', 1170, 520], ['c', 400, 640], ['z', 950, 376], ['z', 1050, 376]],
    },

    // ───────────── WORLD 3 · FROSTY KEEP ─────────────,
    // ───────────── GRAVE ─────────────
    {
      name: 'Wormhole', mood: 'dusk', world: 'grave', shots: 2, par: 1, hero: [130, 640],
      hint: 'Portals teleport bullets. In one, out the other!',
      ground: [FLOOR],
      blocks: [Mt(900, 520, 30, 240), Mt(1140, 520, 30, 240), Mt(1020, 415, 270, 30)],
      enemies: [['z', 990, 640]],
      portals: [[620, 520, 180, 1100, 580, 180, 0]],
    },
    {
      name: 'Portal Pinball', mood: 'night', world: 'grave', shots: 3, par: 1, hero: [130, 640],
      hint: 'The vault is sealed. Its portal is not. The prism does the rest.',
      ground: [FLOOR],
      blocks: [Mt(640, 20, 1280, 40), Mt(900, 470, 30, 340), Mt(1085, 315, 370, 30), Mt(1265, 470, 30, 340), P(1010, 520), S(1170, 470, 150, 24)],
      enemies: [['z', 1080, 640], ['z', 1150, 640], ['z', 1220, 640], ['z', 1120, 458], ['z', 1175, 458], ['z', 1228, 458]],
      portals: [[520, 58, 90, 945, 560, 0, 0]],
    },
    {
      name: 'Look Behind You', mood: 'night', world: 'grave', shots: 2, par: 1, hero: [520, 640],
      hint: 'They are behind you. The portal is not.',
      ground: [FLOOR],
      blocks: [Mt(640, 20, 1280, 40), Mt(420, 470, 30, 340), S(250, 250, 260, 24)],
      enemies: [['z', 190, 238], ['z', 310, 238]],
      portals: [[900, 450, 180, 40, 196, 0, 0]],
    },
    {
      name: 'Metal Mayhem', mood: 'day', world: 'grave', shots: 4, par: 1, hero: [120, 640],
      ground: [FLOOR],
      blocks: [Mt(640, 20, 1280, 40), Mt(1260, 330, 40, 620), Mt(880, 540, 30, 200), Mt(1150, 315, 160, 30), Mt(1060, 265, 20, 70),
        Mt(400, 265, 160, 30), { m: 'metal', shape: 'tri', x: 640, y: 605, w: 70, h: 70 }],
      enemies: [['z', 980, 640], ['z', 1150, 300], ['z', 400, 250]],
    },
    {
      name: 'Periscope', mood: 'dusk', world: 'grave', shots: 2, par: 1, hero: [130, 640],
      hint: 'Up, over, and in.',
      ground: [FLOOR],
      blocks: [{ m: 'metal', shape: 'tri', fx: 1, x: 600, y: 590, w: 100, h: 100 }, { m: 'metal', shape: 'tri', fx: 1, a: 180, x: 600, y: 130, w: 100, h: 100 },
        Mt(760, 430, 30, 420), S(1000, 255, 300, 30)],
      enemies: [['z', 900, 240], ['z', 1000, 240], ['z', 1100, 240]],
    },
    {
      name: 'Crypt of Glass', mood: 'night', world: 'grave', shots: 3, par: 2, hero: [120, 640],
      ground: [FLOOR, [600, 500, 140, 140]],
      blocks: [Gl(670, 400, 120, 20, { s: 1 }), Gl(610, 450, 20, 80, { s: 1 }), Gl(730, 450, 20, 80, { s: 1 }),
        Mt(940, 120, 660, 30), Gl(930, 570, 24, 140, { s: 1 }), Mt(1060, 595, 24, 90), T(1060, 520, 60, 60), Gl(1200, 570, 24, 140, { s: 1 })],
      enemies: [['z', 670, 500], ['r', 990, 640], ['r', 1130, 640]],
    },
    {
      name: 'Portal Bomb', mood: 'dusk', world: 'grave', shots: 3, par: 2, hero: [130, 440],
      hint: 'Sentries shrug off bullets. TNT does not.',
      ground: [FLOOR, [0, 440, 260, 280], [820, 300, 460, 40]],
      blocks: [Mt(840, 490, 40, 300), T(1050, 610, 60, 60)],
      enemies: [['r', 960, 640], ['r', 1150, 640], ['z', 1100, 300]],
      portals: [[600, 392, 180, 1050, 395, 90, 1]],
    },
    {
      name: 'Twin Gates', mood: 'night', world: 'grave', shots: 2, par: 1, hero: [130, 640],
      ground: [FLOOR],
      blocks: [Mt(860, 370, 30, 540), Mt(940, 370, 30, 540), Mt(900, 85, 110, 30), Mt(1100, 420, 330, 30)],
      enemies: [['z', 1050, 640], ['z', 1160, 640]],
      portals: [[500, 450, 180, 900, 170, 90, 0], [900, 610, -90, 1240, 560, 180, 1]],
    },
    {
      name: 'Crowd Control', mood: 'day', world: 'grave', shots: 3, par: 2, hero: [110, 420],
      ground: [FLOOR, [0, 420, 230, 220]],
      blocks: [S(640, 20, 1280, 40), S(900, 540, 30, 200), S(1000, 560, 50, 160)],
      enemies: [['c', 450, 640], ['z', 620, 640], ['c', 760, 640], ['z', 1000, 480], ['c', 1100, 640], ['z', 1200, 640]],
      portals: [[300, 200, 0, 1150, 300, 180, 0]],
    },
    {
      name: 'Grave Robbers', mood: 'dusk', world: 'grave', shots: 3, par: 2, hero: [130, 520],
      ground: [[0, 520, 560, 200], [880, 520, 400, 200], [560, 640, 320, 80]],
      blocks: [Mt(720, 505, 340, 30), S(1000, 490, 30, 60)],
      enemies: [['z', 650, 640], ['z', 790, 640], ['z', 1100, 520]],
      portals: [[1150, 360, 180, 575, 590, 0, 0]],
    },
    {
      name: 'Drop Zone', mood: 'night', world: 'grave', shots: 3, par: 1, hero: [130, 640],
      ground: [FLOOR],
      blocks: [Mt(640, 20, 1280, 40), Mt(860, 430, 40, 420), S(1060, 260, 120, 100, { s: 0 })],
      ropes: [[1060, 40, 2]],
      enemies: [['r', 1060, 640], ['z', 1180, 640]],
      portals: [[560, 400, 180, 1240, 150, 180, 1]],
    },
    {
      name: 'The Mausoleum', mood: 'night', world: 'grave', shots: 5, par: 3, hero: [120, 640],
      ground: [FLOOR, [760, 480, 520, 240]],
      blocks: [Mt(1020, 40, 520, 30), S(760, 600, 2, 2), Wd(1240, 420, 24, 120), Wd(1020, 348, 480, 24, { s: 1 }),
        Gl(900, 300, 20, 72, { s: 1 }), Gl(1140, 300, 20, 72, { s: 1 }), T(905, 450, 60, 60), S(1020, 200, 100, 80, { s: 0 })],
      ropes: [[1020, 55, 7]],
      enemies: [['r', 975, 480], ['r', 1050, 480], ['z', 960, 336], ['z', 1080, 336], ['c', 420, 640], ['z', 1180, 480]],
      portals: [[560, 300, 180, 1240, 260, 180, 0]],
    },

    // ───────────── WORLD 4 · TWILIGHT HOLLOW ─────────────,
    // ───────────── RED ─────────────
    {
      name: 'Split Decision', mood: 'dusk', world: 'red', shots: 3, par: 1, hero: [130, 640],
      hint: 'Shoot the soul crystal to split your bullet in three!',
      ground: [FLOOR],
      blocks: [P(560, 420), S(800, 270, 120, 30), S(1000, 336, 140, 30), S(1100, 526, 140, 30)],
      enemies: [['z', 800, 255], ['z', 1000, 321], ['z', 1100, 511]],
    },
    {
      name: 'Big Bones', mood: 'night', world: 'red', shots: 3, par: 1, hero: [140, 640],
      hint: 'Bone brutes take three hits. Make the bullet come back for more!',
      ground: [FLOOR],
      blocks: [S(30, 450, 40, 380), S(1250, 450, 40, 380)],
      enemies: [['b', 1000, 640], ['z', 1170, 640]],
    },
    {
      name: 'Crystal Alley', mood: 'day', world: 'red', shots: 4, par: 2, hero: [130, 640],
      ground: [FLOOR],
      blocks: [S(640, 20, 1280, 40), P(450, 300), P(760, 470), S(700, 200, 140, 24), S(950, 330, 140, 24), S(1180, 180, 140, 24), S(1060, 520, 30, 240)],
      enemies: [['z', 700, 188], ['z', 950, 318], ['z', 1180, 168], ['z', 900, 640], ['z', 1170, 640]],
    },
    {
      name: 'Prism Storm', mood: 'night', world: 'red', shots: 3, par: 1, hero: [120, 640],
      hint: 'One bullet becomes three. Three become nine.',
      ground: [FLOOR],
      blocks: [P(520, 450), P(760, 300), S(1060, 375, 130, 30), S(1090, 620, 140, 40), S(1200, 245, 130, 30), S(1010, 175, 120, 30)],
      enemies: [['z', 1060, 360], ['z', 1090, 600], ['z', 1200, 230], ['z', 1010, 160]],
    },
    {
      name: 'Neon Gallows', mood: 'dusk', world: 'red', shots: 4, par: 1, hero: [130, 640],
      ground: [FLOOR],
      blocks: [S(900, 20, 800, 40), P(420, 250), T(700, 470), T(900, 470), T(1100, 470)],
      ropes: [[700, 40, 2], [900, 40, 3], [1100, 40, 4]],
      enemies: [['r', 700, 640], ['b', 900, 640], ['r', 1100, 640]],
    },
    {
      name: 'Brute Force', mood: 'dusk', world: 'red', shots: 2, par: 1, hero: [140, 640],
      hint: 'The wall behind you is your best friend.',
      ground: [FLOOR],
      blocks: [S(30, 450, 40, 380), Mt(860, 300, 30, 120)],
      enemies: [['b', 620, 640], ['b', 1100, 640]],
    },
    {
      name: 'Hall of Mirrors', mood: 'night', world: 'red', shots: 3, par: 1, hero: [120, 640],
      ground: [FLOOR],
      blocks: [Mt(640, 20, 1280, 40), Mt(1260, 330, 40, 620), { m: 'metal', shape: 'tri', x: 560, y: 605, w: 70, h: 70 },
        Mt(800, 315, 140, 24), Mt(1150, 265, 140, 24), Mt(900, 540, 30, 200), P(640, 300)],
      enemies: [['b', 1060, 640], ['z', 800, 300], ['z', 1150, 250]],
    },
    {
      name: 'Glass Tower', mood: 'night', world: 'red', shots: 3, par: 1, hero: [120, 640],
      hint: 'Bring the whole tower down.',
      ground: [FLOOR],
      blocks: [Mt(810, 580, 24, 120), Mt(1110, 580, 24, 120), Wd(960, 508, 330, 24),
        Gl(820, 448, 16, 96, { s: 1 }), Gl(1100, 448, 16, 96, { s: 1 }), Wd(960, 388, 310, 24),
        Gl(830, 328, 16, 96, { s: 1 }), Gl(1090, 328, 16, 96, { s: 1 }), Wd(960, 268, 290, 24), S(960, 226, 130, 60, { s: 0 }),
        T(960, 612, 56, 56), T(960, 468, 50, 56), T(960, 348, 46, 52), Mt(780, 160, 30, 240), Gl(780, 360, 16, 160, { s: 1 })],
      enemies: [['z', 880, 640], ['z', 1040, 640], ['z', 870, 496], ['z', 1050, 496], ['z', 900, 376], ['z', 1020, 376], ['z', 960, 256]],
    },
    {
      name: 'Night Shift', mood: 'night', world: 'red', shots: 3, par: 1, hero: [140, 640],
      hint: 'Keep it high. There are people down there.',
      ground: [FLOOR],
      blocks: [S(30, 420, 40, 440), S(640, 20, 1280, 40)],
      enemies: [['c', 480, 640], ['c', 780, 640], ['b', 1080, 640], ['z', 1200, 640]],
      portals: [[420, 260, 180, 1240, 520, 180, 1]],
    },
    {
      name: 'Barrel Run', mood: 'dusk', world: 'red', shots: 4, par: 1, hero: [130, 640],
      ground: [FLOOR, [560, 400, 512, 240]],
      blocks: [Wd(600, 305, 26, 190), Wd(672, 305, 26, 190), Wd(744, 305, 26, 190), Wd(816, 305, 26, 190), Wd(888, 305, 26, 190), Wd(960, 305, 26, 190),
        Wd(1015, 360, 80, 80, { shape: 'circle' }), T(1092, 610), S(900, 30, 700, 30)],
      enemies: [['r', 1180, 640], ['b', 1230, 640], ['z', 760, 400]],
    },
    {
      name: 'Last Call', mood: 'dusk', world: 'red', shots: 3, par: 1, hero: [130, 640],
      ground: [FLOOR],
      blocks: [Mt(800, 25, 420, 30), S(800, 250, 100, 90, { s: 0 }), T(1130, 610)],
      ropes: [[800, 40, 1]],
      enemies: [['c', 450, 640], ['b', 800, 640], ['r', 1060, 640], ['r', 1200, 640]],
    },
    {
      name: 'The Bone King', mood: 'night', world: 'red', shots: 6, par: 2, hero: [120, 640],
      ground: [FLOOR, [760, 480, 520, 240]],
      blocks: [Mt(960, 30, 640, 30), S(880, 160, 90, 90, { s: 0 }), P(470, 300), Gl(800, 420, 20, 120, { s: 1 }), T(1160, 450), S(560, 605, 70, 70)],
      ropes: [[880, 45, 1]],
      enemies: [['b', 1000, 480], ['r', 880, 480], ['r', 1095, 480], ['c', 420, 640], ['z', 560, 570], ['b', 1228, 480]],
    },
  ];
  // group by world in WORLDS order; number levels within each world
  const order = WORLDS.map((w) => w.id);
  LEVELS.sort((a, b) => order.indexOf(a.world) - order.indexOf(b.world));
  const count = {};
  LEVELS.forEach((l, i) => { l.id = i; l.wi = order.indexOf(l.world); count[l.wi] = (count[l.wi] || 0) + 1; l.num = count[l.wi]; l.key = l.world + ':' + l.name; l.mood = l.mood || 'night'; });
  global.RRLevels = { LEVELS, WORLDS };
})(typeof window !== 'undefined' ? window : globalThis);
