#!/usr/bin/env python3
"""Generate Story Mode illustrations from the Kenney asset pack (CC0).

Usage: python3 tools/scenes.py "/path/to/Kenney/2D assets" [story_id ...]
Writes assets/scenes/<story_id>.webp (1200x600) and a thumbnail <story_id>-t.webp.
Every scene is composed from Kenney sprites plus simple drawn shapes.
"""
import colorsys, math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter, ImageChops

K = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/dl/kenney/y/2D assets'
ONLY = set(sys.argv[2:])
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'scenes')
os.makedirs(OUT, exist_ok=True)
W, H, S = 1200, 600, 2           # output size and supersample factor
BG = f'{K}/Background Elements Remastered'
RET = f'{BG}/PNG/Retina'
TOON = f'{K}/Toon Characters'
ANI = f'{K}/Animal Pack Remastered/PNG/Round'
PART = f'{K}/Particle Pack/PNG (Transparent)'
FISH = f'{K}/Fish Pack/PNG'
_cache = {}

def load(path):
    if path not in _cache: _cache[path] = Image.open(path).convert('RGBA')
    return _cache[path].copy()

def hexc(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

class Scene:
    def __init__(self, bg='grass', sky=None, tint=None):
        self.im = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 255))
        self.d = ImageDraw.Draw(self.im, 'RGBA')
        if sky: self.sky(*sky)
        if bg: self.background(bg, tint, transparent_sky=bool(sky))

    # ---------- utilities ----------
    def P(self, *v): return [int(x * S) for x in v]
    def paste(self, img, x, y, w=None, h=None, anchor='bottom', flip=False, alpha=1.0, rot=0):
        if w and not h: h = img.height * w / img.width
        if h and not w: w = img.width * h / img.height
        if not w: w, h = img.width / 2, img.height / 2
        img = img.resize((max(1, int(w * S)), max(1, int(h * S))), Image.LANCZOS)
        if flip: img = img.transpose(Image.FLIP_LEFT_RIGHT)
        if rot: img = img.rotate(rot, expand=True, resample=Image.BICUBIC)
        if alpha < 1: img.putalpha(img.getchannel('A').point(lambda a: int(a * alpha)))
        px = int(x * S - img.width / 2)
        py = int(y * S - (img.height if anchor == 'bottom' else img.height / 2))
        if px >= 0 and py >= 0 and px + img.width <= self.im.width and py + img.height <= self.im.height:
            self.im.alpha_composite(img, (px, py))
        else:
            self._paste_clip(img, px, py)
    def _paste_clip(self, img, px, py):
        layer = Image.new('RGBA', self.im.size, (0, 0, 0, 0)); layer.paste(img, (px, py), img); self.im.alpha_composite(layer)
    def layer(self):
        return Image.new('RGBA', self.im.size, (0, 0, 0, 0))

    # ---------- skies & backgrounds ----------
    def sky(self, top, bottom):
        t, b = hexc(top), hexc(bottom)
        for y in range(H * S):
            f = y / (H * S); c = tuple(int(t[i] + (b[i] - t[i]) * f) for i in range(3))
            self.d.line([(0, y), (W * S, y)], fill=c)
    def background(self, name, tint=None, transparent_sky=False):
        files = {'grass': 'backgroundColorGrass', 'desert': 'backgroundColorDesert', 'forest': 'backgroundColorForest',
                 'fall': 'backgroundColorFall', 'castles': 'backgroundCastles', 'pdesert': 'backgroundDesert',
                 'empty': 'backgroundEmpty', 'pforest': 'backgroundForest'}
        bg = load(f'{BG}/Backgrounds/{files[name]}.png')
        bg = bg.crop((0, 300, 1024, 812)).resize((W * S, H * S), Image.LANCZOS)
        if tint: bg = gradient_map(bg, tint)
        if transparent_sky:
            # remove the bright sky + clouds, keep land/silhouettes
            import numpy as np
            src = np.asarray(load(f'{BG}/Backgrounds/{files[name]}.png').crop((0, 300, 1024, 812)).resize((W * S, H * S)).convert('RGB')).astype(int)
            r, g, b = src[..., 0], src[..., 1], src[..., 2]
            sky = ((b > 225) & (g > 215) & (r > 195)) | ((r > 235) & (g > 240) & (b > 245))
            a = Image.fromarray(np.where(sky, 0, 255).astype('uint8'), 'L')
            a = a.filter(ImageFilter.GaussianBlur(1.2))
            bg.putalpha(a)
        self.im.alpha_composite(bg)

    def stars(self, n=120, ymax=330, seed=1):
        r = random.Random(seed)
        for _ in range(n):
            x, y = r.uniform(0, W), r.uniform(0, ymax); s = r.choice([1, 1, 1.5, 2, 2.5])
            a = r.randint(140, 255)
            self.d.ellipse(self.P(x - s, y - s, x + s, y + s), fill=(255, 250, 230, a))
    def big_star(self, x, y, r=26, color='#fff3c4'):
        self.glow(x, y, r * 5, color, 150)
        pts = []
        for i in range(8):
            ang = i * math.pi / 4 - math.pi / 2; rr = r * (2.6 if i % 2 == 0 else .55) if i % 4 == 0 else r * (1.2 if i % 2 == 0 else .5)
            pts.append((x + math.cos(ang) * rr, y + math.sin(ang) * rr))
        self.d.polygon([tuple(int(v * S) for v in p) for p in pts], fill=hexc(color))
    def glow(self, x, y, r, color='#fff1c1', alpha=160):
        L = self.layer(); d = ImageDraw.Draw(L)
        c = hexc(color)
        for i in range(30, 0, -1):
            rr = r * i / 30; a = int(alpha * (1 - i / 30) ** 1.6)
            d.ellipse(self.P(x - rr, y - rr, x + rr, y + rr), fill=(c[0], c[1], c[2], a))
        self.im.alpha_composite(L.filter(ImageFilter.GaussianBlur(6 * S)))
    def rays(self, x, y, color='#fff4cf', n=12, length=900, alpha=60, spread=(0, 360), width=6):
        L = self.layer(); d = ImageDraw.Draw(L); c = hexc(color)
        a0, a1 = spread
        for i in range(n):
            ang = math.radians(a0 + (a1 - a0) * (i + .5) / n)
            w = math.radians(width)
            pts = [(x, y), (x + math.cos(ang - w) * length, y + math.sin(ang - w) * length), (x + math.cos(ang + w) * length, y + math.sin(ang + w) * length)]
            d.polygon([(int(px * S), int(py * S)) for px, py in pts], fill=(c[0], c[1], c[2], alpha))
        self.im.alpha_composite(L.filter(ImageFilter.GaussianBlur(4 * S)))
    def sun(self, x, y, h=110, glow=True):
        if glow: self.glow(x, y, h * 1.6, '#fff0b3', 130)
        self.paste(load(f'{RET}/sun.png'), x, y, h=h, anchor='center')
    def moon(self, x, y, h=80, full=True):
        self.glow(x, y, h * 1.4, '#e8eeff', 90)
        self.paste(load(f'{RET}/{"moonFull" if full else "moon"}.png'), x, y, h=h, anchor='center')
    def cloud(self, x, y, w=220, n=1, alpha=1.0, dark=False):
        c = load(f'{RET}/cloud{n}.png')
        if dark: c = gradient_map(c, ('#4a5068', '#8a90a8'))
        self.paste(c, x, y, w=w, anchor='center', alpha=alpha)
    def rain(self, alpha=90, seed=3):
        r = random.Random(seed); L = self.layer(); d = ImageDraw.Draw(L)
        for _ in range(420):
            x, y = r.uniform(-50, W), r.uniform(-20, H)
            d.line(self.P(x, y, x - 10, y + 32), fill=(200, 215, 255, alpha), width=2 * S)
        self.im.alpha_composite(L)
    def rainbow(self, cx, cy, r, alpha=150, width=14):
        L = self.layer(); d = ImageDraw.Draw(L)
        for i, c in enumerate(['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#9775fa']):
            rr = r - i * width
            d.arc(self.P(cx - rr, cy - rr, cx + rr, cy + rr), 180, 360, fill=hexc(c, alpha), width=width * S)
        self.im.alpha_composite(L.filter(ImageFilter.GaussianBlur(1.5 * S)))

    # ---------- terrain ----------
    def hill(self, pts, color, outline=None):
        self.d.polygon([(int(x * S), int(y * S)) for x, y in pts], fill=hexc(color))
    def mountain(self, x, base, w, h, color='#8d7b6a', shade='#6f5f52', snow=None):
        self.hill([(x - w / 2, base), (x, base - h), (x + w / 2, base)], color)
        self.hill([(x, base - h), (x + w / 2, base), (x + w * .08, base)], shade)
        if snow:
            self.hill([(x - w * .12, base - h * .76), (x, base - h), (x + w * .12, base - h * .76), (x + w * .04, base - h * .8), (x - w * .03, base - h * .74)], snow)
    def water(self, y, color='#3d8bd9', light='#6fb3f2', amp=8, waves=10, phase=0, to=None):
        to = to or H
        pts = [(0, to)]
        for i in range(0, W + 1, 10):
            pts.append((i, y + math.sin(i / W * waves * 2 * math.pi + phase) * amp))
        pts.append((W, to))
        self.hill(pts, color)
        for k in range(1, 4):
            yy = y + k * 26
            for i in range(0, W, 70):
                xx = i + (k * 31 % 70)
                self.d.arc(self.P(xx, yy - 6, xx + 40, yy + 6), 200, 340, fill=hexc(light, 170), width=3 * S)
    def ground(self, y, color, top_color=None, amp=6):
        pts = [(0, H)] + [(i, y + math.sin(i / 160) * amp) for i in range(0, W + 1, 10)] + [(W, H)]
        self.hill(pts, color)
        if top_color:
            pts2 = [(i, y + math.sin(i / 160) * amp) for i in range(0, W + 1, 10)]
            self.d.line([(int(a * S), int(b * S)) for a, b in pts2], fill=hexc(top_color), width=6 * S)

    # ---------- sprites ----------
    def sprite(self, name, x, y, w=None, h=None, **kw):
        self.paste(load(f'{RET}/{name}.png'), x, y, w, h, **kw)
    def animal(self, name, x, y, h=60, flip=False, tint=None):
        a = load(f'{ANI}/{name}.png')
        if tint: a = gradient_map(a, tint, keep_dark=True)
        self.paste(a, x, y, h=h, anchor='center', flip=flip)
    def person(self, x, y, kind='m', pose='idle', robe='brown', h=130, flip=False, alpha=1.0, tone=None):
        names = {'m': ('Male person', 'malePerson'), 'f': ('Female person', 'femalePerson'),
                 'a': ('Male adventurer', 'maleAdventurer'), 'b': ('Female adventurer', 'femaleAdventurer')}
        folder, base = names[kind]
        p = load(f'{TOON}/{folder}/PNG/Poses HD/character_{base}_{pose}.png')
        if robe: p = robe_recolor(p, robe)
        tone = tone or getattr(self, 'tone', None) or ['levant', 'levant2', 'levant3'][int(x * 7 + y * 3) % 3]
        p = skin_recolor(p, kind, tone)
        self.paste(p, x, y, h=h * 256 / 230, flip=flip, alpha=alpha)
    def particle(self, name, x, y, size, color, alpha=1.0, rot=0):
        p = load(f'{PART}/{name}.png')
        c = hexc(color)
        a = p.getchannel('A') if p.getchannel('A').getextrema() != (255, 255) else p.convert('L')
        col = Image.new('RGBA', p.size, c); col.putalpha(a.point(lambda v: int(v * alpha)))
        self.paste(col, x, y, w=size, h=size, anchor='center', rot=rot)
    def fire(self, x, y, size=120, seed=0):
        r = random.Random(seed)
        self.glow(x, y - size * .35, size * 1.3, '#ffb347', 130)
        for col, sc in (('#ff6a2b', 1.0), ('#ffa33a', .8), ('#ffd75e', .55), ('#fff3c0', .3)):
            for k in range(3):
                self.particle(r.choice(['flame_01', 'flame_02', 'flame_03', 'flame_04', 'fire_01', 'fire_02']),
                              x + r.uniform(-.15, .15) * size, y - size * .45 * sc - k * 4, size * sc, col, .9)
    def dove(self, x, y, s=1.0, flip=False):
        f = -1 if flip else 1
        L = self.layer(); d = ImageDraw.Draw(L)
        P = lambda pts: [(int((x + px * s * f) * S), int((y + py * s) * S)) for px, py in pts]
        d.ellipse([int((x - 18 * s) * S), int((y - 8 * s) * S), int((x + 18 * s) * S), int((y + 8 * s) * S)], fill=(255, 255, 255, 255))
        d.polygon(P([(-4, -2), (8, -34), (14, -2)]), fill=(255, 255, 255, 255))
        d.polygon(P([(-6, 0), (-22, -26), (4, -2)]), fill=(236, 240, 248, 255))
        d.ellipse([int((x + (14 * f - 7) * s) * S), int((y - 13 * s) * S), int((x + (14 * f + 7) * s) * S), int((y + 1 * s) * S)], fill=(255, 255, 255, 255))
        d.polygon(P([(19, -7), (26, -5), (19, -3)]), fill=(255, 170, 60, 255))
        d.polygon(P([(-16, 0), (-30, -6), (-28, 6)]), fill=(240, 240, 245, 255))
        self.im.alpha_composite(L)

    # ---------- drawn props ----------
    def ark(self, x, y, w=420):
        h = w * .28
        self.hill([(x - w / 2, y - h), (x + w / 2, y - h), (x + w * .42, y), (x - w * .42, y)], '#8b5a2b')
        for k in range(1, 4):
            yy = y - h + k * h / 4
            self.d.line(self.P(x - w / 2 + k * 6, yy, x + w / 2 - k * 6, yy), fill=hexc('#6d4320'), width=3 * S)
        cw, ch = w * .55, h * .75
        self.hill([(x - cw / 2, y - h), (x + cw / 2, y - h), (x + cw / 2, y - h - ch), (x - cw / 2, y - h - ch)], '#a8723c')
        self.hill([(x - cw / 2 - 18, y - h - ch), (x + cw / 2 + 18, y - h - ch), (x, y - h - ch - ch * .7)], '#6d4320')
        for i, an in enumerate(['giraffe', 'elephant', 'zebra', 'monkey']):
            wx = x - cw / 2 + cw * (i + .5) / 4
            self.d.rectangle(self.P(wx - 26, y - h - ch + 14, wx + 26, y - h - 12), fill=hexc('#3f2716'))
            self.animal(an, wx, y - h - ch / 2 + 2, h=50)
    def boat(self, x, y, w=200, sail='#f2e6cf'):
        h = w * .22
        self.hill([(x - w / 2, y - h), (x + w / 2, y - h), (x + w * .38, y), (x - w * .38, y)], '#8b5a2b')
        self.d.line(self.P(x, y - h, x, y - h - w * .85), fill=hexc('#5b3a1d'), width=5 * S)
        self.hill([(x + 4, y - h - w * .8), (x + 4, y - h - 10), (x + w * .42, y - h - 10)], sail)
    def ship(self, x, y, w=420):
        h = w * .2
        self.hill([(x - w / 2, y - h), (x + w / 2 + 30, y - h - 20), (x + w * .38, y), (x - w * .4, y)], '#7a4a24')
        for i, (mx, mh) in enumerate([(-.2, .55), (.12, .68)]):
            X = x + w * mx
            self.d.line(self.P(X, y - h, X, y - h - w * mh), fill=hexc('#4e2f16'), width=6 * S)
            self.hill([(X - w * .17, y - h - w * mh * .9), (X + w * .17, y - h - w * mh * .9), (X + w * .2, y - h - w * mh * .3), (X - w * .2, y - h - w * .3 * mh)], '#efe3c8')
        for i in range(6):
            cx = x - w * .35 + i * w * .13
            self.d.ellipse(self.P(cx - 7, y - h * .6 - 7, cx + 7, y - h * .6 + 7), fill=hexc('#3e2410'))
    def tent(self, x, y, w=180, color='#c9a46b', dark='#9c7a45'):
        self.hill([(x - w / 2, y), (x, y - w * .62), (x + w / 2, y)], color)
        self.hill([(x - w * .1, y), (x, y - w * .62), (x + w * .1, y)], dark)
    def altar(self, x, y, w=150, layers=3):
        r = random.Random(int(x))
        for l in range(layers):
            n = 4 - l
            sw = w / 4
            for i in range(n):
                sx = x - n * sw / 2 + i * sw + sw / 2
                sy = y - l * sw * .55
                self.d.rounded_rectangle(self.P(sx - sw / 2 + 2, sy - sw * .55, sx + sw / 2 - 2, sy), radius=6 * S,
                                         fill=hexc(r.choice(['#a39e93', '#8f8a80', '#b5b0a5'])))
    def wood(self, x, y, w=120):
        for i in range(4):
            self.d.rounded_rectangle(self.P(x - w / 2 + i * 6, y - 10 - i * 9, x + w / 2 - i * 6, y - i * 9), radius=5 * S, fill=hexc(['#8b5a2b', '#7a4a24'][i % 2]))
    def ziggurat(self, x, base, w=420, levels=6, h=60):
        cols = ['#c9a46b', '#d6b47e', '#bf965c', '#d9bb87']
        for i in range(levels):
            ww = w * (1 - i * .14)
            self.d.rectangle(self.P(x - ww / 2, base - (i + 1) * h, x + ww / 2, base - i * h), fill=hexc(cols[i % 4]))
            for k in range(int(ww / 40)):
                bx = x - ww / 2 + 20 + k * 40
                self.d.rectangle(self.P(bx, base - (i + 1) * h + 18, bx + 12, base - i * h - 10), fill=hexc('#8b6a3e', 140))
        self.d.polygon(self.P(x - 30, base - levels * h, x + 30, base - levels * h, x, base - levels * h - 40), fill=hexc('#a27a45'))
        # ramp
        self.hill([(x - 14, base), (x + 14, base), (x + 8, base - h * levels * .6), (x - 8, base - h * levels * .6)], '#b08752')
    def ladder(self, x1, y1, x2, y2, w=46, color='#f6e3a1'):
        dx, dy = x2 - x1, y2 - y1; L = math.hypot(dx, dy); nx, ny = -dy / L * w / 2, dx / L * w / 2
        for s in (-1, 1):
            self.d.line(self.P(x1 + nx * s, y1 + ny * s, x2 + nx * s * .4, y2 + ny * s * .4), fill=hexc(color), width=6 * S)
        steps = int(L / 34)
        for i in range(1, steps):
            t = i / steps; f = 1 - .6 * t
            cx, cy = x1 + dx * t, y1 + dy * t
            self.d.line(self.P(cx - nx * f, cy - ny * f, cx + nx * f, cy + ny * f), fill=hexc(color, 230), width=4 * S)
    def tablets(self, x, y, h=120, color='#d9d4c7'):
        w = h * .42
        for dx in (-w * .55, w * .55):
            self.d.rounded_rectangle(self.P(x + dx - w / 2, y - h, x + dx + w / 2, y), radius=int(w / 2 * S), fill=hexc(color))
            self.d.rectangle(self.P(x + dx - w / 2, y - h * .6, x + dx + w / 2, y), fill=hexc(color))
            for k in range(5):
                yy = y - h * .78 + k * h * .14
                self.d.line(self.P(x + dx - w * .3, yy, x + dx + w * .3, yy), fill=hexc('#9a9384'), width=3 * S)
    def wall(self, x0, x1, base, h=130, color='#d8c49a', dark='#b8a274', crumble=0, seed=2):
        r = random.Random(seed)
        bw, bh = 46, 26
        for row in range(int(h / bh)):
            off = (row % 2) * bw / 2
            xx = x0 - off
            while xx < x1:
                if crumble and r.random() < crumble * (row / (h / bh)):
                    xx += bw; continue
                self.d.rectangle(self.P(max(xx, x0) + 1, base - (row + 1) * bh + 1, min(xx + bw, x1) - 1, base - row * bh - 1),
                                 fill=hexc(r.choice([color, color, dark])))
                xx += bw
        if crumble:
            for _ in range(int(30 * crumble)):
                rx = r.uniform(x0 - 40, x1 + 40); ry = base - r.uniform(0, 12); s = r.uniform(10, 26)
                self.d.rounded_rectangle(self.P(rx, ry - s * .6, rx + s, ry), radius=4 * S, fill=hexc(r.choice([color, dark])))
    def wheat(self, y0, y1, seed=4, density=260):
        r = random.Random(seed)
        for _ in range(density):
            x = r.uniform(0, W); y = r.uniform(y0, y1); h = r.uniform(40, 70) * (0.6 + (y - y0) / (y1 - y0) * .6)
            self.d.line(self.P(x, y, x + r.uniform(-4, 4), y - h), fill=hexc('#c9a03c'), width=2 * S)
            self.d.ellipse(self.P(x - 4, y - h - 14, x + 4, y - h + 4), fill=hexc(r.choice(['#e8c25a', '#d9ad45'])))
    def temple(self, x, base, w=440, h=240, gold='#e3b55b'):
        self.d.rectangle(self.P(x - w / 2 - 20, base - 24, x + w / 2 + 20, base), fill=hexc('#d9cfb8'))
        n = 6
        for i in range(n):
            cx = x - w / 2 + 30 + i * (w - 60) / (n - 1)
            self.d.rectangle(self.P(cx - 14, base - h, cx + 14, base - 24), fill=hexc('#efe7d4'))
            self.d.rectangle(self.P(cx - 18, base - h - 10, cx + 18, base - h), fill=hexc('#d9cfb8'))
        self.d.rectangle(self.P(x - w / 2 - 10, base - h - 36, x + w / 2 + 10, base - h - 10), fill=hexc('#efe7d4'))
        self.d.polygon(self.P(x - w / 2 - 20, base - h - 36, x + w / 2 + 20, base - h - 36, x, base - h - 110), fill=hexc(gold))
        self.d.rectangle(self.P(x - 40, base - 150, x + 40, base - 24), fill=hexc('#6b4a26'))
    def furnace(self, x, base, w=420, h=300):
        self.d.rectangle(self.P(x - w / 2, base - h, x + w / 2, base), fill=hexc('#7a3b2a'))
        r = random.Random(8)
        for row in range(int(h / 30)):
            for k in range(int(w / 60) + 1):
                bx = x - w / 2 + k * 60 + (row % 2) * 30
                if bx < x + w / 2 - 10:
                    self.d.rectangle(self.P(bx + 2, base - (row + 1) * 30 + 2, min(bx + 58, x + w / 2 - 2), base - row * 30 - 2), fill=hexc(r.choice(['#8f4732', '#9b5038', '#843f2c'])))
        aw, ah = w * .6, h * .7
        self.d.rectangle(self.P(x - aw / 2, base - ah + aw / 2, x + aw / 2, base), fill=hexc('#2a0d05'))
        self.d.ellipse(self.P(x - aw / 2, base - ah, x + aw / 2, base - ah + aw), fill=hexc('#2a0d05'))
    def cross(self, x, base, h=200, color='#2b1d14'):
        w = h * .09
        self.d.rectangle(self.P(x - w / 2, base - h, x + w / 2, base), fill=hexc(color))
        self.d.rectangle(self.P(x - h * .3, base - h * .78, x + h * .3, base - h * .78 + w), fill=hexc(color))
    def tomb(self, x, base, w=380, h=230, open_=True, light=False):
        self.d.ellipse(self.P(x - w / 2, base - h, x + w / 2, base + h * .5), fill=hexc('#8a8174'))
        self.d.ellipse(self.P(x - w / 2 + 20, base - h + 10, x + w / 2 - 50, base + h * .3), fill=hexc('#9c9386'))
        dw, dh = w * .3, h * .55
        self.d.ellipse(self.P(x - dw / 2, base - dh, x + dw / 2, base - dh + dw), fill=hexc('#1c1712'))
        self.d.rectangle(self.P(x - dw / 2, base - dh + dw / 2, x + dw / 2, base), fill=hexc('#1c1712'))
        if light: self.glow(x, base - dh / 2, dw * 1.1, '#fff2c4', 170)
        sx = x + (w * .42 if open_ else 0)
        sr = dw * .7
        self.d.ellipse(self.P(sx - sr, base - sr * 2, sx + sr, base), fill=hexc('#b5ab9c'))
        self.d.ellipse(self.P(sx - sr * .6, base - sr * 1.6, sx + sr * .6, base - sr * .4), outline=hexc('#958b7c'), width=4 * S)
    def table(self, x, y, w=700):
        self.d.rounded_rectangle(self.P(x - w / 2, y - 26, x + w / 2, y), radius=8 * S, fill=hexc('#7a4a24'))
        self.d.rectangle(self.P(x - w / 2, y - 30, x + w / 2, y - 22), fill=hexc('#efe6d2'))
        for lx in (x - w / 2 + 30, x + w / 2 - 30):
            self.d.rectangle(self.P(lx - 8, y, lx + 8, y + 70), fill=hexc('#5c361a'))
    def bread(self, x, y, s=30):
        self.d.ellipse(self.P(x - s, y - s * .6, x + s, y + s * .2), fill=hexc('#d49a4e'))
        for k in (-.4, 0, .4):
            self.d.arc(self.P(x + k * s - 6, y - s * .5, x + k * s + 6, y - s * .1), 230, 330, fill=hexc('#a8702d'), width=2 * S)
    def cup(self, x, y, s=26, color='#e3b55b'):
        self.d.polygon(self.P(x - s * .6, y - s * 1.4, x + s * .6, y - s * 1.4, x + s * .2, y - s * .7, x - s * .2, y - s * .7), fill=hexc(color))
        self.d.rectangle(self.P(x - s * .08, y - s * .7, x + s * .08, y - s * .15), fill=hexc(color))
        self.d.ellipse(self.P(x - s * .35, y - s * .25, x + s * .35, y), fill=hexc(color))
        self.d.ellipse(self.P(x - s * .55, y - s * 1.5, x + s * .55, y - s * 1.32), fill=hexc('#7a1f2a'))
    def fish(self, x, y, h=40, kind='fish_blue', flip=False):
        p = f'{FISH}/Default/{kind}.png'
        if os.path.exists(p): self.paste(load(p), x, y, h=h, anchor='center', flip=flip)
    def crown(self, x, y, s=24, color='#f2c94c'):
        self.d.polygon(self.P(x - s, y, x + s, y, x + s, y - s * .9, x + s * .5, y - s * .4, x, y - s * 1.1, x - s * .5, y - s * .4, x - s, y - s * .9), fill=hexc(color))
    def lion(self, x, y, h=110, flip=False):
        L = self.layer(); d = ImageDraw.Draw(L); r = h * .62
        for i in range(14):
            a = i / 14 * 2 * math.pi
            cx, cy = x + math.cos(a) * r * .55, y + math.sin(a) * r * .55
            d.ellipse([int((cx - r * .42) * S), int((cy - r * .42) * S), int((cx + r * .42) * S), int((cy + r * .42) * S)], fill=hexc('#b5651d'))
        self.im.alpha_composite(L)
        self.animal('bear', x, y, h=h * .72, flip=flip, tint=('#7a4a12', '#f0c35a'))
    def stable(self, x, base, w=420, h=260):
        self.d.rectangle(self.P(x - w / 2, base - h * .7, x + w / 2, base), fill=hexc('#6b4423'))
        self.d.rectangle(self.P(x - w / 2 + 20, base - h * .7 + 20, x + w / 2 - 20, base), fill=hexc('#3a2414'))
        self.d.polygon(self.P(x - w / 2 - 40, base - h * .68, x + w / 2 + 40, base - h * .68, x + w * .35, base - h, x - w * .35, base - h), fill=hexc('#8b5a2b'))
        for i in range(9):
            lx = x - w * .45 + i * w * .11
            self.d.line(self.P(lx, base - h * .98, lx - 8, base - h * .7), fill=hexc('#c9a35a'), width=3 * S)
    def manger(self, x, y, w=120):
        self.d.polygon(self.P(x - w / 2, y - 50, x + w / 2, y - 50, x + w * .35, y - 10, x - w * .35, y - 10), fill=hexc('#8b5a2b'))
        for lx in (x - w * .3, x + w * .3):
            self.d.line(self.P(lx, y - 20, lx - 20 * (1 if lx < x else -1), y), fill=hexc('#6d4320'), width=6 * S)
        for i in range(10):
            hx = x - w * .45 + i * w * .1
            self.d.line(self.P(hx, y - 50, hx + 8, y - 64), fill=hexc('#e6c46a'), width=3 * S)
        self.d.ellipse(self.P(x - 30, y - 74, x + 30, y - 46), fill=hexc('#f4efe4'))
        self.d.ellipse(self.P(x - 34, y - 80, x - 10, y - 56), fill=hexc('#c98d5e'))
    def tree_of_life(self, x, base, h=420):
        self.glow(x, base - h * .6, h * .7, '#fff3c4', 120)
        self.sprite('tree', x, base, h=h)
        r = random.Random(5)
        for _ in range(26):
            fx, fy = x + r.uniform(-h * .22, h * .22), base - h * r.uniform(.45, .95)
            self.d.ellipse(self.P(fx - 7, fy - 7, fx + 7, fy + 7), fill=hexc(r.choice(['#ffd43b', '#ff8787', '#f783ac'])))
    def fruit_tree(self, x, base, h=330):
        self.sprite('tree', x, base, h=h)
        r = random.Random(9)
        for _ in range(14):
            fx, fy = x + r.uniform(-h * .2, h * .2), base - h * r.uniform(.5, .9)
            self.d.ellipse(self.P(fx - 9, fy - 9, fx + 9, fy + 9), fill=hexc('#e03131'))
    def torch_jar(self, x, y, lit=True):
        self.d.ellipse(self.P(x - 16, y - 34, x + 16, y), fill=hexc('#b8653a'))
        self.d.rectangle(self.P(x - 8, y - 42, x + 8, y - 30), fill=hexc('#9a5230'))
        if lit: self.fire(x, y - 40, 50, seed=int(x))
    def city(self, x, base, w=500, h=200, glow=True):
        if glow: self.glow(x, base - h * .6, w * .7, '#fff3c4', 140)
        r = random.Random(11)
        for i in range(9):
            bw = w / 9; bh = h * r.uniform(.5, 1)
            bx = x - w / 2 + i * bw
            self.d.rectangle(self.P(bx + 3, base - bh, bx + bw - 3, base), fill=hexc(r.choice(['#fff4d6', '#ffe9b0', '#f8f1e0'])))
            self.d.rectangle(self.P(bx + bw / 2 - 5, base - bh + 16, bx + bw / 2 + 5, base - bh + 34), fill=hexc('#e3b55b'))
    def crowd(self, x0, x1, y, n=8, h=80, seed=1, poses=('idle', 'cheer0', 'idle', 'talk'), alpha=1.0, back=False):
        r = random.Random(seed)
        robes = ['brown', 'cream', 'blue', 'red', 'green', 'purple', 'white']
        for i in range(n):
            x = x0 + (x1 - x0) * (i + r.uniform(.2, .8)) / n
            kind = r.choice('mfab'); pose = 'back' if back else r.choice(poses)
            tone = r.choice(self.crowd_tones) if getattr(self, 'crowd_tones', None) else None
            self.person(x, y + r.uniform(-6, 6), kind, pose, r.choice(robes), h=h * r.uniform(.9, 1.05), flip=r.random() < .5, alpha=alpha, tone=tone)

    def vignette(self, strength=110):
        L = Image.new('L', self.im.size, 0); d = ImageDraw.Draw(L)
        for i in range(40):
            f = i / 40; a = int(strength * (1 - f) ** 2.2)
            d.rectangle([int(f * 60 * S), int(f * 40 * S), int((W - f * 60) * S), int((H - f * 40) * S)], outline=a, width=int(3 * S))
        L = L.filter(ImageFilter.GaussianBlur(20 * S))
        black = Image.new('RGBA', self.im.size, (10, 8, 20, 255)); black.putalpha(L)
        self.im.alpha_composite(black)
    def save(self, name):
        self.vignette()
        out = self.im.resize((W, H), Image.LANCZOS).convert('RGB')
        out.save(f'{OUT}/{name}.webp', 'WEBP', quality=82, method=6)
        out.resize((240, 120), Image.LANCZOS).save(f'{OUT}/{name}-t.webp', 'WEBP', quality=78, method=6)
        print('scene', name)


