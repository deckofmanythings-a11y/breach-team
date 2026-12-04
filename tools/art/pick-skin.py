# A skin's portrait set: copy one raw render per token from tools/art/<RAW_DIR>/ into assets/<OUT_DIR>/<id>.jpg,
# cropped like the anime set (pick-anime.py) and 256x256.
# Usage: python tools/art/pick-skin.py imperial
# Hand-supplied portraits in tools/art/skins/<skin>-overrides/<id>.jpg replace the render for that id.
# Picks: tools/art/skins/<skin>-picks.json ({"id": seed}) where set, else the render with the highest seed
# (re-rolls use a higher --seed, so the newest roll wins). "exclude": [ids] falls back to the anime art in game.
import os, re, sys, json
from PIL import Image

skin = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'skins', skin + '.mjs'), encoding='utf8').read()
RAW = os.path.join(HERE, re.search(r"RAW_DIR = '([^']+)'", src).group(1))
OUT = os.path.join(HERE, '..', '..', 'assets', re.search(r"OUT_DIR = '([^']+)'", src).group(1))
pf = os.path.join(HERE, 'skins', skin + '-picks.json')
cfg = json.load(open(pf)) if os.path.exists(pf) else {}
PICKS, EXCLUDE = cfg.get('picks', {}), set(cfg.get('exclude', []))
SIZE = 256
CROP = dict(cx=0.5, cy=0.40, size=0.78)   # keep in sync with pick-anime.py / RAW_CROP in js/render/tokens.js

best = {}
for f in os.listdir(RAW):
    m = re.match(r'(.+?)__(\d+)(?:__\w+)?\.png$', f)
    if not m: continue
    i, seed = m.group(1), int(m.group(2))
    if i in EXCLUDE or (i in PICKS and PICKS[i] != seed): continue
    if i not in best or seed > best[i][0]: best[i] = (seed, f)

os.makedirs(OUT, exist_ok=True)
for i in EXCLUDE:
    p = os.path.join(OUT, i + '.jpg')
    if os.path.exists(p): os.remove(p)
for i, (seed, f) in sorted(best.items()):
    im = Image.open(os.path.join(RAW, f)).convert('RGB')
    w, h = im.size; s = CROP['size'] * w
    x0 = CROP['cx'] * w - s / 2; y0 = max(0, CROP['cy'] * h - s / 2)
    im.crop((round(x0), round(y0), round(x0 + s), round(y0 + s))).resize((SIZE, SIZE), Image.LANCZOS) \
      .save(os.path.join(OUT, i + '.jpg'), quality=88)
# Hand-supplied portraits (tools/art/skins/<skin>-overrides/<id>.jpg, already 256px token crops) win over renders.
OVR = os.path.join(HERE, 'skins', skin + '-overrides')
n_ovr = 0
if os.path.isdir(OVR):
    for f in os.listdir(OVR):
        if f.endswith('.jpg'):
            Image.open(os.path.join(OVR, f)).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS).save(os.path.join(OUT, f), quality=90); n_ovr += 1
print(len(best), 'tokens written to', os.path.normpath(OUT), f'({n_ovr} replaced by hand-supplied portraits)')
