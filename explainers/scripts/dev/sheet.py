"""Contact sheet of rendered stills: python scripts/dev/sheet.py <out.png> <dir> <frames,comma> [cols]"""
import sys
from PIL import Image, ImageDraw
out, d, fr = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(',')]
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 6
ims = [Image.open(f'{d}/f{f}.png').resize((360, 640)) for f in fr]
rows = (len(ims) + cols - 1) // cols
W = Image.new('RGB', (370 * cols, 660 * rows), 'white')
dr = ImageDraw.Draw(W)
for i, im in enumerate(ims):
    x, y = (i % cols) * 370, (i // cols) * 660
    W.paste(im, (x, y)); dr.text((x + 5, y + 644), f'f{fr[i]}', fill='black')
W.save(out)
