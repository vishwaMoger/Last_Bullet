"""Build assets/ for HEXSHOT from the CC0 pixel-art packs by Ansimuz (and CC0/credited music).

Usage: python3 tools/build_px.py <packs_dir> <music_dir> <kenney_dir>
  packs_dir: unzipped Warped City, Cyberpunk City 2, Gothicvania Cemetery, Gothicvania Town, explosions pack
  music_dir: downloaded music
  kenney_dir: Kenney sound packs (sound effects only)
"""
import os, sys, glob, shutil, subprocess
from PIL import Image

PK, MUS, KEN = sys.argv[1], sys.argv[2], sys.argv[3]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
W = f'{PK}/x_warped_city_files/warped city files/'
C2 = f'{PK}/x_cyberpunk_city_2_files/cyberpunk city 2 files/'
CE = f'{PK}/x_gothicvania-cemetery-files_1/gothicvania-cemetery-files/PNG/'
TO = f'{PK}/x_gothicvania-town-files/GothicVania-town-files/PNG/'

shutil.rmtree(OUT, ignore_errors=True)


def out(rel):
    p = os.path.join(OUT, rel); os.makedirs(os.path.dirname(p), exist_ok=True); return p


def copy(src, rel):
    Image.open(src).convert('RGBA').save(out(rel), optimize=True)


def strip(files, rel):
    ims = [Image.open(f).convert('RGBA') for f in files]
    w, h = ims[0].size
    s = Image.new('RGBA', (w * len(ims), h))
    for i, im in enumerate(ims): s.paste(im, (i * w, 0))
    s.save(out(rel), optimize=True)
    return len(ims), w, h


def frames(d, prefix, n):
    return [f'{d}/{prefix}{i}.png' for i in range(1, n + 1)]


META = {}

# ---------- heroes: body without the gun arm + separate arm sprite ----------
def hero(src, key, arm_box, cut, pivot):
    im = Image.open(src).convert('RGBA')
    arm = im.crop(arm_box)
    body = im.copy(); px = body.load()
    x0, y1 = cut
    for y in range(im.height):
        for x in range(im.width):
            if x >= x0 and y <= y1: px[x, y] = (0, 0, 0, 0)
    body.save(out(f'px/{key}_body.png'))
    arm.save(out(f'px/{key}_arm.png'))
    META[key] = {'w': im.width, 'h': im.height, 'shoulder': pivot, 'armPivot': (pivot[0] - arm_box[0], pivot[1] - arm_box[1]), 'armLen': arm_box[2] - pivot[0]}

hero(f'{W}SPRITES/player/shoot/shoot.png', 'vex', (36, 22, 57, 31), (39, 30), (37, 26))
strip(frames(f'{W}SPRITES/player/idle', 'idle-', 4), 'px/vex_idle.png')
copy(f'{W}SPRITES/player/hurt/hurt.png', 'px/vex_hurt.png')
strip(frames(f'{W}SPRITES/player/jump', 'jump-', 4), 'px/vex_jump.png')
hero(f'{C2}Sprites/Player/Shoot/Shoot1.png', 'kade', (37, 32, 68, 42), (44, 42), (39, 38))
strip(frames(f'{C2}Sprites/Player/Idle', 'Idle', 4), 'px/kade_idle.png')
copy(f'{C2}Sprites/Player/Hurt/Hurt2.png', 'px/kade_hurt.png')
strip(frames(f'{C2}Sprites/Player/Jump', 'Jump', 7), 'px/kade_jump.png')

