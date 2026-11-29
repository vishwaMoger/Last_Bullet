"""Copy, resize and rename the CC0 source packs into assets/.

Usage: python3 tools/build_assets.py <kenney_extract_dir> <music_dir>
Source packs (all CC0): Kenney Physics Assets, Background Elements Redux,
Toon Characters 1, Particle Pack, Smoke Particles, UI Pack, Game Icons,
Shooting Gallery, Impact/Sci-fi/Interface Sounds, Music Jingles.
Music: OpenGameArt CC0 loops (see CREDITS.md).
"""
import os, sys, shutil, subprocess
from PIL import Image

SRC, MUSIC = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets')
IMG = os.path.join(OUT, 'img'); SND = os.path.join(OUT, 'sfx')


def img(src, dst, max_side=None, scale=None):
    p = os.path.join(SRC, src)
    im = Image.open(p).convert('RGBA')
    if scale:
        im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    if max_side and max(im.size) > max_side:
        im.thumbnail((max_side, max_side), Image.LANCZOS)
    d = os.path.join(IMG, dst)
    os.makedirs(os.path.dirname(d), exist_ok=True)
    im.save(d, optimize=True)


def snd(src, dst, kbps=64):
    d = os.path.join(SND, dst)
    os.makedirs(os.path.dirname(d), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(SRC, src), '-ac', '1',
                    '-b:a', f'{kbps}k', d], check=True)


shutil.rmtree(OUT, ignore_errors=True)

# ---------- characters (HD poses, downscaled to 60%) ----------
TC = 'toon-characters-1'
chars = {
    'zombie': ('Zombie', 'zombie', ['idle', 'talk', 'hurt', 'fallDown', 'cheer0', 'cheer1', 'walk0', 'walk1', 'hold', 'down']),
    'robot': ('Robot', 'robot', ['idle', 'talk', 'hurt', 'fallDown', 'cheer0', 'cheer1', 'hold', 'down']),
    'civ': ('Female person', 'femalePerson', ['idle', 'think', 'hurt', 'fallDown', 'cheer0', 'cheer1', 'hold', 'down']),
}
for key, (folder, name, poses) in chars.items():
    for p in poses:
        img(f'{TC}/{folder}/PNG/Poses HD/character_{name}_{p}.png', f'char/{key}_{p}.png', scale=0.6)
HEROES = {'ranger': ('Male adventurer', 'maleAdventurer'), 'scout': ('Female adventurer', 'femaleAdventurer'),
          'dude': ('Male person', 'malePerson'), 'bolt': ('Robot', 'robot'), 'zed': ('Zombie', 'zombie')}
for key, (folder, name) in HEROES.items():
    for p in ['idle', 'cheer0', 'cheer1', 'hurt', 'think']:
        img(f'{TC}/{folder}/PNG/Poses HD/character_{name}_{p}.png', f'char/h_{key}_{p}.png', scale=0.6)
    for part in ['arm', 'body', 'hand', 'head', 'headFocus', 'headShock', 'leg']:
        img(f'{TC}/{folder}/PNG/Parts HD/{part}.png', f'char/h_{key}_part_{part}.png', scale=0.6)

# ---------- material blocks ----------
PA = 'physics-assets/PNG'
rect_idx = {  # size -> index per material family
    'wood': {'s': 10, 'w2': 11, 'w3': 12, 't2': 16, 'b2': 17, 'b3': 18, 't3': 19, 'b4': 20, 'circle': 0, 'tri': 1},
    'stone': {'s': 11, 'w2': 12, 'w3': 13, 't2': 17, 'b2': 18, 'b3': 19, 't3': 20, 'b4': 21, 'circle': 1, 'tri': 2},
    'metal': {'s': 11, 'w2': 12, 'w3': 13, 't2': 17, 'b2': 18, 'b3': 19, 't3': 20, 'b4': 21, 'circle': 1, 'tri': 2},
    'explosive': {'s': 11, 'w2': 12, 'w3': 13, 't2': 17, 'b2': 18, 'b3': 19, 't3': 20, 'b4': 21, 'circle': 1, 'tri': 2},
    'glass': {'s': 12, 'w2': 13, 'w3': 14, 't2': 18, 'b2': 19, 'b3': 20, 't3': 21, 'b4': 22, 'circle': 2, 'tri': 0},
}
for mat, m in rect_idx.items():
    folder = mat.capitalize()
    for k, i in m.items():
        img(f'{PA}/{folder} elements/element{folder}{i:03d}.png', f'block/{mat}_{k}.png')
