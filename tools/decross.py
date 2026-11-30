#!/usr/bin/env python3
"""Removes cross arms from the Old Town and Graveyard backdrops (portal content rule 4.1.3: no religious symbols).
A cross is a thin post with arm pixels that have open sky directly above and below; only those arm pixels are
cleared, inside small windows around each known cross, so posts read as plain grave stakes and a spire finial."""
import os
from PIL import Image
ENV = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'env')
SPOTS = {
    'town_middleground.png': [(208, 228, 74, 96)],
    'cem_graveyard.png': [(9, 22, 14, 36), (41, 50, 16, 26), (48, 54, 16, 26), (52, 58, 16, 26), (60, 66, 20, 30), (65, 71, 20, 30),
                          (221, 230, 12, 22), (227, 235, 8, 18), (255, 268, 2, 18), (287, 298, 16, 28), (334, 344, 22, 30)],
}

def clear_arms(im, x0, x1, y0, y1):
    px = im.load(); W, H = im.size
    op = lambda x, y: 0 <= x < W and 0 <= y < H and px[x, y][3] > 0
    # the post: the column in the window with the most solid pixels
    post = max(range(x0, x1 + 1), key=lambda x: sum(op(x, y) for y in range(y0, y1 + 1)))
    n = 0; clear = []
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if abs(x - post) <= 0 or not op(x, y):
                continue
            # vertical run through this pixel: an arm is at most 3 px tall with open sky above and below it
            top = y
            while op(x, top - 1) and y - top < 4: top -= 1
            bot = y
            while op(x, bot + 1) and bot - y < 4: bot += 1
            if bot - top + 1 <= 3 and not op(x, top - 1) and not op(x, bot + 1):
                clear.append((x, y))
    for x, y in clear:
        px[x, y] = (0, 0, 0, 0); n += 1
    return n

for f, boxes in SPOTS.items():
    p = os.path.join(ENV, f); im = Image.open(p).convert('RGBA')
    total = sum(clear_arms(im, *b) for b in boxes)
    im.save(p); print(f, 'cleared', total, 'arm pixels')

# crosses carved into the dark hillside (a tilted Celtic cross and a small one above it): blend their purple
# pixels into the hill's own most common colour inside a small box
from collections import Counter
CARVED = {'cem_graveyard.png': [(274, 44, 302, 66), (281, 33, 298, 46)]}
for f, boxes in CARVED.items():
    p = os.path.join(ENV, f); im = Image.open(p).convert('RGBA'); px = im.load(); n = 0
    for x0, y0, x1, y1 in boxes:
        mode = Counter(px[x, y] for x in range(x0, x1) for y in range(y0, y1) if px[x, y][3] == 255).most_common(1)[0][0]
        for x in range(x0, x1):
            for y in range(y0, y1):
                r, g, b, a = px[x, y]
                if a == 255 and r > g + 6 and b > g:  # purple stone, not the teal grass
                    px[x, y] = mode; n += 1
    im.save(p); print(f, 'blended', n, 'carved pixels')