ROBES = {'brown': (25, .45, .45), 'cream': (40, .25, .85), 'blue': (215, .45, .55), 'red': (5, .6, .55), 'green': (110, .35, .45),
         'purple': (275, .4, .45), 'white': (40, .06, .93), 'gold': (43, .7, .8), 'gray': (210, .08, .55), 'black': (230, .2, .2),
         'rainbow': None}

# Skin tones of the ancient Near East and Mediterranean (base mid-tone of the face).
TONES = {'levant': (172, 112, 72), 'levant2': (150, 96, 62), 'levant3': (190, 130, 88), 'egypt': (140, 88, 56),
         'cush': (92, 58, 38), 'persia': (178, 120, 80), 'greek': (200, 148, 108), 'roman': (206, 156, 116)}
_skin_cache = {}
def skin_recolor(img, kind, tone):
    """Shift the sprite's skin to a region-appropriate tone (keeping its shading) and give
    light-skinned sprites dark hair, as most people of the ancient Near East had."""
    key = (id(img), kind, tone)
    tr, tg, tb = TONES.get(tone, TONES['levant'])
    th, ts, tv = colorsys.rgb_to_hsv(tr / 255, tg / 255, tb / 255)
    img = img.copy(); px = img.load()
    light = kind in ('a', 'b')
    base_v = .99 if light else .75
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a == 0: continue
            h, sat, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255); hd = h * 360
            if light and 18 <= hd <= 42 and .12 <= sat <= .45 and v > .8:          # light skin
                nv = max(0, min(1, tv * v / base_v)); nr, ng, nb = colorsys.hsv_to_rgb(th, ts, nv)
            elif light and 8 <= hd <= 30 and sat > .45 and .6 <= v <= .9:         # auburn hair -> dark brown/black
                nr, ng, nb = colorsys.hsv_to_rgb(25 / 360, .45, .16 + .18 * (v - .6) / .3)
            elif not light and 12 <= hd <= 26 and .44 <= sat <= .62 and .6 <= v <= .82:  # brown skin
                nv = max(0, min(1, tv * v / base_v)); nr, ng, nb = colorsys.hsv_to_rgb(th, ts, nv)
            else: continue
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    return img

