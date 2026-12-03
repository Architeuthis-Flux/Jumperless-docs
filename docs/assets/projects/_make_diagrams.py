#!/usr/bin/env python3
"""Draws the "where the parts go" picture for every project on 02-simple-projects.md.

    python3 docs/assets/projects/_make_diagrams.py

The rows a picture lights up are read from that project's own connect() lines
on the page, so a picture can't drift from its script. Only where each part
sits is written here (PROJECTS, at the bottom). Nothing is written if a script
connects a row with no part in it, a part sits in a row its text never names,
two legs want the same hole, or a picture's alt text names a row with nothing
in it.

It also holds each project's two tabs together: the Probe tab's script has to
be the MicroPython one with its nodes_clear() and connect() lines taken out,
and the Probe tab needs one tap step per connect(), on the same pad and row.

The board (sizes, spacing, greys) is render_board()'s in JumperlOS
test/hil/docs_bench/bench.py, so these line up with the captures in
assets/verify. What the LEDs show is not made up here: _captures.json holds
what a real V5 showed while it ran each project's script (one loop of every
connected row's animation, and the 4 rail strips), and the pictures replay it.
Two things in the pictures were put together from those captures and not
recorded as they stand, because no parts were in the board: the ADC row
following the knob in the pot projects, and the ADC row's colour in the
thermistor and diode projects. Both use the voltage-to-colour table in the
same file, which was measured on the board. The leading underscore keeps this
file and _captures.json out of the built site (exclude_docs in mkdocs.yml).
"""
import json
import math
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = os.path.join(HERE, "..", "..", "02-simple-projects.md")
CAPTURES = json.load(open(os.path.join(HERE, "_captures.json"), encoding="utf-8"))

# --- the board, as bench.py draws it ----------------------------------------
W, H = 688, 468
X0, CW, S = 20, 22, 14            # first row's x, row pitch, cell size
TOP_Y, BOT_Y, VP = 90, 214, 20    # first hole's y in each half, hole pitch
BG, OFF, DIM = "#101216", "#2e3238", "#969696"
FONT = "Menlo, Consolas, 'DejaVu Sans Mono', monospace"

NETS = {  # node on the page -> its name under the picture
    "GPIO_1": "GPIO 1", "GPIO_2": "GPIO 2", "GPIO_3": "GPIO 3", "GPIO_5": "GPIO 5",
    "GND": "GND", "TOP_RAIL": "top rail", "ADC0": "ADC 0",
}
FULL = 26.0     # the brightest an ordinary lit LED gets in the captures (the board runs them dim)
STEP = 0.1      # seconds between captured frames


def shown(raw):
    """A captured RRGGBB as a screen colour: undo the LED's gamma and bring FULL up to bright,
    the way bench.py does for the captures in assets/verify. An LED that is off stays the board's grey."""
    rgb = [int(raw[k:k + 2], 16) for k in (0, 2, 4)]
    if max(rgb) < 2:
        return OFF
    return "#%02x%02x%02x" % tuple(min(255, int(235 * (v / FULL) ** (1 / 2.2))) for v in rgb)


def adc_colour(volts):
    """What an ADC row showed at this voltage (the nearest step of the measured table)."""
    return min(CAPTURES["adc"], key=lambda e: abs(e[0] - volts))[1]


def cx(row):
    return X0 + ((row - 1) % 30) * CW + S / 2


def cy(row, hole):  # hole 0-4, counted from the top of the picture in both halves
    return (TOP_Y if row <= 30 else BOT_Y) + hole * VP + S / 2


def pt(leg):
    return cx(leg[0]), cy(*leg)


def n(v):
    return ("%.1f" % v).rstrip("0").rstrip(".")


