"""Assembles the single stand-alone gramoria.html (wasm + data files + graphics inlined)."""
import base64, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, 'web')
wasm = base64.b64encode(open(os.path.join(ROOT, 'build', 'umoria.wasm'), 'rb').read()).decode()
files = {}
ddir = os.path.join(ROOT, 'umoria', 'data')
for f in sorted(os.listdir(ddir)):
    t = open(os.path.join(ddir, f), 'rb').read()
    name = f
    if f.endswith('.in'):
        name = f[:-3]
        t = t.replace(b'${umoria_version}', b'5.7.15 - gramoria')
    files['scores.dat' if f == 'scores.dat' else 'data/' + name] = t
files['LICENSE'] = open(os.path.join(ROOT, 'umoria', 'LICENSE'), 'rb').read()
data = {k: base64.b64encode(v).decode() for k, v in files.items()}
js = ('window.GRAMORIA_ASSETS=' + open(os.path.join(W, 'assets.json')).read() + ';\n'
      'window.GRAMORIA_DATA=' + json.dumps(data) + ';\n'
      'window.GRAMORIA_WASM="' + wasm + '";')
t = open(os.path.join(W, 'template.html')).read()
fonts = ''
for fam_w, fn in ((500, 'Alegreya-Medium.woff2'), (800, 'Alegreya-ExtraBold.woff2')):
    b = base64.b64encode(open(os.path.join(W, 'fonts', fn), 'rb').read()).decode()
    fonts += "@font-face{font-family:'Gramoria';font-weight:%d;src:url(data:font/woff2;base64,%s) format('woff2');}\n" % (fam_w, b)
t = t.replace('/*FONTS*/', fonts)
t = t.replace('/*DATA*/', js).replace('/*RUNTIME*/', open(os.path.join(W, 'runtime.js')).read()).replace('/*APP*/', open(os.path.join(W, 'app.js')).read())
open(os.path.join(ROOT, 'gramoria.html'), 'w').write(t)
print('gramoria.html: %.1f MB' % (len(t) / 1e6))