def robe_recolor(img, robe):
    """Recolor clothing (saturated greens, blues and purples) into a robe color, keeping shading."""
    img = img.copy(); px = img.load()
    target = ROBES.get(robe)
    for y in range(img.height):
        for x in range(img.width):
            r, g, b, a = px[x, y]
            if a == 0: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            hd = h * 360
            if s > .25 and 80 <= hd <= 300:
                if target is None:
                    band = int(y / img.height * 12) % 6
                    th, ts, tv = [(0, .65, .8), (30, .7, .9), (50, .7, .95), (120, .5, .7), (210, .55, .8), (275, .45, .7)][band]
                else:
                    th, ts, tv = target
                nv = max(0, min(1, tv * (v / .62)))
                nr, ng, nb = colorsys.hsv_to_rgb(th / 360, ts, nv)
                px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255), a)
    return img

def gradient_map(img, colors, keep_dark=False):
    """Map image luminance onto a 2-color gradient (dark, light), keeping alpha."""
    c0, c1 = hexc(colors[0]), hexc(colors[1])
    g = img.convert('L')
    lo, hi = g.getextrema()
    rng = max(1, hi - lo)
    lut = [[int(c0[i] + (c1[i] - c0[i]) * max(0, min(1, (v - lo) / rng))) for v in range(256)] for i in range(3)]
    r = g.point(lut[0]); gg = g.point(lut[1]); b = g.point(lut[2])
    out = Image.merge('RGBA', (r, gg, b, img.getchannel('A')))
    if keep_dark:
        # preserve eyes/outlines that are very dark
        dark = g.point(lambda v: 255 if v < 60 else 0)
        out.paste(img, (0, 0), ImageChops.multiply(dark, img.getchannel('A')))
    return out


