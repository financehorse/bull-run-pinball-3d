"""Draws the app icon: four candlesticks climbing past a chrome ball."""
from PIL import Image, ImageDraw, ImageFilter
S = 1024
im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
d.rounded_rectangle((24, 24, S - 24, S - 24), 190, fill=(9, 24, 30, 255), outline=(255, 190, 61, 255), width=26)
G, R = (22, 217, 138, 255), (255, 63, 85, 255)
for x, top, bot, c in [(200, 600, 800, G), (380, 520, 690, R), (560, 330, 610, G), (740, 170, 470, G)]:
    d.rectangle((x + 46, top - 70, x + 62, bot + 70), fill=c); d.rectangle((x, top, x + 108, bot), fill=c)
ball = Image.new('RGBA', (S, S), (0, 0, 0, 0)); b = ImageDraw.Draw(ball)
cx, cy, r = 690, 740, 165
for i in range(r, 0, -1):
    t = 1 - i / r; v = int(95 + 160 * t ** 0.8); o = int(t * 46)
    b.ellipse((cx - i - o, cy - i - o, cx + i - o, cy + i - o), fill=(v, min(255, v + 6), min(255, v + 10), 255))
sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(sh).ellipse((cx - r - 14, cy - r + 6, cx + r + 14, cy + r + 34), fill=(0, 0, 0, 190))
im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(16))); im.alpha_composite(ball)
im.resize((512, 512), Image.LANCZOS).save('build/icon.png')
im.save('build/icon.ico', sizes=[(n, n) for n in (16, 24, 32, 48, 64, 128, 256)])