# --- drawing ----------------------------------------------------------------
def cell(x, y, fill, dur=None, smooth=False):
    """One LED. fill is a colour, or the colours it steps through in dur seconds, over and over."""
    if isinstance(fill, str) or len(set(fill)) == 1:
        return '<rect x="%s" y="%s" width="%d" height="%d" rx="3" fill="%s"/>' % (n(x), n(y), S, S, fill if isinstance(fill, str) else fill[0])
    return ('<rect x="%s" y="%s" width="%d" height="%d" rx="3" fill="%s"><animate attributeName="fill" dur="%ss" repeatCount="indefinite"%s values="%s"/></rect>'
            % (n(x), n(y), S, S, fill[0], n(dur), "" if smooth else ' calcMode="discrete"', ";".join(fill)))


def text(x, y, s, fill=DIM, size=10, anchor="start", weight="normal"):
    return '<text x="%s" y="%s" fill="%s" font-size="%d" text-anchor="%s" font-weight="%s">%s</text>' % (
        n(x), n(y), fill, size, anchor, weight, s)


def tag(x, y, s, anchor="start"):
    """A part's name, on a dark plate so it reads over lit cells."""
    w = len(s) * 6.05 + 6
    left = x - 3 if anchor == "start" else x - w + 3 if anchor == "end" else x - w / 2
    return ('<rect x="%s" y="%s" width="%s" height="14" rx="3" fill="%s" fill-opacity="0.82"/>' % (n(left), n(y - 10.5), n(w), BG)
            + text(x, y, s, "#eceff3", 10, anchor))


def leg_dot(leg):
    x, y = pt(leg)
    return '<circle cx="%s" cy="%s" r="3.2" fill="#f4f4f4" stroke="#0b0c0e" stroke-width="1"/>' % (n(x), n(y))


def lead(a, b):
    return '<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="#c9c9c9" stroke-width="2.2" stroke-linecap="round"/>' % (
        n(a[0]), n(a[1]), n(b[0]), n(b[1]))


class Part:
    def __init__(self, name, legs, body, since=None, drive=None):
        self.name, self.legs, self.body, self.since, self.drive = name, legs, body, since, drive

    def rows(self):
        return {r for r, _ in self.legs}

    def svg(self, light=None):
        """light: for an LED, (levels 0..1 or colours, seconds for one loop, smooth?). None leaves it dark."""
        body = self.body
        if "%LIT%" in body:
            values, dur, smooth = light or ([0], STEP, False)
            for token, scale in (("%GLOW%", 0.38), ("%LIT%", 1.0)):
                if isinstance(values[0], str):          # colours: the LED itself changes colour
                    anim = fade("fill", values, dur, smooth) + '<set attributeName="opacity" to="%s"/>' % n(scale)
                elif len(set(values)) == 1:
                    anim = '<set attributeName="opacity" to="%s"/>' % n(values[0] * scale)
                else:
                    anim = fade("opacity", [n(round(v * scale, 3)) for v in values], dur, smooth)
                body = body.replace(token, anim)
        return body + "".join(leg_dot(l) for l in self.legs)


def fade(attr, values, dur, smooth):
    return '<animate attributeName="%s" dur="%ss" repeatCount="indefinite"%s values="%s"/>' % (
        attr, n(dur), "" if smooth else ' calcMode="discrete"', ";".join(values))


def axial(a, b, length, inner):
    """A part with a leg at each end: leads, and a body turned to lie along them."""
    (ax, ay), (bx, by) = pt(a), pt(b)
    ang = math.degrees(math.atan2(by - ay, bx - ax))
    return lead((ax, ay), (bx, by)) + '<g transform="translate(%s %s) rotate(%s)">%s</g>' % (
        n((ax + bx) / 2), n((ay + by) / 2), n(ang), inner(length))


BANDS = {"330Ω": ("#ff8a00", "#ff8a00", "#7a4a21"), "10k": ("#7a4a21", "#141414", "#ff8a00")}