# ---------- enemies ----------
strip(frames(f'{CE}Sprites/skeleton', 'skeleton-', 8), 'px/skel.png')
strip(frames(f'{CE}Sprites/skeleton-clothed', 'skeleton-clothed-', 8), 'px/skelc.png')
strip(frames(f'{CE}Sprites/skeleton-rise', 'skeleton-rise-', 6), 'px/rise.png')
strip(frames(f'{CE}Sprites/skeleton-rise-clothed', 'skeleton-rise-clothed-', 6), 'px/risec.png')
strip(frames(f'{CE}Sprites/enemy-death', 'enemy-death-', 5), 'px/death.png')
strip(frames(f'{CE}Sprites/ghost', 'ghost-', 4), 'px/ghost.png')
strip(frames(f'{C2}Sprites/egg turret/Idle', 'idle', 2), 'px/egg_idle.png')
strip(frames(f'{C2}Sprites/egg turret/Shoot', 'shoot', 4), 'px/egg_shoot.png')
strip(frames(f'{CE}Sprites/hell-gato', 'hell-gato-', 4), 'px/gato.png')
for v, n in [('woman', 7), ('oldman', 8), ('bearded', 5), ('hat-man', 4)]:
    fs = sorted(glob.glob(f'{TO}sprites/{v}-idle/*.png'), key=lambda p: int(''.join(c for c in os.path.basename(p) if c.isdigit()) or 0))
    k, w, h = strip(fs, f'px/civ_{v}.png'); META['civ_' + v] = {'n': k, 'w': w, 'h': h}

# ---------- fx ----------
strip(frames(f'{C2}Sprites/explosion-a', 'explosion-a', 8), 'px/fx_boom.png')
strip(frames(f'{W}SPRITES/misc/enemy-explosion', 'enemy-explosion-', 6), 'px/fx_boom2.png')
strip(frames(f'{W}SPRITES/misc/shot', 'shot-', 3), 'px/fx_shot.png')
strip(frames(f'{W}SPRITES/misc/shot-hit', 'shot-hit-', 3), 'px/fx_hit.png')
strip(frames(f'{C2}Sprites/player-shoot', 'player-shoot', 4), 'px/fx_muzzle.png')

# ---------- environments ----------
for f in ['skyline-a', 'skyline-b', 'buildings-bg', 'near-buildings-bg']:
    copy(f'{W}ENVIRONMENT/background/{f}.png', f'env/neon_{f}.png')
copy(f'{W}ENVIRONMENT/tileset.png', 'env/warped_tiles.png')
for d in ['banner-neon', 'banner-sushi', 'banner-coke', 'banner-scroll', 'banner-big', 'banner-side', 'monitorface']:
    fs = sorted(glob.glob(f'{W}ENVIRONMENT/props/{d}/*.png'))
    strip(fs, f'env/prop_{d}.png')
for f in ['hotel-sign', 'antenna', 'banner-arrow', 'banner-open', 'banner-small', 'banners']:
    p = f'{W}ENVIRONMENT/props/{f}.png'
    if os.path.exists(p): copy(p, f'env/prop_{f}.png')
for v in ['v-red', 'v-yellow', 'v-police', 'v-truck']:
    copy(f'{W}SPRITES/vehicles/{v}.png', f'env/car_{v}.png')
for f in ['back', 'middle', 'front']:
    copy(f'{C2}Environment/background/{f}.png', f'env/red_{f}.png')
copy(f'{C2}Environment/tileset.png', 'env/cyber_tiles.png')
for b in 'abcde':
    strip(sorted(glob.glob(f'{C2}Environment/props/banner-{b}/*.png')), f'env/rprop_banner-{b}.png')
strip(sorted(glob.glob(f'{C2}Environment/props/lights/*.png')), 'env/rprop_lights.png')
for f in ['background', 'mountains', 'graveyard', 'tileset']:
    copy(f'{CE}Environment/{f}.png', f'env/cem_{f}.png')
for f in ['statue', 'stone-1', 'stone-2', 'stone-3', 'stone-4', 'tree-1', 'tree-2', 'tree-3', 'bush-large', 'bush-small']:
    copy(f'{CE}Environment/sliced-objects/{f}.png', f'env/cprop_{f}.png')
for f in ['background', 'middleground', 'tileset']:
    copy(f'{TO}environment/layers/{f}.png', f'env/town_{f}.png')
for f in ['house-a', 'house-b', 'house-c', 'street-lamp', 'well', 'wagon', 'sign', 'crate', 'barrel', 'crate-stack']:
    copy(f'{TO}environment/props-sliced/{f}.png', f'env/tprop_{f}.png')
for f in ['wall', 'wall-b', 'ground', 'ground-wall', 'ground-wall-b', 'roof', 'window', 'window-bars', 'top-wood', 'wood-legs']:
    copy(f'{TO}environment/layers/sliced-tileset/{f}.png', f'env/ttile_{f}.png')

