"""Bench access through the Serial CEO hub: MicroPython on the REPL port, read-only
verbs on the backchannel. Never opens port 1 (Kevin's terminal is attached there).
"""
import importlib.util
import json
import os
import re
import time

_info = json.load(open(os.path.expanduser("~/.serial-ceo/hub.json")))
_spec = importlib.util.spec_from_file_location("serial_ceo", _info["python"])
serial_ceo = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(serial_ceo)

_p7 = _repl = None


def p7(cmd, secs=1.5, quiet=0.25):
    """Send a backchannel command (single char, or ':verb\\n'), return what came back."""
    global _p7
    if _p7 is None:
        _p7 = serial_ceo.HubSerial("jumperless-v5/backchannel", timeout=0.05, label="docs-capture")
        time.sleep(0.2)
    _p7.reset_input_buffer()
    _p7.write(cmd.encode())
    buf, t0, last = b"", time.time(), time.time()
    while time.time() - t0 < secs:
        chunk = _p7.read(8192)
        if chunk:
            buf += chunk
            last = time.time()
        elif buf and time.time() - last > quiet:
            break
    return buf.decode(errors="replace")


def leds():
    """The 300 breadboard pixels as (r, g, b), row-major, 5 per row."""
    for _ in range(3):
        m = re.search(r"leds\{(\d+):([0-9a-fA-F]+)\}", p7(":leds\n", 1.0, 0.08))
        if m and len(m.group(2)) >= int(m.group(1)) * 6:
            h = m.group(2)
            return [(int(h[i:i + 2], 16), int(h[i + 2:i + 4], 16), int(h[i + 4:i + 6], 16)) for i in range(0, int(m.group(1)) * 6, 6)]
    raise RuntimeError("no :leds frame")


def _read_until(ser, end, timeout):
    buf, t0 = b"", time.time()
    while not buf.endswith(end):
        if time.time() - t0 > timeout:
            raise TimeoutError("waited %.0fs for %r, have %r" % (timeout, end, buf[-120:]))
        buf += ser.read(1) or b""
    return buf


def repl():
    global _repl
    if _repl is None:
        _repl = serial_ceo.HubSerial("jumperless-v5/repl", timeout=0.05, label="docs-capture")
        time.sleep(0.2)
        _repl.write(b"\r\x03")
        time.sleep(0.3)
        _repl.reset_input_buffer()
        _repl.write(b"\r\x01")
        _read_until(_repl, b"raw REPL; CTRL-B to exit\r\n>", 5)
    return _repl


def start(code):
    """Start a script in the raw REPL and return without waiting for it to end."""
    ser = repl()
    ser.reset_input_buffer()
    ser.write(code.encode() + b"\x04")
    if _read_until(ser, b"OK", 5)[-2:] != b"OK":
        raise RuntimeError("raw REPL did not accept the script")


def finish(timeout=10, interrupt=False):
    """Wait for (or interrupt) the running script; return (stdout, stderr)."""
    ser = repl()
    if interrupt:
        ser.write(b"\x03")
    out = _read_until(ser, b"\x04", timeout)[:-1]
    err = _read_until(ser, b"\x04", timeout)[:-1]
    _read_until(ser, b">", 5)
    return out.decode(errors="replace"), err.decode(errors="replace")


def run(code, timeout=15):
    start(code)
    return finish(timeout)


def close():
    for s in (_p7, _repl):
        if s is not None:
            try:
                s.close()
            except Exception:
                pass