def resistor(a, b, value, tag_at="left"):
    def inner(L):
        s = '<rect x="%s" y="-4.5" width="%d" height="9" rx="4" fill="#d9b77c" stroke="#7d6435"/>' % (n(-L / 2), L)
        for i, c in enumerate(BANDS[value]):
            s += '<rect x="%s" y="-4.5" width="2.6" height="9" fill="%s"/>' % (n(-L / 2 + 5 + i * 4.6), c)
        return s + '<rect x="%s" y="-4.5" width="2.6" height="9" fill="#c9a227"/>' % n(L / 2 - 7)
    (ax, ay), (bx, by) = pt(a), pt(b)
    mx, my = (ax + bx) / 2, (ay + by) / 2
    t = {"left": tag(mx - 11, my + 3, value, "end"), "right": tag(mx + 11, my + 3, value), "none": ""}[tag_at]
    return Part(value + " resistor", [a, b], axial(a, b, 28, inner) + t)


def diode(anode, cathode):
    def inner(L):
        return ('<rect x="%s" y="-4.5" width="%d" height="9" rx="2" fill="#1b1c1f" stroke="#8d939b"/>' % (n(-L / 2), L)
                + '<rect x="%s" y="-4.5" width="4" height="9" fill="#d5d8dc"/>' % n(L / 2 - 8))
    (ax, ay), (bx, by) = pt(anode), pt(cathode)
    return Part("diode", [anode, cathode], axial(anode, cathode, 24, inner) + tag((ax + bx) / 2 + 11, (ay + by) / 2 + 3, "diode"))


SWEEP = 6      # seconds for the pot to go from one end to the other and back

LED_FILL = {"red": "#ff3b30", "yellow": "#ffd21f", "green": "#2fe05a"}
LED_OFF = {"red": "#5a1f1c", "yellow": "#5a4c14", "green": "#17502a"}      # the same LED with nothing through it


def led(anode, cathode, colour="red", label="LED", drive=None):
    (ax, ay), (bx, by) = pt(anode), pt(cathode)
    mx = (ax + bx) / 2
    lit = LED_FILL[colour]
    body = ('<circle cx="%s" cy="%s" r="21" fill="%s" opacity="0">%%GLOW%%</circle>' % (n(mx), n(ay), lit)
            + '<circle cx="%s" cy="%s" r="12.5" fill="%s" stroke="#ffffff" stroke-opacity="0.45"/>' % (n(mx), n(ay), LED_OFF[colour])
            + '<circle cx="%s" cy="%s" r="12.5" fill="%s" opacity="0">%%LIT%%</circle>' % (n(mx), n(ay), lit)
            + tag(ax, ay - 16, "+", "middle") + tag(mx + 17, ay + 3, label))
    return Part(label, [anode, cathode], body, drive=drive)


def led_circuit(row, colour="red", label="LED"):
    """The LED and its resistor: resistor row -> row+1, LED + in row+1, - in row+2."""
    return [resistor((row, 0), (row + 1, 4), "330Ω"), led((row + 1, 1), (row + 2, 1), colour, label, drive=row)]


def tact(a, b, since):
    """Across the middle gap: top legs in rows a and b, bottom legs right under them."""
    legs = [(a, 4), (b, 4), (a + 30, 0), (b + 30, 0)]
    x1, x2, y1, y2 = cx(a) - 9, cx(b) + 9, cy(a, 4) - 9, cy(a + 30, 0) + 9
    body = ('<rect x="%s" y="%s" width="%s" height="%s" rx="4" fill="#2a2d33" stroke="#8d939b"/>' % (n(x1), n(y1), n(x2 - x1), n(y2 - y1))
            + '<circle cx="%s" cy="%s" r="11" fill="#0d0f12" stroke="#8d939b"/>' % (n((x1 + x2) / 2), n((y1 + y2) / 2))
            + tag(x1 - 5, (y1 + y2) / 2 + 3, "tact switch", "end"))
    return Part("tact switch", legs, body, since)