# ---------- music ----------
def enc(src, rel, kbps=96):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-ac', '2', '-b:a', f'{kbps}k', out(rel)], check=True)
enc(f'{MUS}/cr/Cyber_runer_files/cyber_runner.ogg', 'sfx/music_menu.mp3')
enc(f'{MUS}/electric_city_-_part_1_loop.flac', 'sfx/music_neon.mp3')
enc(f'{PK}/x_gothicvania-town-files/GothicVania-town-files/Music/rpg_village02__loop.ogg', 'sfx/music_town.mp3')
enc(f'{MUS}/lanterns_in_the_hollowed_forest_loop.flac', 'sfx/music_grave.mp3')
enc(f'{MUS}/darkcity_1.mp3', 'sfx/music_red.mp3')

# ---------- sound effects (Kenney CC0 + Ansimuz demo sounds) ----------
IS = f'{KEN}/impact-sounds/Audio'; SF = f'{KEN}/sci-fi-sounds/Audio'; IF = f'{KEN}/interface-sounds/Audio'; MJ = f'{KEN}/music-jingles/Audio'
sfx = {
    'shot': f'{SF}/laserRetro_002.ogg', 'shot2': f'{SF}/laserSmall_003.ogg',
    'ric_metal0': f'{IS}/impactMetal_light_000.ogg', 'ric_metal1': f'{IS}/impactMetal_light_002.ogg', 'ric_metal2': f'{IS}/impactMetal_light_004.ogg',
    'ric_stone0': f'{IS}/impactMining_000.ogg', 'ric_stone1': f'{IS}/impactMining_002.ogg', 'wood0': f'{IS}/impactPlank_medium_000.ogg',
    'wood1': f'{IS}/impactPlank_medium_002.ogg', 'glass0': f'{IS}/impactGlass_heavy_000.ogg', 'glass1': f'{IS}/impactGlass_heavy_002.ogg',
    'thud0': f'{IS}/impactGeneric_light_000.ogg', 'thud1': f'{IS}/impactGeneric_light_002.ogg', 'robot': f'{IS}/impactBell_heavy_001.ogg',
    'boom0': f'{SF}/explosionCrunch_000.ogg', 'boom1': f'{SF}/explosionCrunch_002.ogg', 'boomlow': f'{SF}/lowFrequency_explosion_000.ogg',
    'splat0': f'{IS}/impactPunch_heavy_000.ogg', 'splat1': f'{IS}/impactPunch_heavy_002.ogg', 'bones': f'{IS}/impactWood_heavy_001.ogg',
    'portal': f'{SF}/forceField_001.ogg', 'rope': f'{IF}/scratch_002.ogg', 'click': f'{IF}/click_002.ogg', 'select': f'{IF}/select_003.ogg',
    'back': f'{IF}/back_002.ogg', 'star1': f'{IF}/confirmation_001.ogg', 'star2': f'{IF}/confirmation_002.ogg', 'star3': f'{IF}/maximize_006.ogg',
    'error': f'{IF}/error_004.ogg', 'pluck': f'{IF}/pluck_001.ogg', 'win': f'{MJ}/8-Bit jingles/jingles_NES12.ogg', 'lose': f'{MJ}/8-Bit jingles/jingles_NES11.ogg',
    'combo': f'{MJ}/8-Bit jingles/jingles_NES14.ogg', 'rise': f'{SF}/slime_001.ogg', 'split': f'{SF}/laserLarge_001.ogg',
}
for k, v in sfx.items():
    if not os.path.exists(v):
        print('missing sfx', v); continue
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', v, '-ac', '1', '-b:a', '64k', out(f'sfx/{k}.mp3')], check=True)

import json
json.dump(META, open(out('px/meta.json'), 'w'), indent=1)
n = sum(len(f) for _, _, f in os.walk(OUT))
print(n, 'files'); print(json.dumps(META))

