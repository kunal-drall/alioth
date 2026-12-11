"""The Alioth mark: Alioth, the brightest star of the Big Dipper, rising over a lit horizon.

Everything is drawn in a 100-unit design box (the visible icon), then mapped to pixels with a
Box(ox, oy, s): px = ox + x * s. Android adaptive icons show only the middle 72 of 108 dp, and
launchers mask anything outside a 66 dp circle, so those layers use a smaller box.
"""
from dataclasses import dataclass

from mark import sparkle_d

# Night sky palette (keep in step with app/src/global.css and landing/styles.css).
NIGHT, ROYAL, VIOLET, ICE = '#0A0A23', '#3D5BFF', '#8B5CFF', '#BFD0FF'
GROUND = '#0B0B2A'

# The star and the horizon, in design units.
STAR_X, STAR_Y, STAR_R = 50, 38, 22          # centre and vertical radius; width is 0.76 of it
HORIZON_EDGE_Y, HORIZON_CTRL_Y = 78, 56       # the horizon curve: its height at x = -5 and x = 105, and its control point's


@dataclass
class Box:
    ox: float
    oy: float
    s: float

    def x(self, v): return self.ox + v * self.s
    def y(self, v): return self.oy + v * self.s
    def d(self, v): return v * self.s


def full(size):  # the whole canvas is the visible icon
    return Box(0, 0, size / 100)


def adaptive(size):  # the visible 72 of 108 dp, centred
    return Box(size * 18 / 108, size * 18 / 108, size * 72 / 108 / 100)


def _horizon_y(x):
    t = (x + 5) / 110
    return HORIZON_EDGE_Y - 2 * (HORIZON_EDGE_Y - HORIZON_CTRL_Y) * t * (1 - t)


def _horizon_slope(x):
    t = (x + 5) / 110
    return -2 * (HORIZON_EDGE_Y - HORIZON_CTRL_Y) * (1 - 2 * t) / 110


def horizon(b: Box, x0, x1, close_to=None):
    """The horizon from x0 to x1 as one quadratic curve (it is a parabola), optionally closed downwards."""
    y0, y1 = _horizon_y(x0), _horizon_y(x1)
    xc = (x0 + x1) / 2
    yc = y0 + _horizon_slope(x0) * (xc - x0)
    d = f'M{b.x(x0):.1f} {b.y(y0):.1f}Q{b.x(xc):.1f} {b.y(yc):.1f} {b.x(x1):.1f} {b.y(y1):.1f}'
    if close_to is not None:
        d += f'V{close_to:.1f}H{b.x(x0):.1f}Z'
    return d


def star(b: Box, cx=STAR_X, cy=STAR_Y, r=STAR_R, fill='#FFFFFF'):
    return f'<path d="{sparkle_d(b.x(cx), b.y(cy), b.d(r), b.d(r * 0.76))}" fill="{fill}"/>'


DEFS = {
    'sky': '<radialGradient id="amSky" cx="36%" cy="30%" r="90%"><stop offset="0" stop-color="#2A2F9C"/><stop offset=".5" stop-color="#16164A"/><stop offset="1" stop-color="#0A0A23"/></radialGradient>',
    'glow': f'<radialGradient id="amGlow"><stop offset="0" stop-color="{ROYAL}" stop-opacity=".85"/><stop offset=".6" stop-color="{VIOLET}" stop-opacity=".25"/><stop offset="1" stop-color="{VIOLET}" stop-opacity="0"/></radialGradient>',
    'halo': f'<radialGradient id="amHalo"><stop offset="0" stop-color="{ICE}" stop-opacity=".75"/><stop offset=".35" stop-color="{ROYAL}" stop-opacity=".35"/><stop offset="1" stop-color="{ROYAL}" stop-opacity="0"/></radialGradient>',
    'rimfade': f'<linearGradient id="amRim" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="{ICE}" stop-opacity="0"/><stop offset=".5" stop-color="{ICE}" stop-opacity=".95"/><stop offset="1" stop-color="{ICE}" stop-opacity="0"/></linearGradient>',
}


def _svg(size, body, defs=(), rounded=None, clip=False):
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">']
    d = [DEFS[k] for k in defs]
    if clip:
        d.append(f'<clipPath id="amClip"><rect width="{size}" height="{size}" rx="{rounded or 0}"/></clipPath>')
    if d:
        o.append('<defs>' + ''.join(d) + '</defs>')
    o.extend(body)
    o.append('</svg>')
    return '\n'.join(o)


def _ground(size, b: Box, rim_width=1.6):
    """The lit horizon: glow above it, dark ground below, a thin ice rim between, edge to edge."""
    # Design-x range wide enough to reach both canvas edges.
    x0, x1 = (0 - b.ox) / b.s - 1, (size - b.ox) / b.s + 1
    return [
        f'<ellipse cx="{b.x(50):.1f}" cy="{b.y(66):.1f}" rx="{b.d(52) * max(1, (x1 - x0) / 110):.1f}" ry="{b.d(18):.1f}" fill="url(#amGlow)"/>',
        f'<path d="{horizon(b, x0, x1, close_to=size + 2)}" fill="{GROUND}"/>',
        f'<path d="{horizon(b, x0, x1)}" fill="none" stroke="{ICE}" stroke-opacity=".9" stroke-width="{b.d(rim_width):.1f}"/>',
    ]


def _star_with_halo(b: Box):
    return [f'<circle cx="{b.x(STAR_X):.1f}" cy="{b.y(STAR_Y):.1f}" r="{b.d(STAR_R):.1f}" fill="url(#amHalo)"/>', star(b)]