def pot(row, since):
    """The usual panel pot: 3 legs, 2 rows apart."""
    legs = [(row, 2), (row + 2, 2), (row + 4, 2)]
    x1, x2, y, mid = cx(row) - 14, cx(row + 4) + 14, cy(row, 2), cx(row + 2)
    body = ('<rect x="%s" y="%s" width="%s" height="80" rx="6" fill="#2a66c9" stroke="#9cc1ff"/>' % (n(x1), n(y - 68), n(x2 - x1))
            + '<circle cx="%s" cy="%s" r="22" fill="#e9eef5" stroke="#1b3f80"/>' % (n(mid), n(y - 38))
            + '<line x1="%s" y1="%s" x2="%s" y2="%s" stroke="#1b3f80" stroke-width="3" stroke-linecap="round">'
              '<animateTransform attributeName="transform" type="rotate" dur="%ss" repeatCount="indefinite" values="-135 %s %s;135 %s %s;-135 %s %s"/></line>' % (
                n(mid), n(y - 56), n(mid), n(y - 38), n(SWEEP), n(mid), n(y - 38), n(mid), n(y - 38), n(mid), n(y - 38))
            + tag(x2 + 6, y - 35, "10k pot"))
    return Part("pot", legs, body, since)


def disc(a, b, label, fill, stroke, mark=""):
    """A small round 2-leg part sitting over its legs."""
    (ax, ay), (bx, by) = pt(a), pt(b)
    mx = (ax + bx) / 2
    body = (lead((ax, ay), (bx, by)) + '<circle cx="%s" cy="%s" r="11" fill="%s" stroke="%s"/>' % (n(mx), n(ay), fill, stroke)
            + mark.replace("MX", n(mx)).replace("MY", n(ay)) + tag(ax - 8, ay + 3, label, "end"))
    return Part(label, [a, b], body)


def photoresistor(a, b):
    zig = '<path d="M -6 -3 h 12 v 3 h -12 v 3 h 12" transform="translate(MX MY)" fill="none" stroke="#5a1f00" stroke-width="1.6"/>'
    return disc(a, b, "photoresistor", "#e2703a", "#ffc29f", zig)


def thermistor(a, b):
    return disc(a, b, "thermistor", "#23262b", "#aab1ba")


def capacitor(plus, minus):
    (ax, ay), (bx, by) = pt(plus), pt(minus)
    mx = (ax + bx) / 2
    body = ('<circle cx="%s" cy="%s" r="13" fill="#22314c" stroke="#8fb0e8"/>' % (n(mx), n(ay))
            + '<path d="M %s %s a 13 13 0 0 1 0 22" fill="none" stroke="#dfe6f2" stroke-width="4"/>' % (n(mx + 6.9), n(ay - 11))
            + tag(ax, ay - 17, "+", "middle") + tag(mx + 18, ay + 3, "capacitor"))
    return Part("capacitor", [plus, minus], body)


def piezo(row, since):
    """Across the middle gap: one leg in row, the other right under it."""
    a, b = (row, 4), (row + 30, 0)
    x, y = cx(row), (cy(*a) + cy(*b)) / 2
    body = ('<circle cx="%s" cy="%s" r="25" fill="#15171a" stroke="#8d939b"/>' % (n(x), n(y))
            + '<circle cx="%s" cy="%s" r="4" fill="#000" stroke="#555a61"/>' % (n(x), n(y))
            + tag(x + 30, y + 3, "speaker or piezo"))
    return Part("speaker or piezo", [a, b], body, since)


def rgb_led(row):
    """4 legs in a line: red, common (the long one), green, blue."""
    legs = [(row + i, 1) for i in range(4)]
    x, y = (cx(row + 1) + cx(row + 2)) / 2, cy(row, 1)
    body = (lead(pt(legs[0]), pt(legs[3])) + '<circle cx="%s" cy="%s" r="29" fill="#ff3b30" opacity="0">%%GLOW%%</circle>' % (n(x), n(y))
            + '<circle cx="%s" cy="%s" r="20" fill="#3a3d44" stroke="#cfd6e0"/>' % (n(x), n(y))
            + '<circle cx="%s" cy="%s" r="20" fill="#ff3b30" opacity="0">%%LIT%%</circle>' % (n(x), n(y)))
    for leg, s, c in zip(legs, "R-GB", ("#ff6b62", "#eceff3", "#4be07a", "#6aa8ff")):
        body += text(cx(leg[0]), cy(leg[0], 3) + 3.5, s, c, 10, "middle", "bold")
    return Part("RGB LED", legs, body + tag(x + 26, y - 14, "RGB LED"), drive=0)


