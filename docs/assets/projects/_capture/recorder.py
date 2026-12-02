"""Runs a page script on the board with `time` swapped for a recorder, and returns the LED frames.

The script text is the page's, unchanged. Only the global `time` it calls is replaced: sleep()
sleeps in short slices and copies the rows of interest out of the LED buffer between them, and
after `seconds` it raises KeyboardInterrupt, which is how a person stops these scripts too.
"""
import binascii
import benchio as b

# The two LED strips' pixel buffers (GRB), read out of RAM because the backchannel's :leds has only the
# breadboard and does not answer while a script runs. These addresses are for ONE build (5.7.11.6 of
# 2026-12-01). For another: `arm-none-eabi-nm -C firmware.elf | grep -E " (bbleds|topleds)$"`, read 76 bytes
# of each object with uctypes.bytearray_at(), and take the pointer that follows the LED count and byte
# count (300 and 900, 145 and 435). The capture checks the breadboard buffer against :leds before trusting it.
BB, TOP = 0x200428b8, 0x20042c40

SHIM = '''
import uctypes
_bb = uctypes.bytearray_at(%d, 900)
_tp = uctypes.bytearray_at(%d, 300)
class _Rec:
    def __init__(s, rows, seconds, period):
        s.rows = rows; s.n = 0; s.period = period; s.fb = len(rows) * 15 + 2
        s.max = min(int(seconds * 1000 / period) + 4, 420)
        s.buf = bytearray(s.max * s.fb)
        s.t0 = _time.ticks_ms(); s.last = s.t0 - period; s.end = _time.ticks_add(s.t0, int(seconds * 1000))
    def _snap(s):
        now = _time.ticks_ms()
        if _time.ticks_diff(now, s.last) < s.period: return
        s.last = now
        if s.n < s.max:
            o = s.n * s.fb; dt = _time.ticks_diff(now, s.t0)
            s.buf[o] = dt & 255; s.buf[o + 1] = (dt >> 8) & 255; o += 2
            for r in s.rows:
                a = (r - 1) * 15
                s.buf[o:o + 15] = _bb[a:a + 15]; o += 15
            s.n += 1
        if _time.ticks_diff(now, s.end) >= 0: raise KeyboardInterrupt
    def sleep(s, x):
        stop = _time.ticks_add(_time.ticks_ms(), int(x * 1000))
        while True:
            s._snap()
            left = _time.ticks_diff(stop, _time.ticks_ms())
            if left <= 0: return
            _time.sleep_ms(min(left, 10))
    def ticks_ms(s):
        s._snap(); return _time.ticks_ms()
    def ticks_diff(s, a, c): return _time.ticks_diff(a, c)
    def ticks_add(s, a, c): return _time.ticks_add(a, c)
''' % (BB, TOP)

RUN = '''
import ubinascii, gc
_rec = None
gc.collect()
_time = time
_err = None
time = _Rec(%r, %r, %r)
try:
    exec(%r, globals())
except KeyboardInterrupt:
    pass
except Exception as e:
    _err = repr(e)
_rec = time
time = _time
print("##ERR", _err)
print("##FRAMES", _rec.n, _rec.fb)
_mv = memoryview(_rec.buf)
for _i in range(_rec.n):
    print("##F", ubinascii.hexlify(_mv[_i * _rec.fb:(_i + 1) * _rec.fb]).decode())
_mv = None
print("##RAILS", ubinascii.hexlify(bytes(_tp)).decode())
print("##BB", ubinascii.hexlify(bytes(_bb)).decode())
'''

_shim_loaded = False


def grb(buf, i):
    return (buf[i * 3 + 1], buf[i * 3], buf[i * 3 + 2])


def record(source, rows, seconds, period=50):
    """Returns dict(err, prints, frames=[(ms, {row: [5 rgb]})], rails=[4][25 rgb], full=[300 rgb])."""
    global _shim_loaded
    if not _shim_loaded:
        out, err = b.run(SHIM)
        assert not err.strip(), err
        _shim_loaded = True
    out, err = b.run(RUN % (list(rows), seconds, period, source), timeout=seconds + 25)
    assert not err.strip(), err
    res, prints = dict(frames=[]), []
    for line in out.split("\n"):
        line = line.rstrip("\r")
        if line.startswith("##ERR"):
            res["err"] = None if line.endswith("None") else line[6:]
        elif line.startswith("##FRAMES"):
            res["n"] = int(line.split(" ")[1])
        elif line.startswith("##F "):
            fr = binascii.unhexlify(line.split(" ")[1])
            ms = fr[0] | fr[1] << 8
            res["frames"].append((ms, {r: [grb(fr[2 + j * 15:2 + j * 15 + 15], p) for p in range(5)] for j, r in enumerate(rows)}))
        elif line.startswith("##RAILS"):
            raw = binascii.unhexlify(line.split(" ")[1])
            res["rails"] = [[grb(raw, j * 25 + i) for i in range(25)] for j in range(4)]
        elif line.startswith("##BB"):
            raw = binascii.unhexlify(line.split(" ")[1])
            res["full"] = [grb(raw, i) for i in range(300)]
        elif line.strip():
            prints.append(line)
    res["prints"] = prints
    assert len(res["frames"]) == res["n"], (len(res["frames"]), res["n"])
    return res
