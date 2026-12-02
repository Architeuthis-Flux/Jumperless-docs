"""captures_raw.json + sweep_raw.json -> the docs repo's _captures.json: per row, one loop of
the board's animation on a 100 ms grid, as the raw LED values the board held."""
import json
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_captures.json")
STEP = 100
CYCLE = {1: 2000, 3: 2000, 4: 4500, 7: 2000, 11: 8000, 12: 6000, 14: 7500}   # ms: one lap (or two short ones) of what each script does
import re
_md = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "02-simple-projects.md"), encoding="utf-8").read()
GPIO_ROWS = {}                                         # project -> the rows its script puts a GPIO on
for _sec in re.split(r"\n## ", _md)[1:]:
    _m = re.match(r"(\d+)\. ", _sec)
    if _m:
        GPIO_ROWS[int(_m.group(1))] = {int(r) for r in re.findall(r"connect\(GPIO_\d, (\d+)\)", _sec.split('=== "MicroPython"')[1])}
d = json.load(open("captures_raw.json"))
hx = lambda c: "%02x%02x%02x" % tuple(c)


def clean(seq):
    """Drop single frames where the whole row is one brighter colour between two frames of the
    normal pattern: the buffer caught between two passes of a redraw."""
    out = list(seq)
    for i in range(1, len(out) - 1):
        cells = out[i]
        if len(set(cells)) == 1 and max(cells[0]) > 0x1c and len(set(out[i - 1])) > 1:
            out[i] = out[i - 1]
    return out


def at(ms_list, seq, t):
    """The row as it stood at time t (the last frame at or before it)."""
    k = 0
    for i, ms in enumerate(ms_list):
        if ms <= t:
            k = i
    return seq[k]


res = {"about": "LED values read from a Jumperless V5 (firmware 5.7.11.6) on 2026-12-01 while it ran each project's "
                "MicroPython-tab script with no parts plugged in. rows: one loop of that row's animation, a frame every "
                "100 ms, 5 LEDs a frame (top of the picture first), as RRGGBB at the board's own brightness. rails: the 4 "
                "rail strips, 25 LEDs each (top +, top GND, bottom +, bottom GND). adc: the colour an ADC row took at each "
                "voltage, from a sweep driven through the current sense shunt, scaled to the brightness an ADC row has on its own.",
       "projects": {}}
for n in sorted(d, key=int):
    p = d[n]
    ms_list = [ms for ms, _ in p["frames"]]
    start = next(ms for ms in ms_list if ms >= 500)
    rows = {}
    for row in p["rows"]:
        seq = clean([tuple(map(tuple, f[str(row)])) for _, f in p["frames"]])
        if all(max(c) < 2 for s in seq for c in s):
            continue                                   # never lit: nothing to draw
        grid = [at(ms_list, seq, t) for t in range(start, ms_list[-1], STEP)]
        period = None
        if row in GPIO_ROWS[int(n)]:
            # A row the script drives loops for exactly the script's lap, the same for every such row in
            # the picture, or the traffic light's 3 rows drift apart. With no lap (the script only waits),
            # the whole window.
            period = min(len(grid), CYCLE[int(n)] // STEP) if int(n) in CYCLE else len(grid)
            assert int(n) not in CYCLE or period == CYCLE[int(n)] // STEP, "project %s: the capture is shorter than one lap" % n
        else:
            for k in range(3, len(grid) - 3):          # GND and rail rows: their own pattern coming round again
                if grid[k:k + 3] == grid[0:3] and len(set(grid[:k])) > 1:
                    period = k
                    break
            if period is None:
                period = 1 if len(set(grid)) == 1 else len(grid)
        rows[str(row)] = [[hx(c) for c in s] for s in grid[:period]]
    res["projects"][n] = {"title": p["title"], "rows": rows, "rails": [[hx(c) for c in rail] for rail in p["rails"]], "printed": p["prints"][-1] if p["prints"] else None}
    print("%2s %-30s %s" % (n, p["title"], {r: "%.1fs" % (len(v) * STEP / 1000) for r, v in rows.items()}))

sw = json.load(open("sweep_raw.json"))
volts = [float(l.split()[2]) for l in sw["prints"] if l.startswith("step")]
alone = sw["frames"][5][1][1]                           # the ADC row on its own at 0 V
table = []
t_first = next(ms for ms, f in sw["frames"] if f[0] != f[1])   # the shunt joins the net: the steps start here
for k, v in enumerate(volts):
    t = t_first - 50 + 450 * (k + 1) - 20               # the end of that step's dwell (the colour trails the voltage)
    cells = [f for ms, f in sw["frames"] if ms <= t][-1]
    dim = cells[2]
    table.append([round(v, 2), dim])
scale = max(alone) / max(table[0][1])                   # the swept row is drawn dimmer: bring it to the lone row's level
res["adc"] = [[v, hx([min(255, round(c * scale)) for c in dim])] for v, dim in table]
print("adc table:", res["adc"], "scale %.2f" % scale, "lone row at 0V:", hx(alone))
json.dump(res, open(OUT, "w"), separators=(",", ":"))
import os
print("wrote", OUT, os.path.getsize(OUT), "bytes")
