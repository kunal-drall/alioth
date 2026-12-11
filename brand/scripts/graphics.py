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


def rise(w, h, cx, horizon_top, star_y, star_r):
    """The logo's scene, large: Alioth rising over a lit horizon (a planet's edge), fading out to the left."""
    R = 900
    return f'''<svg class="rise" viewBox="0 0 {w} {h}" width="{w}" height="{h}">
<defs><radialGradient id="rHalo"><stop offset="0" stop-color="#BFD0FF" stop-opacity=".75"/><stop offset=".35" stop-color="#3D5BFF" stop-opacity=".35"/><stop offset="1" stop-color="#3D5BFF" stop-opacity="0"/></radialGradient>
<radialGradient id="rGlow"><stop offset="0" stop-color="#3D5BFF" stop-opacity=".8"/><stop offset=".6" stop-color="#8B5CFF" stop-opacity=".22"/><stop offset="1" stop-color="#8B5CFF" stop-opacity="0"/></radialGradient>
<linearGradient id="rRim" x1="0" x2="{w}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#BFD0FF" stop-opacity="0"/><stop offset=".45" stop-color="#BFD0FF" stop-opacity=".95"/><stop offset="1" stop-color="#BFD0FF" stop-opacity=".6"/></linearGradient>
<linearGradient id="rFade" x1="0" x2="{w}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#0B0B2A" stop-opacity="0"/><stop offset=".4" stop-color="#0B0B2A"/></linearGradient></defs>
<ellipse cx="{cx}" cy="{horizon_top + 10}" rx="{w * .55:.0f}" ry="{h * .2:.0f}" fill="url(#rGlow)"/>
<circle cx="{cx}" cy="{horizon_top + R}" r="{R}" fill="url(#rFade)" stroke="url(#rRim)" stroke-width="2.5"/>
<circle cx="{cx}" cy="{star_y}" r="{star_r * 1.6:.0f}" fill="url(#rHalo)"/>
<path transform="translate({cx} {star_y}) scale({star_r / 100})" d="{SPARK}" fill="#FFFFFF"/>
</svg>'''


BASE = '''
*{box-sizing:border-box}html,body{margin:0}
body{width:%(w)dpx;height:%(h)dpx;overflow:hidden;position:relative;color:#F5F6FF;font-family:Geist,sans-serif;
background:radial-gradient(60%% 80%% at 72%% 30%%,rgba(61,91,255,.42),transparent 70%%),
radial-gradient(40%% 60%% at 95%% 85%%,rgba(139,92,255,.28),transparent 70%%),#0A0A23}
.sf{position:absolute;inset:0;fill:#BFD0FF}
.rise{position:absolute;right:0;top:0}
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


# Feature graphic: wordmark and the promise, the rising star on the right.
fg = page('feature.html', 1200, 600, '''
.logo{left:84px;top:76px}
.head{position:absolute;left:80px;top:208px;font-size:84px}
.sub{position:absolute;left:84px;bottom:76px;margin:0;font:400 24px/1.4 Geist,sans-serif;color:#9497C2;max-width:560px}
''', f'''{rise(560, 600, 330, 455, 215, 125)}<div class="logo">{MARK}<span>Alioth</span></div>
<h1 class="disp head">Check it.<br>Practice it.<br><span class="dim">Then maybe buy it.</span></h1>
<p class="sub">Crypto investing for beginners, made for Seeker.</p>''')

# Social preview: headline-led, like the landing hero.
og = page('og.html', 1200, 630, '''
.logo{left:72px;top:62px}
.head{position:absolute;left:68px;top:176px;font-size:104px}
.sub{position:absolute;left:72px;bottom:64px;margin:0;font:400 24px/1.4 Geist,sans-serif;color:#9497C2;max-width:760px}
''', f'''{rise(480, 630, 290, 480, 235, 120)}<div class="logo">{MARK}<span>Alioth</span></div>
<h1 class="disp head">Check it.<br>Practice it.<br><span class="dim">Then maybe buy it.</span></h1>
<p class="sub">Crypto investing for beginners, on Solana Seeker and Android.</p>''')

for p, out, w, h in [(fg, '/Volumes/T7/alioth/brand/feature-graphic-1200x600.png', 1200, 600),
                     (og, '/Volumes/T7/alioth/brand/og-image-1200x630.png', 1200, 630)]:
    im = shot(p, '_g.png', w, h, transparent=False)
    im.convert('RGB').save(out, optimize=True)
    print(out, Image.open(out).size)