# =====================================================================
# Scenes
# =====================================================================
NIGHT = ('#0b1230', '#2a3566')
DUSK = ('#2b1d4a', '#f08a5d')
DAWN = ('#5b6fb5', '#ffd59e')
STORM = ('#2a2f3d', '#59617a')

def creation():
    s = Scene(None, sky=('#7ec8ff', '#d9f2ff'))
    s.rays(600, 40, '#fffbe0', 16, 900, 45, (10, 170), 4)
    s.sun(600, 120, 130)
    s.cloud(180, 110, 220, 2); s.cloud(1000, 140, 260, 4)
    s.background('grass', transparent_sky=True)
    s.sprite('treePalm', 120, 470, h=260); s.sprite('tree', 1060, 480, h=240); s.sprite('bush1', 300, 470, w=140)
    for i, (an, x, y, h) in enumerate([('giraffe', 420, 455, 80), ('elephant', 560, 470, 90), ('zebra', 700, 470, 72), ('rabbit', 820, 495, 50),
                                       ('duck', 900, 500, 44), ('owl', 980, 300, 46), ('parrot', 260, 290, 44), ('monkey', 1000, 500, 56)]):
        s.animal(an, x, y, h=h)
    s.person(500, 575, 'm', 'cheer0', 'cream', h=120); s.person(620, 575, 'f', 'cheer1', 'cream', h=116, flip=True)
    s.save('creation')

