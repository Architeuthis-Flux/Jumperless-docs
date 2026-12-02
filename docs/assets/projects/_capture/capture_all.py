"""Runs every MicroPython-tab script on the page on the real board and saves what the LEDs did."""
import json, re, sys, time
import benchio as b, recorder as R

import os
PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "02-simple-projects.md")
OUT = "captures_raw.json"
SECONDS = {1: 4.3, 2: 3.3, 3: 4.3, 4: 9.4, 5: 3.3, 6: 3.3, 7: 3.3, 8: 3.3, 9: 3.3, 10: 3.3, 11: 9.0, 12: 7.2, 13: 3.3, 14: 8.0, 15: 3.3}

md = open(PAGE, encoding="utf-8").read()
projects = {}
for sec in re.split(r"\n## ", md)[1:]:
    m = re.match(r"(\d+)\. (.*)", sec)
    if not m:
        continue
    body = sec.split('=== "MicroPython"\n')[1].split("```jython\n")[1].split("    ```")[0]
    code = "".join(l[4:] + "\n" for l in body.rstrip("\n").split("\n"))
    setup = sec.split('=== "Probe"')[0]
    rows = sorted(set(map(int, re.findall(r"connect\(\w+, (\d+)\)", code))))   # an unconnected row stays dark: checked against the whole board after each run
    projects[int(m.group(1))] = dict(title=m.group(2).strip(), code=code, rows=rows)

only = [int(a) for a in sys.argv[1:]] or sorted(projects)
try:
    data = json.load(open(OUT))
except Exception:
    data = {}
try:
    for n in only:
        p = projects[n]
        t0 = time.time()
        r = R.record(p["code"], p["rows"], SECONDS[n])
        data[str(n)] = dict(title=p["title"], rows=p["rows"], err=r["err"], prints=r["prints"],
                            frames=[[ms, {str(k): v for k, v in f.items()}] for ms, f in r["frames"]], rails=r["rails"], full=r["full"])
        json.dump(data, open(OUT, "w"))
        lit = sorted({i // 5 + 1 for i, c in enumerate(r["full"]) if max(c) >= 2})
        print("%2d %-30s err=%s frames=%d %.1fs lit rows after=%s prints=%s" % (
            n, p["title"], r["err"], len(r["frames"]), time.time() - t0, lit, (r["prints"][-1] if r["prints"] else "-")))
        missed = [x for x in lit if x not in p["rows"]]
        if missed:
            print("   !! lit rows that were not recorded:", missed)
finally:
    b.close()
