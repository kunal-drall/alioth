import math
from mark import rot, sparkle_d, ORDER, MAG
def geometry(size, theta=-12, max_r=None, fit=None, rv=.23, rh=.17, sw=.026, dot=.036, ref_fit=.78):
    R=rot(math.radians(theta))
    xs=[p[0] for p in R.values()]; ys=[p[1] for p in R.values()]
    bw=max(xs)-min(xs); bh=max(ys)-min(ys)
    bcx=(min(xs)+max(xs))/2; bcy=(min(ys)+max(ys))/2
    if fit is not None:
        k=fit/ref_fit; s=size*fit/max(bw,bh)
    else:
        # scale so that every star (plus dot radius) and sparkle tip sits within max_r*size of center
        s=1.0
        for _ in range(60):
            k=(s*max(bw,bh)/size)/ref_fit
            far=0
            for n,(x,y) in R.items():
                d=math.hypot((x-bcx)*s,(y-bcy)*s)
                if n=='Alioth':
                    d=max(math.hypot((x-bcx)*s,(y-bcy)*s-rv*k*size), math.hypot((x-bcx)*s,(y-bcy)*s+rv*k*size),
                          math.hypot((x-bcx)*s-rh*k*size,(y-bcy)*s), math.hypot((x-bcx)*s+rh*k*size,(y-bcy)*s))
                else: d+=dot*k*size+sw*k*size/2
                far=max(far,d)
            s*= (max_r*size)/far
        k=(s*max(bw,bh)/size)/ref_fit
    T={n:(size/2+(x-bcx)*s, size/2+(y-bcy)*s) for n,(x,y) in R.items()}
    return T, dict(rv=rv*k*size, rh=rh*k*size, sw=sw*k*size, dot=dot*k*size)
# Night sky palette (keep in step with app/src/global.css and landing/styles.css).
NIGHT, ROYAL, VIOLET, ICE = '#0A0A23', '#3D5BFF', '#8B5CFF', '#BFD0FF'

def svg(size, T, g, bg=None, bgfill=None, line=ICE, line_op=.55, dotc='#FFFFFF', spark='#FFFFFF', halo=True, rounded=None, extra_defs=''):
    o=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">','<defs>']
    if halo: o.append(f'<radialGradient id="aliothHalo"><stop offset="0" stop-color="{ICE}" stop-opacity=".7"/><stop offset=".35" stop-color="{ROYAL}" stop-opacity=".32"/><stop offset="1" stop-color="{ROYAL}" stop-opacity="0"/></radialGradient>')
    o.append(extra_defs+'</defs>')
    if bg:
        rx=f' rx="{rounded}"' if rounded else ''
        o.append(f'<rect width="{size}" height="{size}"{rx} fill="{bgfill or bg}"/>')
    d="M"+"L".join(f"{T[n][0]:.1f},{T[n][1]:.1f}" for n in ORDER)
    o.append(f'<path d="{d}" fill="none" stroke="{line}" stroke-opacity="{line_op}" stroke-width="{g["sw"]:.1f}" stroke-linejoin="round" stroke-linecap="round"/>')
    for n,(x,y) in T.items():
        if n=='Alioth': continue
        r=g['dot']*(1.0 if MAG[n]<2.0 else 0.85 if MAG[n]<3 else 0.66)
        o.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="{dotc}"/>')
    ax,ay=T['Alioth']
    if halo: o.append(f'<circle cx="{ax:.1f}" cy="{ay:.1f}" r="{g["rv"]*1.7:.1f}" fill="url(#aliothHalo)"/>')
    o.append(f'<path d="{sparkle_d(ax,ay,g["rv"],g["rh"])}" fill="{spark}"/>')
    o.append('</svg>')
    return "\n".join(o)
SKYGRAD=f'<radialGradient id="skyGlow" cx="36%" cy="40%" r="85%"><stop offset="0" stop-color="#2A2F9C"/><stop offset=".45" stop-color="#16164A"/><stop offset="1" stop-color="{NIGHT}"/></radialGradient>'
def icon(size=1024):
    T,g=geometry(size,fit=.78)
    return svg(size,T,g,bg=NIGHT,bgfill='url(#skyGlow)',extra_defs=SKYGRAD)
def favicon(size=64):
    T,g=geometry(size,fit=.80,rv=.27,rh=.2,sw=.042,dot=.052)
    return svg(size,T,g,bg=NIGHT,rounded=size*0.22,line_op=.75,halo=False)
def fg(size=1024):
    T,g=geometry(size,max_r=.30)
    return svg(size,T,g)
def bgimg(size=1024):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}"><defs>{SKYGRAD}</defs><rect width="{size}" height="{size}" fill="url(#skyGlow)"/></svg>'
def mono(size=1024):
    T,g=geometry(size,max_r=.30)
    return svg(size,T,g,line='#FFFFFF',line_op=.6,dotc='#FFFFFF',spark='#FFFFFF',halo=False)
def splash(size=1024):
    T,g=geometry(size,fit=.80)
    return svg(size,T,g,line='#FFFFFF',line_op=.5,dotc='#FFFFFF',spark='#FFFFFF',halo=False)
if __name__=='__main__':
    open('icon.svg','w').write(icon())
    open('favicon.svg','w').write(favicon())
    open('fg.svg','w').write(fg()); open('bg.svg','w').write(bgimg()); open('mono.svg','w').write(mono()); open('splash.svg','w').write(splash())
    h=['<html><body style="margin:0;background:#777;padding:16px;font:14px sans-serif;color:#fff">',
       '<div style="display:flex;gap:16px;align-items:flex-end">']
    for px in (240,96,48,32): h.append(f'<img src="icon.svg" width="{px}" style="border-radius:{px*.22}px">')
    h.append('</div><div style="display:flex;gap:16px;align-items:flex-end;margin-top:16px">')
    for px in (64,48,32,16): h.append(f'<img src="favicon.svg" width="{px}">')
    h.append('<div style="background:#fff;padding:8px;display:flex;gap:8px"><img src="favicon.svg" width="32"><img src="favicon.svg" width="16"></div>')
    h.append('</div><div style="display:flex;gap:16px;margin-top:16px;align-items:flex-start">')
    # adaptive: bg+fg with circle mask and the safe zone ring
    for shape in ('50%','22%'):
        h.append(f'<div style="position:relative;width:240px;height:240px;border-radius:{shape};overflow:hidden"><img src="bg.svg" width="352" style="position:absolute;left:-56px;top:-56px"><img src="fg.svg" width="352" style="position:absolute;left:-56px;top:-56px"></div>')
    h.append('<div style="position:relative;width:240px;height:240px;background:#333"><img src="fg.svg" width="240" style="position:absolute;inset:0"><div style="position:absolute;left:41px;top:41px;width:158px;height:158px;border:1px dashed red;border-radius:50%"></div></div>')
    h.append('<div style="width:120px;height:120px;background:#3a5;border-radius:50%;overflow:hidden;position:relative"><img src="mono.svg" width="176" style="position:absolute;left:-28px;top:-28px"></div>')
    h.append('<div style="width:200px;height:200px;background:#0A0A23;display:grid;place-items:center"><img src="splash.svg" width="120"></div>')
    h.append('</div></body></html>')
    open('final.html','w').write("\n".join(h))