def fall():
    s = Scene(None, sky=('#e2a06a', '#ffe2b0'))
    s.background('forest', transparent_sky=True)
    s.fruit_tree(600, 520, 380)
    s.animal('snake', 690, 330, h=58, flip=True)
    s.person(450, 575, 'm', 'think', 'cream', h=125); s.person(760, 575, 'f', 'hold', 'cream', h=120, flip=True)
    s.save('fall')

def flood():
    s = Scene(None, sky=('#4a5d8a', '#9fb3d1'))
    s.cloud(200, 80, 360, 6, dark=True); s.cloud(900, 70, 420, 8, dark=True)
    s.rainbow(820, 520, 420, 130, 16)
    s.water(470, '#2f6fb8', '#7fb6ef', 10, 6)
    s.ark(560, 500, 520)
    s.dove(920, 170, 1.3)
    s.d.line(s.P(948, 168, 968, 158), fill=hexc('#2f9e44'), width=4 * S)
    s.water(530, '#2b63a8', '#79b0ea', 8, 7, 1.3)
    s.save('flood')

def babel():
    s = Scene(None, sky=('#e9925b', '#ffd7a1'))
    s.sun(980, 160, 100)
    s.background('desert', transparent_sky=True)
    s.ziggurat(600, 520, 520, 7, 56)
    s.cloud(600, 90, 300, 3, alpha=.85)
    s.crowd(150, 400, 590, 4, 80, seed=3, poses=('talk', 'show', 'idle'))
    s.crowd(820, 1100, 590, 4, 80, seed=4, poses=('think', 'talk', 'idle'))
    s.save('babel')

def abraham():
    s = Scene(None, sky=NIGHT)
    s.stars(360, 470, 2)
    s.background('pdesert', tint=('#0e1533', '#3a4a7a'), transparent_sky=True)
    s.tent(260, 540, 220, '#b7955f', '#8a6c3f')
    s.person(700, 585, 'a', 'cheer1', 'brown', h=135)
    s.glow(700, 300, 380, '#cfd8ff', 50)
    s.save('abraham')

def isaac():
    s = Scene(None, sky=DAWN)
    s.sun(260, 220, 120)
    s.mountain(600, 600, 1100, 300, '#9a7f62', '#7c654d')
    s.altar(600, 470, 170); s.wood(600, 405, 130)
    s.sprite('bush3', 900, 470, w=150); s.animal('goat', 900, 430, h=70, flip=True)
    s.person(450, 590, 'm', 'show', 'brown', h=130); s.person(760, 590, 'a', 'idle', 'cream', h=110, flip=True)
    s.rays(600, -40, '#fff4cf', 6, 700, 40, (70, 110), 4)
    s.save('isaac')

def jacob():
    s = Scene(None, sky=NIGHT)
    s.stars(240, 520, 5)
    s.glow(820, 40, 260, '#fff0c0', 180)
    s.rays(820, 20, '#fff6d8', 14, 600, 30, (40, 160), 4)
    s.ladder(560, 540, 820, 30)
    for t, flip in ((.3, False), (.55, True), (.78, False)):
        x, y = 560 + 260 * t, 540 - 510 * t
        s.glow(x + 30, y, 40, '#ffffff', 160)
        s.particle('star_06' if os.path.exists(f'{PART}/star_06.png') else 'light_01', x + 30, y, 40, '#fffbe6', .9)
    s.background('pdesert', tint=('#0b1029', '#2c3a66'), transparent_sky=True)
    s.d.rounded_rectangle(s.P(430, 548, 478, 574), radius=10 * S, fill=hexc('#7d7a73'))
    s.person(500, 588, 'a', 'idle', 'brown', h=110) if False else None
    p = skin_recolor(robe_recolor(load(f'{TOON}/Male adventurer/PNG/Poses HD/character_maleAdventurer_idle.png'), 'brown'), 'a', 'levant')
    s.paste(p, 520, 560, h=95, anchor='center', rot=90)
    s.save('jacob')

def joseph():
    s = Scene('desert')
    s.sun(1040, 120, 100)
    s.person(600, 585, 'a', 'cheer0', 'rainbow', h=150)
    s.person(320, 585, 'm', 'think', 'brown', h=120); s.person(880, 585, 'f', 'talk', 'blue', h=118, flip=True)
    s.person(1040, 590, 'm', 'idle', 'gray', h=116, flip=True)
    s.save('joseph')

def moses():
    s = Scene(None, sky=('#f2a65a', '#ffe0b0'))
    s.mountain(820, 520, 900, 280, '#b98a5e', '#9a6f48')
    s.background('desert', transparent_sky=True)
    s.sprite('bush3', 760, 520, w=170)
    s.glow(760, 430, 260, '#ffd27a', 170); s.fire(760, 470, 210, seed=4); s.fire(730, 490, 120, seed=5); s.fire(795, 490, 120, seed=6)
    s.person(430, 590, 'm', 'hurt', 'brown', h=135)
    s.d.line(s.P(480, 450, 470, 590), fill=hexc('#6d4320'), width=6 * S)
    s.save('moses')

