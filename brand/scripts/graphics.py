import random
from render import shot
import os
FONTS='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,600..800&family=Manrope:wght@400..800&display=swap">'
SPARK='M0 -100C12.2 -36 27.4 -16 76 0C27.4 16 12.2 36 0 100C-12.2 36 -27.4 16 -76 0C-27.4 -16 -12.2 -36 0 -100Z'
MARK=open('/Volumes/T7/alioth/brand/icon.svg').read()
def starfield(w,h,n,seed):
    random.seed(seed); out=[]
    for _ in range(n):
        out.append(f'<circle cx="{random.uniform(0,w):.0f}" cy="{random.uniform(0,h):.0f}" r="{random.choice([.8,1,1.2,1.5,1.9])}" opacity="{random.choice([.25,.35,.5,.7])}"/>')
    return f'<svg class="sf" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{"".join(out)}</svg>'
DIPPER=f'''<svg class="dipper" viewBox="-20 -40 1040 600">
<defs><radialGradient id="halo"><stop offset="0" stop-color="#FFD23F" stop-opacity=".55"/><stop offset=".35" stop-color="#FFD23F" stop-opacity=".16"/><stop offset="1" stop-color="#FFD23F" stop-opacity="0"/></radialGradient>
<filter id="glow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
<path d="M585.5 270.5L707.8 384.3L960 229.4L890.6 40L585.5 270.5L388.6 303.7L227 317.2L40 488.7" fill="none" stroke="#C9C2FF" stroke-opacity=".55" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
<g fill="#F6F4FF" filter="url(#glow)"><circle cx="585.5" cy="270.5" r="7"/><circle cx="707.8" cy="384.3" r="8.5"/><circle cx="960" cy="229.4" r="8.5"/><circle cx="890.6" cy="40" r="10.5"/><circle cx="227" cy="317.2" r="9"/><circle cx="40" cy="488.7" r="10.5"/></g>
<circle cx="388.6" cy="303.7" r="140" fill="url(#halo)"/>
<path transform="translate(388.6 303.7) scale(.92)" d="{SPARK}" fill="#FFD23F"/>
</svg>'''
BASE='''
*{box-sizing:border-box}html,body{margin:0}
body{width:%(w)dpx;height:%(h)dpx;overflow:hidden;position:relative;color:#F6F4FF;font-family:Manrope,sans-serif;
background:radial-gradient(55%% 70%% at 74%% 34%%,#241D63,transparent 72%%),#17124A}
.sf{position:absolute;inset:0;fill:#C9C2FF}
.dipper{position:absolute;overflow:visible}
.disp{font-family:"Bricolage Grotesque",sans-serif;font-weight:800;font-optical-sizing:auto;font-stretch:80%%;letter-spacing:-.012em;line-height:.9;margin:0}
.sticker{position:absolute;display:inline-block;padding:.45em .9em .5em;border-radius:999px;border:3px solid #F6F4FF;color:#17124A;
font:800 24px/1 "Bricolage Grotesque",sans-serif;font-stretch:90%%;box-shadow:0 6px 0 rgba(6,4,30,.45);white-space:nowrap}
.logo{position:absolute;display:flex;align-items:center;gap:12px}
.logo svg{width:56px;height:56px;border-radius:13px}
.logo span{font:800 40px/1 "Bricolage Grotesque",sans-serif;font-stretch:84%%;letter-spacing:-.02em}
'''
def page(name,w,h,css,body):
    html=f'<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>{BASE % dict(w=w,h=h)}{css}</style></head><body>{starfield(w,h,int(w*h/9000),w+h)}{body}</body></html>'
    p=os.path.abspath(name); open(p,'w').write(html); return p
# --- Feature graphic 1200x600: mark + wordmark + one-line tagline
fg=page('feature.html',1200,600,'''
.dipper{width:640px;right:-6px;top:36px}
.word{position:absolute;left:84px;top:178px;font-size:236px}
.tag{position:absolute;left:90px;top:418px;font:800 40px/1.1 "Bricolage Grotesque",sans-serif;font-stretch:86%;color:#C9C2FF;letter-spacing:-.01em}
.icon{position:absolute;left:90px;top:74px;width:84px;height:84px;border-radius:20px;overflow:hidden;box-shadow:0 0 0 2px rgba(201,194,255,.25)}
.icon svg{width:84px;height:84px}
.sticker{left:832px;top:452px;background:#FF7AC6;transform:rotate(-6deg)}
''',f'''{DIPPER}<div class="icon">{MARK}</div><h1 class="disp word">Alioth</h1>
<p class="tag">Check it. Practice it. Then maybe buy it.</p><span class="sticker">Made for Seeker</span>''')
# --- OG 1200x630: headline-led, like the hero
og=page('og.html',1200,630,'''
.dipper{width:610px;right:-12px;top:52px}
.logo{left:72px;top:58px}
.head{position:absolute;left:68px;top:168px;font-size:110px}
.sub{position:absolute;left:72px;bottom:62px;margin:0;font:600 24px/1.35 Manrope,sans-serif;color:#C9C2FF;max-width:760px}
.sticker{right:76px;bottom:62px;background:#48E5A4;transform:rotate(5deg)}
''',f'''{DIPPER}<div class="logo">{MARK}<span>Alioth</span></div>
<h1 class="disp head">Check it.<br>Practice it.<br>Then maybe buy it.</h1>
<p class="sub">Crypto investing for beginners, on Solana Seeker and Android.</p>
<span class="sticker">Practice fees on us</span>''')
from PIL import Image
for p,out,w,h in [(fg,'/Volumes/T7/alioth/brand/feature-graphic-1200x600.png',1200,600),(og,'/Volumes/T7/alioth/brand/og-image-1200x630.png',1200,630)]:
    im=shot(p,'_g.png',w,h,transparent=False)
    im.convert('RGB').save(out,optimize=True); print(out, Image.open(out).size)