# ---------- pixel-art UI icons (hand-drawn bitmaps) ----------
ICONS = {
 'pause': ["..........", ".##...##..", ".##...##..", ".##...##..", ".##...##..", ".##...##..", ".##...##..", ".##...##..", ".........."],
 'restart': ["..#####...", ".#.....#..", "#.......#.", "#.....###.", "#......#..", "#.........", ".#.....#..", "..#####...", ".........."],
 'play': ["##........", "####......", "######....", "########..", "#########.", "########..", "######....", "####......", "##........"],
 'grid': ["##.##.##..", "##.##.##..", "..........", "##.##.##..", "##.##.##..", "..........", "##.##.##..", "##.##.##..", ".........."],
 'music': ["....######", "....#....#", "....#....#", "....#....#", "....#....#", "..###..###", ".####.####", ".####.####", "..##...##."],
 'sound': ["....#.....", "...##..#..", "####.#..#.", "####..#.#.", "####..#.#.", "####.#..#.", "...##..#..", "....#.....", ".........."],
 'mute': ["....#.....", "...##.....", "####.#.#.#", "####...#..", "####..#.#.", "####.#...#", "...##.....", "....#.....", ".........."],
 'lock': ["..####....", ".#....#...", ".#....#...", "########..", "########..", "###..###..", "###..###..", "########..", ".........."],
 'trophy': ["#########.", "#.#####.#.", "#.#####.#.", ".#######..", "..#####...", "...###....", "....#.....", "..#####...", "..#####..."],
 'hero': ["...###....", "..#####...", "..#####...", "...###....", ".#######..", "#.#####.#.", "..#####...", "..##.##...", "..##.##..."],
 'film': ["#########.", "#.#.#.#.#.", "#########.", "#.......#.", "#.......#.", "#.......#.", "#########.", "#.#.#.#.#.", "#########."],
 'back': ["...#......", "..##......", ".#########", "##########", ".#########", "..##......", "...#......", "..........", ".........."],
 'star': [".....#.....", "....###....", "....###....", "###########", ".#########.", "..#######..", "..###.###..", ".###...###.", ".##.....##."],
 'bullet': ["..##..", ".####.", ".####.", "######", "######", "######", "######", "######", "######", "#....#", "######"],
}
PAL = {'#': (255, 246, 220, 255)}
for name, rows in ICONS.items():
    h = len(rows); w = max(len(r) for r in rows)
    im = Image.new('RGBA', (w, h))
    for y, r in enumerate(rows):
        for x, c in enumerate(r):
            if c == '#': im.putpixel((x, y), PAL['#'])
    im.save(out(f'ui/{name}.png'))
# coloured star + bullet variants
def recolor(name, color, dst, outline=None):
    im = Image.open(out(f'ui/{name}.png')); w, h = im.size
    o = Image.new('RGBA', (w + 2, h + 2))
    px = im.load()
    for y in range(h):
        for x in range(w):
            if px[x, y][3]:
                for dx in (-1, 0, 1):
                    for dy in (-1, 0, 1):
                        if outline and not (0 <= x + dx < w and 0 <= y + dy < h and px[x + dx, y + dy][3]): o.putpixel((x + 1 + dx, y + 1 + dy), outline)
    for y in range(h):
        for x in range(w):
            if px[x, y][3]:
                c = color if y > h * 0.45 else tuple(min(255, int(v * 1.0 + 40)) for v in color[:3]) + (255,)
                o.putpixel((x + 1, y + 1), c)
    o.save(out(f'ui/{dst}.png'))
recolor('star', (255, 196, 40, 255), 'star_on', (90, 30, 10, 255))
recolor('star', (70, 60, 95, 255), 'star_off', (25, 18, 40, 255))
recolor('bullet', (255, 204, 60, 255), 'bullet_on', (60, 25, 10, 255))
recolor('bullet', (70, 60, 95, 255), 'bullet_off', (25, 18, 40, 255))
print('icons done')
# hand-pixelled stone brick tile (palette sampled from the Gothicvania town wall)
import random
random.seed(4)
B = Image.new('RGBA', (16, 16))
mortar, base, hi, lo = (34, 22, 44, 255), (92, 70, 108, 255), (126, 100, 140, 255), (70, 52, 86, 255)
for y in range(16):
    for x in range(16):
        row = y // 8; off = 4 if row else 0; bx = (x + off) % 8; by = y % 8
        if by == 7 or bx == 7: c = mortar
        elif by == 0 or bx == 0: c = hi
        elif by == 6 or bx == 6: c = lo
        else: c = base if random.random() > 0.12 else lo
        B.putpixel((x, y), c)