def passover():
    s = Scene(None, sky=NIGHT)
    s.stars(160, 330, 7); s.moon(1000, 130, 90)
    s.background('pdesert', tint=('#0b1029', '#2e3c6c'), transparent_sky=True)
    for x in (230, 600, 960):
        s.d.rectangle(s.P(x - 130, 330, x + 130, 560), fill=hexc('#b89a6e'))
        s.d.rectangle(s.P(x - 150, 316, x + 150, 336), fill=hexc('#8a6c45'))
        s.d.rectangle(s.P(x - 40, 420, x + 40, 560), fill=hexc('#4a2d17'))
        s.d.rectangle(s.P(x - 52, 408, x + 52, 422), fill=hexc('#b3261e'))
        for dx in (-52, 40): s.d.rectangle(s.P(x + dx, 408, x + dx + 12, 560), fill=hexc('#b3261e'))
        s.glow(x + 90, 380, 40, '#ffd27a', 200); s.d.rectangle(s.P(x + 70, 360, x + 110, 400), fill=hexc('#ffcf6e'))
    s.save('passover')

def redsea():
    s = Scene(None, sky=('#3b5fa8', '#a8d0ff'))
    s.glow(600, 120, 260, '#ffffff', 90)
    for x0, x1, flip in ((0, 470, 1), (730, W, -1)):
        s.hill([(x0, H), (x0, 150), (x1, 190 if flip == 1 else 150), (x1, H)] if flip == 1 else [(x0, H), (x0, 150), (x1, 150), (x1, H)], '#2f6fb8')
        for k in range(8):
            yy = 170 + k * 50
            s.d.arc(s.P(x0 + 10, yy, x1 - 10, yy + 30), 200, 340, fill=hexc('#7fb6ef', 150), width=4 * S)
    s.hill([(470, H), (500, 380), (700, 380), (730, H)], '#e6cf9c')
    s.crowd(500, 700, 470, 4, 60, seed=5, back=True)
    s.crowd(480, 720, 560, 5, 80, seed=6, back=True)
    s.person(600, 600, 'm', 'back', 'brown', h=120)
    s.save('redsea')

def sinai():
    s = Scene(None, sky=STORM)
    s.mountain(600, 600, 1200, 460, '#6e6255', '#564b41')
    s.cloud(600, 130, 520, 8, alpha=.95, dark=True)
    s.glow(600, 170, 280, '#ffe08a', 120)
    for lx in ((520, 180, 470, 260, 500, 270, 450, 360), (700, 190, 740, 260, 715, 265, 760, 340)):
        s.d.line(s.P(*lx), fill=hexc('#fff3a8'), width=5 * S, joint='curve')
    s.tablets(600, 560, 150)
    s.crowd(120, 360, 600, 3, 90, seed=7, back=True); s.crowd(840, 1100, 600, 3, 90, seed=8, back=True)
    s.save('sinai')

def jericho():
    s = Scene('castles', tint=('#c07a4a', '#ffe2b8'))
    s.wall(280, 920, 520, 240, crumble=.55, seed=9)
    s.crowd(80, 320, 600, 3, 100, seed=10, poses=('cheer0', 'cheer1'))
    s.crowd(880, 1150, 600, 3, 100, seed=11, poses=('cheer0', 'cheer1'))
    s.save('jericho')

def gideon():
    s = Scene(None, sky=NIGHT)
    s.stars(200, 340, 12); s.moon(160, 110, 70, full=False)
    s.background('pforest', tint=('#0b1029', '#26345e'), transparent_sky=True)
    for i, x in enumerate(range(120, 1120, 110)):
        s.torch_jar(x, 520 + (i % 2) * 40)
    s.person(600, 590, 'a', 'cheer0', 'brown', h=130)
    s.save('gideon')

def ruth():
    s = Scene(None, sky=('#f2b166', '#ffe6b8'))
    s.sun(980, 200, 120)
    s.background('desert', tint=('#a4772f', '#f4dca3'), transparent_sky=True)
    s.wheat(420, 600, seed=4, density=320)
    s.person(420, 590, 'b', 'hold', 'blue', h=130); s.person(760, 590, 'm', 'talk', 'brown', h=134, flip=True)
    s.wheat(540, 610, seed=5, density=120)
    s.save('ruth')

def david():
    s = Scene('grass')
    s.mountain(200, 470, 600, 160, '#7fae6a', '#6c9658'); s.mountain(1000, 470, 600, 170, '#7fae6a', '#6c9658')
    s.ground(470, '#59a85a', '#7cc46f')
    s.person(860, 590, 'a', 'attack0', 'gray', h=330, flip=True)
    s.person(330, 590, 'a', 'attack1', 'cream', h=120)
    for i, x in enumerate((420, 440, 460)): s.d.ellipse(s.P(x, 570, x + 14, 582), fill=hexc('#9c9a92'))
    s.save('david')

def solomon():
    s = Scene('desert', tint=('#b07a3a', '#fff0c8'))
    s.glow(600, 260, 380, '#fff3c4', 150)
    s.temple(600, 560, 520, 260)
    s.cloud(380, 90, 260, 5, alpha=.8); s.cloud(860, 110, 240, 2, alpha=.8)
    s.crowd(60, 300, 600, 3, 90, seed=12, back=True); s.crowd(900, 1150, 600, 3, 90, seed=13, back=True)
    s.save('solomon')

def elijah():
    s = Scene(None, sky=('#3d2a5c', '#e8955c'))
    s.mountain(600, 560, 1300, 320, '#7a6352', '#5f4c3f')
    s.altar(600, 520, 210, 3); s.wood(600, 445, 160)
    s.fire(600, 440, 220, seed=2)
    s.rays(600, -60, '#ffd27a', 8, 600, 60, (70, 110), 5)
    s.person(360, 600, 'm', 'cheer1', 'brown', h=130)
    s.crowd(820, 1150, 600, 3, 100, seed=14, poses=('hurt', 'down', 'think'))
    s.save('elijah')

def jonah():
    s = Scene(None, sky=STORM)
    s.cloud(260, 90, 380, 6, dark=True); s.cloud(980, 100, 380, 7, dark=True)
    s.rain(70)
    s.water(330, '#1f4f8c', '#5f96d6', 16, 5)
    s.boat(250, 360, 230)
    s.animal('whale', 760, 470, h=330)
    s.water(520, '#1c4880', '#5a90cf', 10, 7, 2)
    s.save('jonah')

def furnace():
    s = Scene(None, sky=('#1d1230', '#5b2c3a'))
    s.furnace(600, 600, 560, 420)
    s.glow(600, 430, 260, '#ff9b42', 200)
    for x in (480, 560, 640, 720):
        s.fire(x + 10, 600, 160, seed=x)
    for i, x in enumerate((500, 570, 640)):
        s.person(x, 595, 'm' if i != 1 else 'a', 'cheer0', 'white', h=112)
    s.person(720, 595, 'a', 'idle', 'white', h=118, alpha=.6)
    s.glow(720, 520, 90, '#ffffff', 170)
    s.save('furnace')

def daniel():
    s = Scene(None, sky=('#1c1a2e', '#3a3552'))
    s.d.rectangle(s.P(0, 0, W, H), fill=hexc('#2b2638'))
    s.rays(600, -40, '#fff3cf', 5, 700, 55, (75, 105), 5)
    s.glow(600, 260, 300, '#fff1c1', 90)
    s.ground(500, '#3e3646')
    s.person(600, 590, 'm', 'cheer1', 'purple', h=130)
    s.lion(330, 500, 130); s.lion(880, 510, 130, flip=True); s.lion(1060, 470, 100, flip=True)
    s.save('daniel')

def esther():
    s = Scene('castles', tint=('#5e3f8a', '#f1d7ff'))
    s.d.rectangle(s.P(250, 230, 950, 600), fill=hexc('#efe0c6'))
    for i in range(6):
        cx = 280 + i * 128
        s.d.rectangle(s.P(cx, 240, cx + 28, 600), fill=hexc('#d7c3a1'))
    s.d.rectangle(s.P(470, 320, 730, 600), fill=hexc('#7a2e3b'))
    s.person(600, 590, 'b', 'show', 'purple', h=150)
    s.crown(600, 432, 22)
    s.person(360, 590, 'm', 'hurt', 'gold', h=120); s.person(860, 590, 'm', 'idle', 'red', h=130, flip=True)
    s.crown(858, 452, 18)
    s.save('esther')

def nehemiah():
    s = Scene('desert')
    s.wall(0, 1200, 470, 220, color='#d8c49a', seed=15)
    s.d.rectangle(s.P(520, 250, 680, 470), fill=hexc('#6b4a26'))
    s.crowd(60, 1150, 600, 7, 110, seed=16, poses=('hold', 'cheer0', 'interact', 'talk'))
    s.save('nehemiah')