for d in ['debrisGlass_1', 'debrisGlass_2', 'debrisGlass_3', 'debrisWood_1', 'debrisWood_2', 'debrisWood_3',
          'debrisStone_1', 'debrisStone_2', 'debrisStone_3']:
    img(f'{PA}/Debris/{d}.png', f'block/{d}.png')
for t in ['grass', 'dirt', 'sand', 'snow', 'rock', 'starGold', 'starSilver', 'starBronze', 'coinGold']:
    img(f'{PA}/Other/{t}.png', f'tile/{t}.png')

# fill tiles: the body of each surface tile without its top band, stacked to 70x70
for t, (a, b) in {'grass': (28, 63), 'sand': (30, 65), 'snow': (28, 63)}.items():
    src = Image.open(os.path.join(SRC, f'{PA}/Other/{t}.png')).convert('RGBA').crop((0, a, 70, b))
    f = Image.new('RGBA', (70, 70)); f.paste(src, (0, 0)); f.paste(src, (0, 35))
    f.save(os.path.join(IMG, f'tile/fill_{t}.png'), optimize=True)

# ---------- backgrounds + parallax elements ----------
BE = 'background-elements-redux'
for b in ['backgroundColorGrass', 'backgroundColorDesert', 'backgroundCastles', 'backgroundColorForest',
          'backgroundColorFall', 'backgroundForest']:
    img(f'{BE}/Backgrounds/{b}.png', f'bg/{b}.png')
for e in ['cloud1', 'cloud2', 'cloud3', 'cloud4', 'cloud5', 'cloud6', 'cloud7', 'cloud8', 'tree', 'treeLong',
          'treePine', 'treeSmall_green1', 'treeSmall_green2', 'treePalm', 'cactus1', 'cactus2', 'cactus3',
          'pyramid', 'pyramidMayan', 'castleSmall', 'castleSmallAlt', 'castleWall', 'tower', 'towerAlt',
          'treeFrozen', 'treePineFrozen', 'treeLongFrozen', 'treeSnow', 'treePineSnow', 'house1', 'houseAlt1',
          'houseSmall1', 'houseSmallAlt1', 'bush1', 'bush2', 'bush3', 'bushAlt1', 'bushAlt2', 'bushOrange1',
          'fence', 'fenceIron', 'sun', 'moon', 'treeDead', 'treeOrange', 'treePineOrange']:
    img(f'{BE}/PNG/Default/{e}.png', f'bg/el_{e}.png')

# ---------- fx ----------
PP = 'particle-pack/PNG (Transparent)'
for f in ['muzzle_01', 'muzzle_02', 'muzzle_03', 'spark_01', 'spark_02', 'spark_04', 'spark_05', 'spark_06',
          'trace_01', 'trace_02', 'smoke_01', 'smoke_04', 'smoke_07', 'star_01', 'star_04', 'star_06',
          'magic_01', 'magic_02', 'magic_03', 'magic_04', 'magic_05', 'twirl_01', 'twirl_02', 'twirl_03',
          'light_01', 'light_02', 'flare_01', 'circle_05', 'dirt_01', 'dirt_02', 'scorch_01', 'scorch_02',
          'window_01']:
    img(f'{PP}/{f}.png', f'fx/{f}.png', max_side=160)
SP = 'smoke-particles/PNG'
for i in range(9):
    img(f'{SP}/Explosion/explosion{i:02d}.png', f'fx/explosion{i:02d}.png', max_side=256)
for i in range(0, 25, 3):
    img(f'{SP}/White puff/whitePuff{i:02d}.png', f'fx/puff{i // 3:02d}.png', max_side=160)
for i in range(0, 25, 4):
    img(f'{SP}/Black smoke/blackSmoke{i:02d}.png', f'fx/bsmoke{i // 4:02d}.png', max_side=160)

# ---------- ui ----------
SG = 'shooting-gallery/PNG'
img(f'{SG}/Objects/rifle.png', 'ui/rifle.png', max_side=180)
for b in ['bullet_gold_long', 'bullet_empty_long', 'bullet_silver_long']:
    img(f'{SG}/HUD/icon_{b}.png' if os.path.exists(os.path.join(SRC, f'{SG}/HUD/icon_{b}.png')) else f'{SG}/HUD/{b}.png', f'ui/{b}.png')
