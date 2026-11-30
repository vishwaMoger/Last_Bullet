"""Recolour the skeleton sheets from maroon ghoul to bone/ivory (run once from the repo root)."""
from PIL import Image
MAP = {(51, 26, 25): (30, 27, 32), (92, 55, 71): (112, 106, 98), (128, 68, 77): (168, 160, 142), (137, 65, 77): (172, 164, 146),
       (184, 89, 62): (222, 214, 192), (197, 120, 90): (245, 239, 220)}
for n in ['skel', 'skelc', 'rise', 'risec']:
    p = f'assets/px/{n}.png'; im = Image.open(p).convert('RGBA'); px = im.load(); miss = set()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a: continue
            if (r, g, b) in MAP: px[x, y] = MAP[(r, g, b)] + (a,)
            else:
                # nearest mapped colour by distance
                k = min(MAP, key=lambda c: sum((u - v) ** 2 for u, v in zip(c, (r, g, b)))); px[x, y] = MAP[k] + (a,); miss.add((r, g, b))
    im.save(p); print(n, 'unmapped colours snapped:', len(miss))