# --- the page ---------------------------------------------------------------
def read_page():
    md = open(PAGE, encoding="utf-8").read()
    out = {}
    for sec in re.split(r"\n## ", md)[1:]:
        m = re.match(r"(\d+)\. (.*)", sec)
        if not m:
            continue
        setup = sec.split('=== "Probe"')[0]
        probe, code = tab(sec, "Probe"), fenced(tab(sec, "MicroPython"))
        img = re.search(r"!\[([^\]]*)\]\(assets/projects/(project-\d\d\.svg)\)", setup)
        assert img and img.group(2) == "project-%02d.svg" % int(m.group(1)), "project %s: no picture line" % m.group(1)
        rail = re.search(r"dac_set\(TOP_RAIL, ([\d.]+)\)", code)
        out[int(m.group(1))] = dict(
            title=m.group(2).strip(), setup=setup[: img.start()], alt=img.group(1), file=img.group(2),
            connects=[(node, int(row)) for node, row in re.findall(r"connect\((\w+), (\d+)\)", code)],
            rail=float(rail.group(1)) if rail else None, code=code, probe=probe)
    return out


def tab(sec, name):
    """One tab's contents, with the tab's indent taken off."""
    body = sec.split('=== "%s"\n' % name)[1]
    lines = []
    for line in body.split("\n"):
        if line.strip() and not line.startswith("    "):
            break
        lines.append(line[4:])
    return "\n".join(lines)


def fenced(text_):
    return text_.split("```jython\n")[1].split("```")[0]


def tap_step(node, row, inputs):
    """How Getting Started says to make this connection with the probe."""
    if node.startswith("GPIO_"):
        g = node[5:]
        return "Tap the `GPIO` pad, then the %s side of the `%s` (%s), then `row %d`." % (
            "left" if g in inputs else "right", g, "input" if g in inputs else "output", row)
    if node == "GND":
        return "Tap `row %d`, then a rail's `-` pad." % row
    if node == "TOP_RAIL":
        return "Tap the top rail's `+` pad, then `row %d`." % row
    return "Tap the `ADC` pad, then the `%s`, then `row %d`." % (node[3:], row)


def check_tabs(num, proj):
    where = "project %d (%s)" % (num, proj["title"])
    kept = [l for l in proj["code"].split("\n") if l.strip() != "nodes_clear()" and not l.strip().startswith("connect(")]
    want = re.sub(r"\n{3,}", "\n\n", "\n".join(kept)).strip("\n") + "\n"
    assert fenced(proj["probe"]) == want, where + ": the Probe tab's script isn't the MicroPython one minus its wiring"
    inputs = set(re.findall(r"gpio_set_dir\((\d), INPUT\)", proj["code"]))
    steps = re.findall(r"^\d+\. (Tap .*)$", proj["probe"], re.M)
    assert steps == [tap_step(node, row, inputs) for node, row in proj["connects"]], where + ": the Probe tab's taps don't match the connect() lines"
    assert "nodes_clear" not in fenced(proj["probe"]) and "1. Clear the last project's connections" in proj["probe"], where + ": the Probe tab has to clear by hand"