B.save(out('env/stone_tile.png'))
for h, path in [('vex', f'{W}SPRITES/player/idle/idle-1.png'), ('kade', f'{C2}Sprites/Player/Idle/Idle1.png')]:
    im = Image.open(path).convert('RGBA'); im = im.crop(im.getbbox()); im = im.resize((im.width * 3, im.height * 3), Image.NEAREST); im.save(out(f'px/{h}_card.png'))

# ---------- sprite-only UI and effects (Kenney CC0: UI Pack Sci-Fi, Game Icons, UI Pack, Shooting Gallery, Particle Pack, Physics Assets) ----------
SCI = f'{KEN}/ui-pack-sci-fi/PNG'
def kcopy(src, rel, max_side=None):
    im = Image.open(src).convert('RGBA')
    if max_side and max(im.size) > max_side: im.thumbnail((max_side, max_side), Image.LANCZOS)
    im.save(out(rel), optimize=True)
for col in ['Blue', 'Red', 'Yellow', 'Green', 'Grey']:
    kcopy(f'{SCI}/{col}/Double/bar_square_gloss_large.png', f'ui/btn_{col.lower()}.png')
    kcopy(f'{SCI}/{col}/Double/bar_square_gloss_large_square.png', f'ui/sq_{col.lower()}.png')
    kcopy(f'{SCI}/{col}/Double/bar_square_gloss_small.png', f'ui/pip_{col.lower()}.png')
kcopy(f'{SCI}/Blue/Double/crosshair_color_a.png', 'ui/crosshair.png')
kcopy(f'{SCI}/Red/Double/crosshair_color_a.png', 'ui/crosshair_red.png')
for f in ['panel_glass', 'panel_glass_notches', 'panel_glass_screws', 'panel_glass_tab', 'bar_shadow_square_large', 'bar_shadow_square_small', 'panel_square_screws']:
    kcopy(f'{SCI}/Extra/Double/{f}.png', f'ui/{f}.png')
GI = f'{KEN}/game-icons/PNG/White/2x'
for name, src in {'pause': 'pause', 'restart': 'return', 'play': 'forward', 'grid': 'menuGrid', 'music': 'musicOn', 'musicoff': 'musicOff',
                  'sound': 'audioOn', 'mute': 'audioOff', 'lock': 'locked', 'trophy': 'trophy', 'hero': 'singleplayer', 'film': 'movie',
                  'back': 'arrowLeft', 'next': 'arrowRight', 'close': 'cross', 'warning': 'warning', 'fit': 'zoomDefault', 'zoom': 'zoomIn'}.items():
    p = f'{GI}/{src}.png'
    if not os.path.exists(p): p = f'{GI}/right.png'
    kcopy(p, f'ui/ic_{name}.png', 96)
UP = f'{KEN}/ui-pack/PNG'
kcopy(f'{UP}/Yellow/Double/star.png', 'ui/star_img.png', 96)
kcopy(f'{UP}/Grey/Double/star_outline_depth.png' if os.path.exists(f'{UP}/Grey/Double/star_outline_depth.png') else f'{UP}/Yellow/Double/star_outline_depth.png', 'ui/star_off_img.png', 96)
kcopy(f'{UP}/Red/Double/arrow_decorative_s.png', 'ui/marker_red.png', 64)
kcopy(f'{UP}/Yellow/Double/arrow_decorative_s.png', 'ui/marker_gold.png', 64)
SGH = f'{KEN}/shooting-gallery/PNG/HUD'
kcopy(f'{SGH}/icon_bullet_gold_long.png', 'ui/bullet_img.png'); kcopy(f'{SGH}/icon_bullet_empty_long.png', 'ui/bullet_empty_img.png')
PPK = f'{KEN}/particle-pack/PNG (Transparent)'
for f in ['circle_02', 'circle_03', 'circle_05', 'trace_01', 'trace_02', 'trace_06', 'trace_07', 'smoke_01', 'smoke_04', 'smoke_07', 'smoke_08',
          'star_04', 'star_06', 'flare_01', 'spark_05', 'spark_06', 'spark_07', 'twirl_01', 'twirl_02', 'twirl_03', 'magic_03', 'magic_04',
          'scorch_01', 'scorch_02', 'flame_05', 'flame_06', 'symbol_02', 'window_03', 'dirt_01', 'light_01']:
    kcopy(f'{PPK}/{f}.png', f'fx/{f}.png', 128)