UP = 'ui-pack/PNG'
for col in ['Yellow', 'Green', 'Red', 'Blue', 'Grey']:
    for b in ['button_rectangle_depth_gradient', 'button_round_depth_gradient', 'button_square_depth_gradient',
              'button_rectangle_depth_flat', 'button_square_depth_flat']:
        img(f'{UP}/{col}/Double/{b}.png', f'ui/{col.lower()}_{b.replace("_depth", "").replace("button_", "")}.png')
img(f'{UP}/Yellow/Double/star.png', 'ui/star.png')
for e in ['icon_play_light', 'icon_repeat_light', 'icon_play_dark', 'divider']:
    img(f'{UP}/Extra/Double/{e}.png', f'ui/{e}.png')
img(f'{UP}/Yellow/Double/star_outline_depth.png', 'ui/star_outline.png')
GI = 'game-icons/PNG/White/2x'
for i in ['home', 'pause', 'return', 'right', 'next', 'audioOn', 'audioOff', 'musicOn', 'musicOff', 'locked',
          'star', 'menuGrid', 'arrowLeft', 'arrowRight', 'forward', 'trophy', 'target', 'question', 'cross',
          'checkmark', 'warning', 'movie', 'medal1', 'singleplayer']:
    s = f'{GI}/{i}.png'
    if os.path.exists(os.path.join(SRC, s)):
        img(s, f'ui/i_{i}.png', max_side=80)

# ---------- sfx ----------
IS = 'impact-sounds/Audio'; SF = 'sci-fi-sounds/Audio'; IF = 'interface-sounds/Audio'; MJ = 'music-jingles/Audio'
sfx = {
    'shot': f'{SF}/laserSmall_001.ogg', 'shot2': f'{SF}/laserSmall_003.ogg',
    'ric_metal0': f'{IS}/impactMetal_light_000.ogg', 'ric_metal1': f'{IS}/impactMetal_light_002.ogg',
    'ric_metal2': f'{IS}/impactMetal_light_004.ogg', 'ric_stone0': f'{IS}/impactMining_000.ogg',
    'ric_stone1': f'{IS}/impactMining_002.ogg', 'wood0': f'{IS}/impactPlank_medium_000.ogg',
    'wood1': f'{IS}/impactPlank_medium_002.ogg', 'glass0': f'{IS}/impactGlass_heavy_000.ogg',
    'glass1': f'{IS}/impactGlass_heavy_002.ogg', 'thud0': f'{IS}/impactGeneric_light_000.ogg',
    'thud1': f'{IS}/impactGeneric_light_002.ogg', 'robot': f'{IS}/impactBell_heavy_001.ogg',
    'boom0': f'{SF}/explosionCrunch_000.ogg', 'boom1': f'{SF}/explosionCrunch_002.ogg',
    'boomlow': f'{SF}/lowFrequency_explosion_000.ogg', 'splat0': f'{SF}/slime_000.ogg', 'splat1': f'{SF}/slime_001.ogg',
    'portal': f'{SF}/forceField_001.ogg', 'rope': f'{IF}/scratch_002.ogg',
    'click': f'{IF}/click_002.ogg', 'select': f'{IF}/select_003.ogg', 'back': f'{IF}/back_002.ogg',
    'star1': f'{IF}/confirmation_001.ogg', 'star2': f'{IF}/confirmation_002.ogg', 'star3': f'{IF}/maximize_006.ogg',
    'error': f'{IF}/error_004.ogg', 'pluck': f'{IF}/pluck_001.ogg',
    'win': f'{MJ}/Hit jingles/jingles_HIT11.ogg', 'lose': f'{MJ}/Pizzicato jingles/jingles_PIZZI07.ogg',
    'combo': f'{MJ}/Hit jingles/jingles_HIT06.ogg',
}
for k, v in sfx.items():
    snd(v, f'{k}.mp3')
for src, dst in [('flowerbed_fields.ogg', 'music_menu.mp3'), ('loopcity_0.ogg', 'music_game.mp3')]:
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', os.path.join(MUSIC, src), '-b:a', '96k',
                    os.path.join(SND, dst)], check=True)

# ---------- manifest ----------
files = []
for root, _, fs in os.walk(OUT):
    for f in fs:
        files.append(os.path.relpath(os.path.join(root, f), os.path.join(OUT, '..')).replace(os.sep, '/'))
print(len(files), 'files')