def birth():
    s = Scene(None, sky=NIGHT)
    s.stars(260, 400, 20)
    s.big_star(860, 90, 20)
    s.rays(860, 90, '#fff3c4', 3, 520, 40, (110, 130), 5)
    s.background('pdesert', tint=('#0c1430', '#33427a'), transparent_sky=True)
    s.stable(560, 590, 520, 330)
    s.glow(560, 520, 160, '#ffdc8a', 170)
    s.manger(560, 590, 130)
    s.person(420, 595, 'b', 'down', 'blue', h=100)
    s.person(700, 595, 'm', 'idle', 'brown', h=125, flip=True)
    s.animal('cow', 330, 520, h=62); s.animal('goat', 800, 540, h=54, flip=True)
    s.save('birth')

def baptism():
    s = Scene('grass')
    s.rays(600, -40, '#fffbe6', 9, 700, 55, (60, 120), 4)
    s.glow(600, 60, 240, '#ffffff', 170)
    s.dove(600, 160, 1.6)
    s.water(470, '#4aa3d9', '#9fd3f5', 6, 4)
    s.person(560, 590, 'a', 'idle', 'brown', h=125, alpha=1); s.person(660, 590, 'm', 'show', 'white', h=128, flip=True)
    s.water(560, '#3f96cf', '#9fd3f5', 5, 5, 1)
    s.save('baptism')

def sermon():
    s = Scene('grass')
    s.cloud(260, 100, 260, 1); s.cloud(980, 80, 260, 3)
    s.hill([(250, 600), (600, 300), (950, 600)], '#5fb35f')
    s.person(600, 330, 'a', 'show', 'white', h=100)
    s.glow(600, 280, 90, '#fff8dc', 90)
    s.crowd(80, 1140, 520, 9, 90, seed=17, back=True)
    s.crowd(40, 1180, 610, 8, 110, seed=18, back=True)
    s.save('sermon')

def miracles():
    s = Scene(None, sky=('#4b7fc7', '#bfe3ff'))
    s.cloud(300, 100, 280, 2)
    s.water(330, '#2f76bf', '#86c1f2', 10, 5)
    s.boat(300, 380, 260)
    s.person(760, 330, 'a', 'show', 'white', h=110)
    s.glow(760, 280, 100, '#fff6d0', 90)
    s.d.rounded_rectangle(s.P(0, 450, W, H), radius=0, fill=hexc('#e8d6a8'))
    for i, x in enumerate((420, 480, 540, 600, 660)): s.bread(x, 540, 30)
    s.fish(760, 525, 46, 'fish_blue_outline'); s.fish(830, 535, 46, 'fish_brown_outline', flip=True)
    s.d.ellipse(s.P(360, 545, 900, 575), outline=hexc('#a8803e'), width=6 * S)
    s.save('miracles')

def prodigal():
    s = Scene('grass')
    s.sun(1050, 120, 100)
    s.sprite('house1', 1000, 470, h=260)
    s.person(760, 590, 'm', 'run1', 'purple', h=130, flip=True)
    s.person(380, 590, 'a', 'down', 'brown', h=110)
    s.glow(560, 500, 260, '#fff2c4', 70)
    s.save('prodigal')

def lazarus():
    s = Scene('desert', tint=('#8a6c4a', '#fff1d6'))
    s.tomb(720, 600, 460, 320, open_=True, light=True)
    s.person(660, 600, 'a', 'idle', 'white', h=120)
    s.person(300, 600, 'f', 'cheer1', 'blue', h=120); s.person(420, 600, 'b', 'cheer0', 'red', h=118)
    s.save('lazarus')

def lastsupper():
    s = Scene(None, sky=('#2b1b12', '#5b3a22'))
    s.d.rectangle(s.P(0, 0, W, H), fill=hexc('#3a2618'))
    for x in (200, 1000):
        s.d.rectangle(s.P(x - 60, 80, x + 60, 260), fill=hexc('#1b2546')); s.d.ellipse(s.P(x - 60, 40, x + 60, 120), fill=hexc('#1b2546'))
    for x in (380, 820): s.glow(x, 200, 110, '#ffc46b', 160)
    r = random.Random(3)
    xs = [150, 240, 330, 420, 510, 690, 780, 870, 960, 1050]
    for i, x in enumerate(xs):
        s.person(x, 470, r.choice('mab'), r.choice(['talk', 'idle', 'think', 'show']), r.choice(['brown', 'cream', 'blue', 'red', 'green']), h=118, flip=x > 600)
    s.person(600, 470, 'm', 'show', 'white', h=126)
    s.glow(600, 380, 110, '#fff2c4', 110)
    s.table(600, 500, 1050)
    for x in (300, 520, 760, 940): s.bread(x, 468, 22)
    s.cup(600, 470, 30)
    s.save('lastsupper')

def cross():
    s = Scene(None, sky=('#1d1533', '#c4553f'))
    s.sun(600, 520, 220, glow=True)
    s.cloud(220, 130, 380, 8, dark=True, alpha=.8); s.cloud(1000, 110, 420, 6, dark=True, alpha=.8)
    s.hill([(0, H), (0, 470), (380, 430), (600, 330), (820, 430), (W, 470), (W, H)], '#20140f')
    s.cross(600, 350, 290)
    s.cross(420, 435, 210); s.cross(780, 435, 210)
    s.save('cross')

def resurrection():
    s = Scene(None, sky=('#ffb27a', '#fff0c8'))
    s.sun(300, 430, 160)
    s.rays(300, 430, '#fff6d8', 20, 1000, 40, (180, 360), 3)
    s.background('grass', transparent_sky=True)
    s.tomb(760, 600, 480, 330, open_=True, light=True)
    s.person(400, 600, 'f', 'cheer0', 'blue', h=120)
    s.sprite('flower', 0, 0) if False else None
    s.save('resurrection')

def pentecost():
    s = Scene(None, sky=('#2b2548', '#6c4d88'))
    s.crowd_tones = ['levant', 'levant2', 'egypt', 'cush', 'persia', 'greek', 'roman', 'levant3']
    s.d.rectangle(s.P(0, 260, W, H), fill=hexc('#c8a87a'))
    s.d.rectangle(s.P(0, 240, W, 270), fill=hexc('#8a6c45'))
    s.rays(600, -100, '#fff0c0', 10, 900, 35, (55, 125), 4)
    r = random.Random(4)
    xs = list(range(110, 1120, 110))
    for i, x in enumerate(xs):
        y = 560 + (i % 2) * 30
        s.person(x, y, r.choice('mfab'), r.choice(['cheer0', 'cheer1']), r.choice(['brown', 'cream', 'blue', 'red', 'green', 'purple']), h=112)
        s.fire(x, y - 132, 42, seed=i)
    s.save('pentecost')

def paul():
    s = Scene(None, sky=('#3b2a55', '#d9875a'))
    s.background('desert', tint=('#2e2236', '#a57a62'), transparent_sky=True)
    s.glow(820, 40, 300, '#ffffff', 230)
    s.rays(820, 20, '#fffbe6', 9, 760, 38, (105, 165), 3)
    s.d.polygon(s.P(380, 600, 820, 600, 640, 420, 560, 420), fill=hexc('#d9be86'))
    s.person(560, 600, 'a', 'fallDown', 'red', h=130)
    s.person(300, 600, 'm', 'hurt', 'gray', h=120); s.person(900, 600, 'a', 'down', 'gray', h=110, flip=True)
    s.save('paul')

def journeys():
    s = Scene(None, sky=('#3a7ec9', '#c6e6ff'))
    s.crowd_tones = ['levant', 'levant2', 'egypt', 'cush', 'persia', 'greek', 'roman', 'levant3']
    s.sun(1020, 130, 110); s.cloud(260, 120, 300, 4)
    s.sprite('castleSmall', 120, 400, h=150); s.sprite('treePalm', 230, 400, h=150)
    s.water(380, '#2b6cb3', '#7fb6ef', 10, 5)
    s.ship(620, 460, 460)
    s.dove(980, 260, 1.0, flip=True)
    s.water(520, '#245ea0', '#79b0ea', 8, 6, 1.5)
    s.save('journeys')

def newcreation():
    s = Scene(None, sky=('#ffcf8a', '#fff6e0'))
    s.crowd_tones = ['levant', 'levant2', 'egypt', 'cush', 'persia', 'greek', 'roman', 'levant3']
    s.rays(600, 300, '#fffbe6', 24, 1000, 35, (0, 360), 3)
    s.city(600, 380, 560, 210)
    s.background('grass', transparent_sky=True)
    s.hill([(560, 380), (640, 380), (760, H), (440, H)], '#7fc9f2')
    s.tree_of_life(330, 560, 360); s.tree_of_life(880, 560, 360)
    s.crowd(80, 260, 600, 2, 100, seed=21, poses=('cheer0', 'cheer1')); s.crowd(960, 1160, 600, 2, 100, seed=22, poses=('cheer0', 'cheer1'))
    s.animal('rabbit', 520, 560, h=44); s.animal('bear', 690, 560, h=56, flip=True)
    s.save('newcreation')

