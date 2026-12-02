import benchio as b, binascii, time, json, struct
READ = '''import ubinascii, uctypes, struct
_e = uctypes.bytearray_at(0x200397bc, 4)
_bb = uctypes.bytearray_at(0x200428b8, 900)
print("##O", ubinascii.hexlify(oled_get_framebuffer()).decode())
print("##G", int(gpio_get(1) == HIGH), int(gpio_get(2) == HIGH), int(gpio_get(3) == HIGH), struct.unpack("<i", _e)[0])
print("##R", ubinascii.hexlify(bytes(_bb[135:150]) + bytes(_bb[210:225]) + bytes(_bb[285:300])).decode())
'''
POKE = '''import uctypes, struct
_e = uctypes.bytearray_at(0x200397bc, 4)
_e[0:4] = struct.pack("<i", struct.unpack("<i", _e)[0] + (%d))
'''
def read():
    out, err = b.run(READ, timeout=10)
    assert not err.strip(), err
    d = {}
    for l in out.split("\n"):
        l = l.strip()
        if l.startswith("##O"): d["oled"] = binascii.unhexlify(l.split()[1])
        elif l.startswith("##G"): g = list(map(int, l.split()[1:])); d["bits"] = g[:3]; d["count"] = g[0] + 2 * g[1] + 4 * g[2]; d["off"] = g[3]
        elif l.startswith("##R"): d["rows"] = binascii.unhexlify(l.split()[1])
    return d
def show(buf, W=128, H=32):
    for y in range(0, H, 2):
        print("".join("#" if (buf[(y // 8) * W + x] >> (y % 8)) & 1 else " " for x in range(W)).rstrip())
def detent(sign=1):
    for _ in range(2):
        out, err = b.run(POKE % (4 * sign), timeout=10); assert not err.strip(), err
        time.sleep(0.12)