def check(num, proj, parts):
    where = "project %d (%s)" % (num, proj["title"])
    holes = [leg for p in parts for leg in p.legs]
    assert len(holes) == len(set(holes)), where + ": two legs in one hole"
    for p in parts:
        if len(p.legs) == 2:
            assert p.legs[0][0] != p.legs[1][0], where + ": both legs of the %s are in one row" % p.name
    leg_rows = set().union(*(p.rows() for p in parts))
    named = set(map(int, re.findall(r"`row (\d+)`", proj["setup"]))) | set(map(int, re.findall(r"`(\d+)`", proj["setup"])))
    for node, row in proj["connects"]:
        assert node in NETS, where + ": no colour for " + node
        assert row in leg_rows, where + ": connects row %d, which has no part in it" % row
    for p in parts:
        if p.since and p.since < num:      # placed by an earlier project, whose text names every row
            assert p.rows() & named, where + ": the text doesn't say the %s stays" % p.name
        else:
            assert p.rows() <= named, where + ": the text doesn't name row %s for the %s" % (sorted(p.rows() - named), p.name)
    connected = {row for _, row in proj["connects"]}
    legs_in = {row: sum(1 for p in parts for r, _ in p.legs if r == row) for row in leg_rows}
    for p in parts:                        # a leg in a row that nothing else touches goes nowhere
        rows = p.rows() if len(p.legs) < 4 else {r for r in p.rows() if r <= 30}   # a tact switch's bottom legs repeat its top ones
        for row in rows:
            assert row in connected or legs_in[row] > 1, where + ": row %d has one leg and no connection" % row
    alt_rows = set()                       # "rows 10 to 12, 15 to 17 and 20 to 22"
    for m in re.finditer(r"rows? (\d+(?:(?:, | and | to )\d+)*)", proj["alt"]):
        for a, b in re.findall(r"(\d+) to (\d+)", m.group(1)):
            alt_rows |= set(range(int(a), int(b) + 1))
        alt_rows |= set(map(int, re.findall(r"\d+", m.group(1))))
    assert alt_rows and alt_rows <= leg_rows, where + ": the alt text names row %s, which has nothing in it" % sorted(alt_rows - leg_rows)


def draw(num, proj, parts):
    cap = CAPTURES["projects"][str(num)]
    connected = {row for _, row in proj["connects"]}
    assert connected == {int(r) for r in cap["rows"]}, "project %d: the capture has rows %s, the script connects %s (run the capture again)" % (
        num, sorted(cap["rows"]), sorted(connected))
    rows = {int(r): ([[shown(c) for c in frame] for frame in frames], len(frames) * STEP) for r, frames in cap["rows"].items()}
    laps = {len(cap["rows"][str(row)]) for node, row in proj["connects"] if node.startswith("GPIO_")}
    assert len(laps) <= 1, "project %d: its GPIO rows loop for different lengths %s, so they would drift apart" % (num, sorted(laps))
    adc = [row for node, row in proj["connects"] if node == "ADC0"]
    if adc and num in ADC_SHOWS:                 # no part was in the board, so the ADC row sat at 0 V: show what the part gives
        volts = ADC_SHOWS[num]
        rows[adc[0]] = ([[shown(adc_colour(v))] * 5 for v in volts], SWEEP if len(volts) > 1 else STEP)
    o = ['<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" font-family="%s" role="img">' % (W, H, W, H, FONT),
         "<title>%s</title>" % proj["alt"], '<rect width="%d" height="%d" fill="%s"/>' % (W, H, BG)]

    rail = proj["rail"]
    strips = cap["rails"] if rail else CAPTURES["projects"]["1"]["rails"]
    for strip, (y, label) in enumerate(((20, "top rail +" + (" %sV" % n(rail) if rail else "")), (46, "top rail GND"),
                                        (350, "bottom rail +"), (384, "bottom rail GND"))):
        o.append(text(X0 + 4, y - 4, label, "#aaaaaa", 11))
        o.extend(cell(X0 + i * (CW * 30 / 25) + 4, y, shown(c)) for i, c in enumerate(strips[strip]))
    for half, y0, label_y in ((0, TOP_Y, TOP_Y - 6), (30, BOT_Y, BOT_Y + 5 * VP + 12)):
        for r in range(1, 31):
            row = half + r
            frames, dur = rows.get(row, (None, None))
            for k in range(5):
                o.append(cell(X0 + (r - 1) * CW, y0 + k * VP, [f[k] for f in frames] if frames else OFF, dur, smooth=row in adc and num in ADC_SHOWS))
            if r == 1 or r % 5 == 0:
                o.append(text(X0 + (r - 1) * CW + 2, label_y, str(row)))
    o.append('<line x1="10" y1="202" x2="%d" y2="202" stroke="#3c4046" stroke-width="2"/>' % (W - 10))
    for p in parts:
        light = None
        if p.drive is not None:
            if num in LED_SHOWS:                    # PWM: the row does not show the duty, the script's own timing does
                light = LED_SHOWS[num]
            elif p.drive in rows:                   # on while its GPIO's row is red (HIGH), as captured
                frames = cap["rows"][str(p.drive)]
                light = ([1.0 if sum(int(c[0:2], 16) > int(c[2:4], 16) for c in f) >= 3 else 0.0 for f in frames], len(frames) * STEP, False)
        o.append(p.svg(light))

    # what gets connected, in the order the script connects it; the swatch is that row's own colour
    x, y, seen = X0 + 4, 424, {}
    for node, row in proj["connects"]:
        seen.setdefault(node, []).append(row)
    for node, rws in seen.items():
        s_ = "%s: row%s %s" % (NETS[node], "s" if len(rws) > 1 else "", ", ".join(map(str, rws)))
        w = 20 + len(s_) * 6.65 + 18
        if x + w > W - 10:
            x, y = X0 + 4, y + 20
        frames, dur = rows[rws[0]]
        o.append(cell(x, y, [f[2] for f in frames], dur, smooth=rws[0] in adc and num in ADC_SHOWS))
        o.append(text(x + 20, y + 11, s_, "#d6d9de", 11))
        x += w
    o.append("</svg>\n")
    open(os.path.join(HERE, proj["file"]), "w", encoding="utf-8").write("\n".join(o))


