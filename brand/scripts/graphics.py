"""dApp Store feature graphic (1200x600) and social preview (1200x630), in the night-sky style.
Run after build_icons.py (it reads brand/icon.svg), from a scratch copy of this folder."""
import os
import random

from PIL import Image

from render import shot

FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&display=swap">'
SPARK = 'M0 -100C12.2 -36 27.4 -16 76 0C27.4 16 12.2 36 0 100C-12.2 36 -27.4 16 -76 0C-27.4 -16 -12.2 -36 0 -100Z'
MARK = open('/Volumes/T7/alioth/brand/icon.svg').read()


def starfield(w, h, n, seed):
    random.seed(seed)
    out = []
    for _ in range(n):
        out.append(f'<circle cx="{random.uniform(0, w):.0f}" cy="{random.uniform(0, h):.0f}" '
                   f'r="{random.choice([.6, .8, 1, 1.3])}" opacity="{random.choice([.18, .28, .4, .6])}"/>')
    return f'<svg class="sf" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{"".join(out)}</svg>'


DIPPER = f'''<svg class="dipper" viewBox="-20 -40 1040 600">
<defs><radialGradient id="halo"><stop offset="0" stop-color="#BFD0FF" stop-opacity=".75"/><stop offset=".3" stop-color="#3D5BFF" stop-opacity=".35"/><stop offset="1" stop-color="#3D5BFF" stop-opacity="0"/></radialGradient>
<filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<path d="M585.5 270.5L707.8 384.3L960 229.4L890.6 40L585.5 270.5L388.6 303.7L227 317.2L40 488.7" fill="none" stroke="#BFD0FF" stroke-opacity=".45" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
<g fill="#FFFFFF" filter="url(#glow)"><circle cx="585.5" cy="270.5" r="5.5"/><circle cx="707.8" cy="384.3" r="7"/><circle cx="960" cy="229.4" r="7"/><circle cx="890.6" cy="40" r="8.5"/><circle cx="227" cy="317.2" r="7.5"/><circle cx="40" cy="488.7" r="8.5"/></g>
<circle cx="388.6" cy="303.7" r="170" fill="url(#halo)"/>
<path transform="translate(388.6 303.7) scale(.8)" d="{SPARK}" fill="#FFFFFF"/>
</svg>'''

BASE = '''
*{box-sizing:border-box}html,body{margin:0}
body{width:%(w)dpx;height:%(h)dpx;overflow:hidden;position:relative;color:#F5F6FF;font-family:Geist,sans-serif;
background:radial-gradient(60%% 80%% at 72%% 30%%,rgba(61,91,255,.42),transparent 70%%),
radial-gradient(40%% 60%% at 95%% 85%%,rgba(139,92,255,.28),transparent 70%%),#0A0A23}
.sf{position:absolute;inset:0;fill:#BFD0FF}
.dipper{position:absolute;overflow:visible}
.disp{font-weight:600;letter-spacing:-.045em;line-height:.98;margin:0}
.dim{color:#9497C2}
.logo{position:absolute;display:flex;align-items:center;gap:14px}
.logo svg{width:52px;height:52px;border-radius:12px;box-shadow:0 0 0 1px rgba(255,255,255,.12)}
.logo span{font:600 34px/1 Geist,sans-serif;letter-spacing:-.03em}
'''


def page(name, w, h, css, body):
    html = (f'<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>{BASE % dict(w=w, h=h)}{css}</style></head>'
            f'<body>{starfield(w, h, int(w * h / 7000), w + h)}{body}</body></html>')
    p = os.path.abspath(name)
    open(p, 'w').write(html)
    return p


# Feature graphic: wordmark and the promise, constellation on the right.
fg = page('feature.html', 1200, 600, '''
.dipper{width:620px;right:-10px;top:40px}
.logo{left:84px;top:76px}
.head{position:absolute;left:80px;top:208px;font-size:84px}
.sub{position:absolute;left:84px;bottom:76px;margin:0;font:400 24px/1.4 Geist,sans-serif;color:#9497C2;max-width:560px}
''', f'''{DIPPER}<div class="logo">{MARK}<span>Alioth</span></div>
<h1 class="disp head">Check it.<br>Practice it.<br><span class="dim">Then maybe buy it.</span></h1>
<p class="sub">Crypto investing for beginners, made for Seeker.</p>''')

# Social preview: headline-led, like the landing hero.
og = page('og.html', 1200, 630, '''
.dipper{width:600px;right:-16px;top:56px}
.logo{left:72px;top:62px}
.head{position:absolute;left:68px;top:176px;font-size:104px}
.sub{position:absolute;left:72px;bottom:64px;margin:0;font:400 24px/1.4 Geist,sans-serif;color:#9497C2;max-width:760px}
''', f'''{DIPPER}<div class="logo">{MARK}<span>Alioth</span></div>
<h1 class="disp head">Check it.<br>Practice it.<br><span class="dim">Then maybe buy it.</span></h1>
<p class="sub">Crypto investing for beginners, on Solana Seeker and Android.</p>''')

for p, out, w, h in [(fg, '/Volumes/T7/alioth/brand/feature-graphic-1200x600.png', 1200, 600),
                     (og, '/Volumes/T7/alioth/brand/og-image-1200x630.png', 1200, 630)]:
    im = shot(p, '_g.png', w, h, transparent=False)
    im.convert('RGB').save(out, optimize=True)
    print(out, Image.open(out).size)
