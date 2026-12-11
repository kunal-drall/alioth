"""Big Dipper geometry for the Alioth mark (star positions traced from a star chart, in a 1000x530 frame)."""
import math

P = {'Alkaid': (40.0, 488.7), 'Mizar': (227.0, 317.2), 'Alioth': (388.6, 303.7), 'Megrez': (585.5, 270.5),
     'Phecda': (707.8, 384.3), 'Merak': (960.0, 229.4), 'Dubhe': (890.6, 40.0)}
ORDER = ['Alkaid', 'Mizar', 'Alioth', 'Megrez', 'Phecda', 'Merak', 'Dubhe', 'Megrez']
MAG = {'Alkaid': 1.86, 'Mizar': 2.23, 'Alioth': 1.77, 'Megrez': 3.31, 'Phecda': 2.44, 'Merak': 2.37, 'Dubhe': 1.79}


def rot(theta):
    c, s = math.cos(theta), math.sin(theta)
    cx = sum(p[0] for p in P.values()) / 7
    cy = sum(p[1] for p in P.values()) / 7
    return {n: ((x - cx) * c - (y - cy) * s, (x - cx) * s + (y - cy) * c) for n, (x, y) in P.items()}


def sparkle_d(cx, cy, rv, rh, t=.16, u=.36):
    """A four-point star centred on (cx, cy), rv tall and rh wide (radii)."""
    c = lambda x, y: f"{cx + x * rh:.1f},{cy + y * rv:.1f}"
    return (f"M{c(0, -1)}C{c(t, -u)} {c(u, -t)} {c(1, 0)}C{c(u, t)} {c(t, u)} {c(0, 1)}"
            f"C{c(-t, u)} {c(-u, t)} {c(-1, 0)}C{c(-u, -t)} {c(-t, -u)} {c(0, -1)}Z")