def samson():
    s = Scene(None, sky=('#2a1d3a', '#7a4a3a'))
    s.d.rectangle(s.P(0, 0, W, H), fill=hexc('#3b2a2a'))
    for x in (440, 760):
        s.d.rectangle(s.P(x - 34, 120, x + 34, 600), fill=hexc('#c9b089')); s.d.rectangle(s.P(x - 46, 100, x + 46, 130), fill=hexc('#a8916a'))
    s.d.rectangle(s.P(300, 70, 900, 110), fill=hexc('#a8916a'))
    for x, r in ((470, -8), (730, 8)): s.d.line(s.P(x, 150, x + r * 6, 210), fill=hexc('#2a1d14'), width=5 * S)
    s.glow(600, 330, 160, '#ffd27a', 90)
    s.person(600, 600, 'a', 'shove', 'brown', h=170)
    s.crowd(40, 330, 600, 3, 100, seed=31, poses=('cheer0', 'talk')); s.crowd(870, 1170, 600, 3, 100, seed=32, poses=('cheer1', 'talk'))
    s.vignette(120); s.save('samson')

def samuel():
    s = Scene(None, sky=('#0b1230', '#2c3a70'))
    s.stars(160, 380, seed=9); s.moon(1040, 110, 70)
    s.ground(500, '#2b3350', '#3b456a')
    s.tent(600, 520, 520, '#8a7a5c', '#6a5c42')
    s.torch_jar(700, 500)
    s.glow(600, 300, 140, '#fff2c4', 110)
    s.person(560, 560, 'a', 'think', 'cream', h=96)
    s.person(860, 560, 'm', 'idle', 'brown', h=125, flip=True)
    s.save('samuel')

def naaman():
    s = Scene('desert', tint=('#9a7a4a', '#fff1d6'))
    s.water(430, '#3f8fcf', '#9fd3f5', 6, 3)
    s.person(560, 560, 'a', 'cheer1', 'white', h=120)
    s.water(520, '#3a86c4', '#9fd3f5', 5, 4, 1)
    s.animal('horse', 960, 470, h=120, flip=True)
    s.person(880, 600, 'm', 'show', 'brown', h=125, flip=True)
    s.person(200, 600, 'a', 'idle', 'cream', h=120)
    s.glow(560, 470, 90, '#ffffff', 90)
    s.save('naaman')

def job():
    s = Scene('desert', tint=('#5a4a3a', '#c8b89a'))
    s.cloud(300, 90, 360, 4, dark=True); s.cloud(820, 70, 380, 6, dark=True)
    s.rays(860, -40, '#fff6d6', 7, 700, 60, (95, 140), 5)
    s.glow(860, 80, 160, '#ffffff', 130)
    s.person(480, 600, 'a', 'down', 'gray', h=110)
    s.crowd(120, 320, 600, 3, 105, seed=41, poses=('talk', 'think'))
    s.save('job')

def temple12():
    s = Scene('desert', tint=('#b07a3a', '#fff0c8'))
    s.temple(600, 560, 640, 300)
    s.person(600, 600, 'b', 'talk', 'white', h=92)
    s.glow(600, 520, 80, '#fff7d6', 80)
    for i, x in enumerate((360, 450, 750, 840)): s.person(x, 600, 'm', 'think' if i % 2 else 'idle', 'cream' if i % 2 else 'blue', h=125, flip=x > 600)
    s.save('temple12')

def wedding():
    s = Scene(None, sky=('#ffcf8a', '#ff9b6a'))
    s.d.rectangle(s.P(0, 380, W, H), fill=hexc('#e8c79a'))
    s.table(600, 470, 760)
    for x in (380, 520, 680, 820): s.cup(x, 455, 22)
    for x in (140, 200, 1000, 1060): s.d.rounded_rectangle(s.P(x - 26, 500, x + 26, 590), radius=14 * S, fill=hexc('#b98a5a')); s.d.ellipse(s.P(x - 22, 494, x + 22, 510), fill=hexc('#7a1f3d'))
    s.crowd(260, 940, 600, 6, 105, seed=51, poses=('cheer0', 'cheer1', 'talk'))
    s.glow(600, 300, 200, '#fff3c4', 80)
    s.save('wedding')

def samaritan():
    s = Scene('desert', tint=('#a87a4a', '#ffe6c4'))
    s.d.polygon([(int(x * S), int(y * S)) for x, y in ((520, 600), (700, 600), (640, 430), (590, 430))], fill=hexc('#d9b98a'))
    s.person(520, 600, 'm', 'down', 'gray', h=110)
    s.person(660, 600, 'a', 'interact', 'red', h=120, flip=True)
    s.animal('horse', 900, 520, h=90, flip=True, tint=('#5a3a20', '#b98a5a'))
    s.person(180, 600, 'm', 'back', 'white', h=110, alpha=.7)
    s.save('samaritan')

def zacchaeus():
    s = Scene('grass')
    s.fruit_tree(820, 600, 400)
    s.person(840, 360, 'a', 'climb0', 'purple', h=80)
    s.person(560, 600, 'a', 'show', 'white', h=125, flip=True)
    s.glow(560, 520, 80, '#fff6d0', 80)
    s.crowd(80, 460, 600, 4, 110, seed=61)
    s.save('zacchaeus')

def palmsunday():
    s = Scene('desert', tint=('#c58f4a', '#fff0c8'))
    s.city(600, 430, 700, 210)
    for x in (120, 1080): s.sprite('treePalm', x, 600, h=300)
    s.animal('horse', 600, 540, h=100, tint=('#6a6a6a', '#c8c8c8'))
    s.person(600, 520, 'a', 'cheer0', 'white', h=90)
    s.crowd(150, 460, 600, 4, 105, seed=71, poses=('cheer0', 'cheer1')); s.crowd(740, 1060, 600, 4, 105, seed=72, poses=('cheer0', 'cheer1'))
    for x in (220, 330, 860, 970): s.particle('leaf_01' if os.path.exists(f'{PART}/leaf_01.png') else 'star_01', x, 420, 40, '#4caf50', .9)
    s.save('palmsunday')

def ascension():
    s = Scene('grass')
    s.rays(600, 120, '#fffbe6', 14, 700, 55)
    s.glow(600, 170, 220, '#ffffff', 170)
    s.cloud(600, 250, 300, 3, alpha=.95)
    s.person(600, 230, 'a', 'cheer1', 'white', h=100)
    s.hill([(0, 600), (600, 440), (1200, 600)], '#5fb35f')
    s.crowd(200, 1000, 600, 8, 100, seed=81, back=True)
    s.save('ascension')

def philip():
    s = Scene('desert', tint=('#c99a5a', '#fff2d6'))
    s.water(560, '#4aa3d9', '#9fd3f5', 4, 3)
    s.animal('horse', 780, 470, h=110, flip=True, tint=('#3a2a1a', '#8a6a4a'))
    s.d.rounded_rectangle(s.P(560, 430, 720, 500), radius=12 * S, fill=hexc('#8a5a2a'))
    for x in (590, 690): s.d.ellipse(s.P(x - 26, 478, x + 26, 530), outline=hexc('#3a2a1a'), width=6 * S)
    s.person(640, 440, 'm', 'think', 'purple', h=90, tone='cush')
    s.person(420, 600, 'a', 'show', 'cream', h=120)
    s.save('philip')

def prison():
    s = Scene(None, sky=('#0d1124', '#252c4a'))
    s.d.rectangle(s.P(0, 0, W, H), fill=hexc('#2a2f45'))
    for x in range(140, 1100, 90): s.d.rectangle(s.P(x, 120, x + 14, 600), fill=hexc('#555c78'))
    s.d.rectangle(s.P(520, 100, 760, 600), fill=hexc('#3a4060'))
    s.glow(640, 340, 240, '#fff7d6', 190)
    s.rays(640, 300, '#fffbe6', 12, 500, 50)
    s.person(560, 600, 'a', 'walk0', 'brown', h=120)
    s.person(700, 580, 'b', 'show', 'white', h=150, alpha=.9)
    s.d.line(s.P(470, 560, 520, 600), fill=hexc('#9a9a9a'), width=6 * S)
    s.save('prison')

ALL = [creation, fall, flood, babel, abraham, isaac, jacob, joseph, moses, passover, redsea, sinai, jericho, gideon, ruth, david,
       solomon, elijah, jonah, furnace, daniel, esther, nehemiah, birth, baptism, sermon, miracles, prodigal, lazarus, lastsupper,
       cross, resurrection, pentecost, paul, journeys, newcreation,
       samson, samuel, naaman, job, temple12, wedding, samaritan, zacchaeus, palmsunday, ascension, philip, prison]
if __name__ == '__main__':
    for fn in ALL:
        if not ONLY or fn.__name__ in ONLY:
            fn()