def icon(size=1024):
    """Store and launcher icon: full bleed, the platform rounds the corners."""
    b = full(size)
    body = [f'<rect width="{size}" height="{size}" fill="url(#amSky)"/>', *_ground(size, b), *_star_with_halo(b)]
    return _svg(size, body, defs=('sky', 'glow', 'halo'))


def favicon(size=64):
    """Small sizes: rounded tile, heavier rim and a bigger star so it holds at 16 px."""
    b = full(size)
    body = [f'<g clip-path="url(#amClip)"><rect width="{size}" height="{size}" fill="{NIGHT}"/>', *_ground(size, b, rim_width=3.2), '</g>',
            star(b, cy=35, r=28)]
    return _svg(size, body, defs=('glow',), rounded=size * 0.22, clip=True)


def bgimg(size=1024):
    """Adaptive icon background layer: sky and horizon."""
    b = adaptive(size)
    return _svg(size, [f'<rect width="{size}" height="{size}" fill="url(#amSky)"/>', *_ground(size, b)], defs=('sky', 'glow'))


def fg(size=1024):
    """Adaptive icon foreground layer: the star and its halo, inside the 66 dp safe circle."""
    return _svg(size, _star_with_halo(adaptive(size)), defs=('halo',))


GLYPH_ARC = ((8, 78), (50, 58), (92, 78))  # the one-colour mark bends more than the icon's horizon, so it reads small


def glyph_arc(b: Box):
    (x0, y0), (xc, yc), (x1, y1) = GLYPH_ARC
    return f'M{b.x(x0):.1f} {b.y(y0):.1f}Q{b.x(xc):.1f} {b.y(yc):.1f} {b.x(x1):.1f} {b.y(y1):.1f}'


def _glyph(b: Box, line, spark):
    return [f'<path d="{glyph_arc(b)}" fill="none" stroke="{line}" stroke-width="{b.d(6.5):.1f}" stroke-linecap="round"/>',
            star(b, cy=34, r=27, fill=spark)]


def mono(size=1024):
    """Android 13+ themed icon: one colour, sized to the safe circle (the launcher tints it)."""
    s = size * 5.2 / 1024
    b = Box(size / 2 - 50 * s, size / 2 - 44 * s, s)
    return _svg(size, _glyph(b, '#FFFFFF', '#FFFFFF'))


def splash(size=1024):
    """Splash image on the night background: the star over a rim that fades at both ends."""
    b = Box(size * 0.1, size * 0.1, size * 0.8 / 100)
    body = [f'<ellipse cx="{b.x(50):.1f}" cy="{b.y(66):.1f}" rx="{b.d(46):.1f}" ry="{b.d(14):.1f}" fill="url(#amGlow)"/>',
            f'<path d="{horizon(b, 2, 98)}" fill="none" stroke="url(#amRim)" stroke-width="{b.d(2):.1f}" stroke-linecap="round"/>',
            *_star_with_halo(b)]
    return _svg(size, body, defs=('glow', 'halo', 'rimfade'))


def glyph_symbol(line=ICE, spark='#FFFFFF'):
    """The mark without a tile, as an SVG symbol for headers and lockups (square viewBox around the drawing)."""
    return '<symbol id="mark" viewBox="4 -2 92 92">' + ''.join(_glyph(Box(0, 0, 1), line, spark)) + '</symbol>'


if __name__ == '__main__':
    for name, fn in [('icon', icon), ('favicon', favicon), ('fg', fg), ('bg', bgimg), ('mono', mono), ('splash', splash)]:
        open(f'{name}.svg', 'w').write(fn())
    open('glyph-symbol.txt', 'w').write(glyph_symbol())
    h = ['<html><body style="margin:0;background:#777;padding:16px;font:14px sans-serif;color:#fff">',
         '<div style="display:flex;gap:16px;align-items:flex-end">']
    for px in (240, 96, 48, 32):
        h.append(f'<img src="icon.svg" width="{px}" style="border-radius:{px * .22}px">')
    h.append('</div><div style="display:flex;gap:16px;align-items:flex-end;margin-top:16px">')
    for px in (64, 48, 32, 16):
        h.append(f'<img src="favicon.svg" width="{px}">')
    h.append('<div style="background:#fff;padding:8px;display:flex;gap:8px"><img src="favicon.svg" width="32"><img src="favicon.svg" width="16"></div>')
    h.append('</div><div style="display:flex;gap:16px;margin-top:16px;align-items:flex-start">')
    for shape in ('50%', '22%'):  # adaptive: both layers, cropped to the visible 72 dp, in two mask shapes
        h.append(f'<div style="position:relative;width:240px;height:240px;border-radius:{shape};overflow:hidden"><img src="bg.svg" width="360" style="position:absolute;left:-60px;top:-60px"><img src="fg.svg" width="360" style="position:absolute;left:-60px;top:-60px"></div>')
    h.append('<div style="position:relative;width:240px;height:240px;background:#333"><img src="fg.svg" width="240" style="position:absolute;inset:0"><div style="position:absolute;left:46.7px;top:46.7px;width:146.7px;height:146.7px;border:1px dashed red;border-radius:50%"></div></div>')
    h.append('<div style="width:120px;height:120px;background:#3a5;border-radius:50%;overflow:hidden;position:relative"><img src="mono.svg" width="180" style="position:absolute;left:-30px;top:-30px"></div>')
    h.append('<div style="width:200px;height:200px;background:#0A0A23;display:grid;place-items:center"><img src="splash.svg" width="120"></div>')
    h.append('</div></body></html>')
    open('final.html', 'w').write('\n'.join(h))