for f in ['debrisGlass_1', 'debrisGlass_2', 'debrisGlass_3', 'debrisStone_1', 'debrisStone_2', 'debrisStone_3']:
    kcopy(f'{KEN}/physics-assets/PNG/Debris/{f}.png', f'fx/{f}.png', 48)
# braided rope tile (pixel sprite)
R = Image.new('RGBA', (6, 8))
cols = [(122, 96, 70, 255), (176, 140, 98, 255), (214, 180, 130, 255), (90, 68, 50, 255)]
for y in range(8):
    for x in range(6):
        k = (x + y) % 4
        if 0 < x < 5 or (y % 4 in (1, 2)): R.putpixel((x, y), cols[k])
R.save(out('fx/rope.png'))
print('sprite ui/fx done')

# panels pre-darkened into deep glass (so the page needs no CSS filters, which are costly over a live canvas)
def shade(src, dst, rgb, alpha=1.0):
    im = Image.open(out(src)).convert('RGBA'); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]; l = (r + g + b) / 765
            px[x, y] = (int(rgb[0] * l), int(rgb[1] * l), int(rgb[2] * l), int(a * alpha))
    im.save(out(dst))
for src, dst, rgb in [('ui/panel_glass_notches.png', 'ui/panel_dark.png', (40, 28, 80)), ('ui/panel_glass_screws.png', 'ui/panel_dark_screws.png', (40, 28, 80)),
                      ('ui/panel_glass_screws.png', 'ui/panel_dark_done.png', (86, 34, 96)), ('ui/panel_glass_notches.png', 'ui/panel_dark_hi.png', (58, 42, 112))]:
    shade(src, dst, rgb, 0.95)
# coloured soft glow for the logo (Particle Pack circle_05 recoloured)
g = Image.open(out('fx/circle_05.png')).convert('RGBA'); gp = g.load()
for y in range(g.height):
    for x in range(g.width):
        r, gg, b, a = gp[x, y]; gp[x, y] = (190, 70, 255, a)
g.save(out('ui/glow_purple.png'))
print('dark panels done')

# ---- Wildwood (nature) backdrops: Ansimuz CC0 Magical Road, Sunny Land, Magic Cliffs, Mountain at Dusk ----
if len(sys.argv) > 4:
    NAT = sys.argv[4]
    def ncopy(src, rel):
        Image.open(os.path.join(NAT, src)).convert('RGBA').save(out(rel))
    MR, SL, MC, MD = 'x_magical_road_files/Magical Road Files', 'x_sunny-land-files/Sunny-land-assets-files/PNG/environment/layers', \
        'x_Magic-Cliffs-Environment/Magic-Cliffs-Environment/PNG', 'x_parallax_mountain_pack/parallax_mountain_pack/layers'
    for src, dst in [(f'{MR}/Layers/back.png', 'nat_forest_back'), (f'{MR}/Layers/middle.png', 'nat_forest_middle'), (f'{MR}/Layers/tree.png', 'nat_tree'),
                     (f'{MR}/Layers/tileset.png', 'nat_forest_tiles'), (f'{SL}/back.png', 'nat_sunny_back'), (f'{SL}/tileset.png', 'nat_sunny_tiles'),
                     (f'{MC}/far-grounds.png', 'nat_far'), (f'{MC}/clouds.png', 'nat_clouds'),
                     (f'{MD}/parallax-mountain-bg.png', 'nat_mtn_bg'), (f'{MD}/parallax-mountain-montain-far.png', 'nat_mtn_far'),
                     (f'{MD}/parallax-mountain-mountains.png', 'nat_mtn_mountains'), (f'{MD}/parallax-mountain-trees.png', 'nat_mtn_trees'),
                     (f'{MD}/parallax-mountain-foreground-trees.png', 'nat_mtn_fg'), (f'{MR}/Previews/env-preview.png', 'nat_card')]:
        ncopy(src, f'env/{dst}.png')
    print('nature backdrops done')