# How bright the LED is where PWM decides it (the row's own colour does not show a duty cycle):
# a list of levels, or of colours for the RGB LED, the seconds one loop takes, and whether it glides.
_tri = [k / 10 for k in range(11)]
LED_SHOWS = {2: (_tri + _tri[-2:0:-1], 2.0, True),                                   # the fade: up and back down in 2 s
             10: None,                                                                # follows the pot: filled in below
             7: (["#ff3b30", "#2fe05a", "#3d7bff", "#ff3b30"], 6.0, True)}            # red to green to blue and round again


# What the ADC row is drawn at where a part decides it (volts; a list is one loop of a sweep).
_up = [3.3 * k / 12 for k in range(13)]
ADC_SHOWS = {9: _up + _up[-2:0:-1], 10: _up + _up[-2:0:-1], 11: _up + _up[-2:0:-1],  # the pot, end to end and back
             13: [1.65],                                                              # a 10k thermistor at room temperature
             15: [0.55]}                                                              # a silicon diode's drop
LED_SHOWS[10] = ([v / 3.3 for v in ADC_SHOWS[10]], SWEEP, True)                        # the LED dims with the same sweep as the knob


def draw_counter():
    """project-06-counter.svg: the GPIO menu's counter on the OLED going 0 to 7, a second a count, as the
    board drew it, and under it the 3 rows' LEDs and the 3 LEDs on them at the same counts."""
    c = CAPTURES["counter"]
    P, M, DUR = 5, 24, len(c["oled"])                  # OLED pixel pitch, margin, seconds for a lap (1 s a count)
    w, h = 688, 2 * 10 + 32 * P + 150
    o = ['<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d" font-family="%s" role="img">' % (w, h, w, h, FONT),
         "<title>The counter on the OLED counting from 0 to 7, with the LEDs on GPIO 1, 2 and 3 following it</title>",
         '<rect width="%d" height="%d" fill="%s"/>' % (w, h, BG),
         '<rect x="%d" y="10" width="%d" height="%d" rx="4" fill="#08080a"/>' % (M - 10, 128 * P + 20, 32 * P)]
    for k, hx_ in enumerate(c["oled"]):
        buf, d = bytes.fromhex(hx_), []
        for y in range(32):                            # each lit pixel, a little smaller than its pitch like the panel's dots
            for x in range(128):
                if (buf[(y // 8) * 128 + x] >> (y % 8)) & 1:
                    d.append("M%d %dh4v4h-4z" % (M + x * P, 10 + y * P))
        o.append('<path fill="#aad7ff" visibility="hidden" d="%s">%s</path>' % (
            "".join(d), fade("visibility", ["visible" if i == k else "hidden" for i in range(DUR)], DUR, False)))
    y0 = 10 + 32 * P + 28
    for i, (colour, name, row) in enumerate((("red", "GPIO 1", 10), ("yellow", "GPIO 2", 15), ("green", "GPIO 3", 20))):
        x = 150 + i * 190
        for led_ in range(5):                          # that row's 5 LEDs, as the board had them at each count
            o.append(cell(x, y0 + led_ * VP, [shown(c["rows"][k][i][led_]) for k in range(DUR)], DUR))
        on = [n(float((k >> i) & 1)) for k in range(DUR)]
        gx, gy = x + 52, y0 + 2 * VP + S / 2
        o.append('<circle cx="%s" cy="%s" r="24" fill="%s" opacity="0">%s</circle>' % (n(gx), n(gy), LED_FILL[colour], fade("opacity", [n(float(v) * 0.38) for v in on], DUR, False)))
        o.append('<circle cx="%s" cy="%s" r="14" fill="%s" stroke="#ffffff" stroke-opacity="0.45"/>' % (n(gx), n(gy), LED_OFF[colour]))
        o.append('<circle cx="%s" cy="%s" r="14" fill="%s" opacity="0">%s</circle>' % (n(gx), n(gy), LED_FILL[colour], fade("opacity", on, DUR, False)))
        o.append(text(x + 26, y0 + 5 * VP + 16, "%s, row %d" % (name, row), "#d6d9de", 11, "middle"))
    o.append("</svg>\n")
    open(os.path.join(HERE, "project-06-counter.svg"), "w", encoding="utf-8").write("\n".join(o))


def main():
    page = read_page()
    button = lambda: tact(28, 30, since=3)
    knob = lambda: pot(40, since=9)
    buzzer = lambda: piezo(25, since=8)
    divider = lambda: resistor((42, 4), (44, 0), "10k", "right")
    lights = lambda: led_circuit(10, "red", "red") + led_circuit(15, "yellow", "yellow") + led_circuit(20, "green", "green")
    PROJECTS = {
        1: led_circuit(10),
        2: led_circuit(10),
        3: led_circuit(10) + [button()],
        4: led_circuit(10) + [button()],
        5: lights(),
        6: lights(),
        7: [rgb_led(3)] + [resistor((r, 4), (r + 30, 0), "330Ω", side) for r, side in ((3, "left"), (5, "none"), (6, "right"))],
        8: [buzzer()],
        9: [knob()],
        10: led_circuit(10) + [knob()],
        11: [buzzer(), knob()],
        12: led_circuit(10) + [photoresistor((40, 1), (42, 1)), divider()],
        13: [thermistor((40, 1), (42, 1)), divider()],
        14: [resistor((45, 0), (46, 4), "10k"), capacitor((46, 1), (47, 1))],
        15: [resistor((10, 0), (11, 4), "10k"), diode((11, 0), (12, 4))],
    }
    assert set(PROJECTS) == set(page), "projects on the page: %s, placed here: %s" % (sorted(page), sorted(PROJECTS))
    for num in sorted(page):
        check(num, page[num], PROJECTS[num])
        check_tabs(num, page[num])
    for num in sorted(page):
        draw(num, page[num], PROJECTS[num])
    draw_counter()
    print("wrote %d pictures and the counter to %s" % (len(page), os.path.relpath(HERE)))


if __name__ == "__main__":
    main()
