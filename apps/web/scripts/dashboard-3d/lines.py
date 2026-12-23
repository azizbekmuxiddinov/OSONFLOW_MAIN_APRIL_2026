"""Line motifs for card corners: 560x560 SVGs anchored top-right, with the
fade baked in so CSS can use each as a single mask and colour it by theme."""
import math, os, sys

OUT = sys.argv[1]
S = 560


def wrap(body):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">
<defs><radialGradient id="f" cx="{S}" cy="0" r="{S}" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<mask id="m"><rect width="{S}" height="{S}" fill="url(#f)"/></mask></defs>
<g mask="url(#m)" fill="none" stroke="#000" stroke-width="1">{body}</g></svg>'''


def contour():
    # topographic rings drifting off the corner
    out = []
    for i in range(1, 26):
        r = 18 + i * 21
        cx, cy = S - 40 + math.sin(i * 0.5) * 14, 40 + math.cos(i * 0.4) * 12
        out.append(f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{r:.1f}" ry="{r * 0.92:.1f}" transform="rotate({-18 + i},{cx:.1f},{cy:.1f})"/>')
    return "".join(out)


def dots():
    # a pattern, not 1,200 circles
    return ('<pattern id="d" width="16" height="16" patternUnits="userSpaceOnUse">'
            '<circle cx="8" cy="8" r="1.15" fill="#000"/></pattern>'
            f'<rect width="{S}" height="{S}" fill="url(#d)" stroke="none"/>')


def hatch():
    return "".join(f'<line x1="{x}" y1="0" x2="{x - S}" y2="{S}"/>' for x in range(0, 2 * S, 10))


def waves():
    out = []
    for i in range(0, 30):
        y0 = 12 + i * 18
        pts = " ".join(f"{x},{y0 + math.sin(x / 46 + i * 0.35) * 9:.1f}" for x in range(0, S + 8, 8))
        out.append(f'<polyline points="{pts}"/>')
    return "".join(out)


for name, fn in {"contour": contour, "dots": dots, "hatch": hatch, "waves": waves}.items():
    with open(os.path.join(OUT, f"{name}.svg"), "w") as f:
        f.write(wrap(fn()))
print("ok")
