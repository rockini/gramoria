"""Second batch of sheets (December 4): flavour icons, stat/status icons, character choice cards,
spell effects and the UI backgrounds. Run after runall.py with the same SHEETS / SPRITES env."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
import seg3
from seg3 import auto, save, contact, crop
from seg2 import masks
P = os.environ.get('SHEETS', '/mnt/project-files/').rstrip('/') + '/'
O = os.environ.get('SPRITES', 'build/sprites/').rstrip('/') + '/'

# 1. icon sheets with captions under each icon
for n, md in [('pozioni', 96), ('funghi', 96), ('bacchette_metallo', 96), ('Bastoni_legno', 96),
              ('anelli_amuleti_pergamena', 96), ('icone_caratteristiche', 128), ('stati', 128)]:
    save(auto(P + n + '.png'), O + n, md)

# manual fixes where a caption touched the icon or an icon was split in two
def fixcrop(sheet, box, k=7):
    a, dist, m, f, op = masks(P + sheet + '.png', k=k)
    x0, y0, x1, y1 = box
    reg = np.zeros_like(op, dtype=bool); reg[y0:y1, x0:x1] = op[y0:y1, x0:x1].astype(bool)
    seg3.DIL[0] = 4
    return crop(a, dist, f, reg)
def redo(sheet, fixes, remove=()):
    man = json.load(open(O + sheet + '/manifest.json'))
    for i, box in fixes.items():
        im, b = fixcrop(sheet, box); im.thumbnail((96, 96)); im.save(O + sheet + '/%03d.png' % i)
        man[i] = dict(file='%03d.png' % i, box=b, size=im.size)
    man = [e for j, e in enumerate(man) if j not in remove]
    json.dump(man, open(O + sheet + '/manifest.json', 'w'))
redo('Bastoni_legno', {0: [25, 15, 250, 212], 11: [680, 265, 890, 450]}, remove=(16,))
redo('anelli_amuleti_pergamena', {28: [28, 630, 195, 762]})
redo('bacchette_metallo', {23: [1360, 585, 1560, 785]})

# 2. spell effects (transparent sheets): fixed boxes above the caption banners
B = {'magie_proiettile': [[22, 14, 573, 252], [558, 31, 1080, 252], [1073, 32, 1621, 252], [1596, 18, 2172, 252],
                          [95, 358, 747, 603], [763, 358, 1407, 603], [1418, 358, 2085, 603]],
     'magie_esplosione': [[40, 0, 520, 302], [540, 0, 1085, 302], [1090, 0, 1605, 302], [1615, 0, 2140, 302],
                          [150, 350, 690, 646], [770, 350, 1390, 646], [1410, 350, 2090, 646]]}
for n, bs in B.items():
    im = Image.open(P + n + '.png').convert('RGBA'); os.makedirs(O + n, exist_ok=True); man = []
    for i, b in enumerate(bs):
        c = im.crop(b); c = c.crop(c.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox())
        c.thumbnail((256, 256)); c.save(O + n + '/%03d.png' % i); man.append(dict(file='%03d.png' % i, box=b, size=c.size))
    json.dump(man, open(O + n + '/manifest.json', 'w'))

# 3. character choice cards: regular grids on a light background, rounded corners made transparent
def cards(n, cols, rows, mintop=None):
    im = Image.open(P + n + '.png').convert('RGB'); a = np.asarray(im).astype(int)
    bg = a[3, 3]; H, W = a.shape[:2]; man = []; os.makedirs(O + n, exist_ok=True); k = 0
    for r in range(rows):
        for c in range(cols):
            x0, x1 = c * W // cols, (c + 1) * W // cols; y0, y1 = r * H // rows, (r + 1) * H // rows
            m = np.abs(a[y0:y1, x0:x1] - bg).sum(2) > 60
            ys = np.where(m.mean(1) > 0.3)[0]; xs = np.where(m.mean(0) > 0.3)[0]
            box = [x0 + xs[0], max(y0 + ys[0], (mintop[r] if mintop else 0)), x0 + xs[-1] + 1, y0 + ys[-1] + 1]
            ca = np.asarray(im.crop(box).convert('RGBA')).copy()
            mm = np.abs(ca[:, :, :3].astype(int) - bg).sum(2) < 45
            lab, _ = ndi.label(mm); corner = {lab[0, 0], lab[0, -1], lab[-1, 0], lab[-1, -1]} - {0}
            ca[np.isin(lab, list(corner)), 3] = 0
            cr = Image.fromarray(ca); cr.thumbnail((360, 480)); cr.save(O + n + '/%03d.png' % k)
            man.append(dict(file='%03d.png' % k, box=[int(v) for v in box], size=cr.size)); k += 1
    json.dump(man, open(O + n + '/manifest.json', 'w'))
cards('scelta_razza', 4, 2, mintop=[12, 454]); cards('scelta_sesso', 2, 1); cards('scelta_classe', 6, 1)

# 4. backgrounds
os.makedirs(O + 'bg', exist_ok=True)
im = np.asarray(Image.open(P + 'sfondo_popup.png').convert('RGBA')).astype(int)
d = np.sqrt(((im[:, :, :3] - np.array([21, 26, 38])) ** 2).sum(2))
cand = cv2.morphologyEx((d < 40).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)).astype(bool)
lab, _ = ndi.label(cand)
border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
outside = np.isin(lab, list(border))
im[:, :, 3] = (cv2.GaussianBlur((~outside).astype(np.float32), (5, 5), 0) * 255).astype(int)
im[0:50, 1250:, 3] = 0
Image.fromarray(im.astype(np.uint8)).save(O + 'bg/popup.png')
Image.open(P + 'sfondo_stato.png').crop((0, 0, 406, 1536)).save(O + 'bg/stato.png')
Image.open(P + 'sfondo_costruzione_personaggio.png').save(O + 'bg/costruzione.png')
for n in ['pozioni', 'funghi', 'bacchette_metallo', 'Bastoni_legno', 'anelli_amuleti_pergamena', 'icone_caratteristiche', 'stati',
          'magie_proiettile', 'magie_esplosione', 'scelta_razza', 'scelta_sesso', 'scelta_classe']:
    contact(O + n); print(n, len(json.load(open(O + n + '/manifest.json'))))
