"""Draws the golf tee image (assets/tee.png): a striped bamboo tee in side view, point left, cup right.
Drawn from scratch with PIL (no photo is copied). Run: python3 tools/assets/make_tee.py"""
from PIL import Image, ImageDraw
import math

S = 8                       # supersampling
W, H = 256 * S, 80 * S
img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
cy = H / 2

WOOD = (226, 190, 130, 255)
WOOD_LIGHT = (240, 214, 160, 255)
WOOD_DARK = (190, 150, 92, 255)
RED = (200, 16, 46, 255)
BLACK = (20, 20, 20, 255)

def half_width(x):             # x in 0..256 (units), returns half thickness in units
    if x < 0 or x > 252: return 0
    if x < 34:                 # point
        return 0.4 + 3.4 * (x / 34) ** 0.9
    if x < 192:                # shaft, very slightly thickening
        return 3.8 + 0.8 * ((x - 34) / 158)
    t = (x - 192) / 60         # flared cup: concave curve out to a wide rim
    return 4.6 + 21.0 * t ** 1.9

xs = [i * 0.5 for i in range(0, 505)]
top = [(x * S, cy - half_width(x) * S) for x in xs]
bot = [(x * S, cy + half_width(x) * S) for x in reversed(xs)]
d.polygon(top + bot, fill=WOOD)

# shading: light upper third, dark lower edge
mask = Image.new('L', (W, H), 0)
ImageDraw.Draw(mask).polygon(top + bot, fill=255)
shade = Image.new('RGBA', (W, H), (0, 0, 0, 0))
sd = ImageDraw.Draw(shade)
for x in xs:
    hw = half_width(x)
    if hw <= 0: continue
    sd.rectangle([x * S, cy - hw * S, (x + 0.5) * S, cy - hw * S + hw * S * 0.55], fill=WOOD_LIGHT)
    sd.rectangle([x * S, cy + hw * S * 0.55, (x + 0.5) * S, cy + hw * S], fill=WOOD_DARK)
img.paste(shade, (0, 0), Image.composite(shade.split()[3], Image.new('L', (W, H), 0), mask))

# stripes on the shaft: red, black, red, black, red
bands = [(56, RED), (74, BLACK), (92, RED), (110, BLACK), (128, RED), (146, BLACK)]
st = ImageDraw.Draw(img)
stripe = Image.new('RGBA', (W, H), (0, 0, 0, 0))
sd = ImageDraw.Draw(stripe)
for x0, col in bands:
    sd.rectangle([x0 * S, 0, (x0 + 9) * S, H], fill=col)
img.paste(stripe, (0, 0), Image.composite(stripe.split()[3], Image.new('L', (W, H), 0), mask))

img = img.resize((W // S, H // S), Image.LANCZOS)
img.save('assets/tee.png')
print('assets/tee.png', img.size)
