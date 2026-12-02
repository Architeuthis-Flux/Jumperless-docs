# Capturing what the board shows

`../_captures.json` is what a real Jumperless V5 showed on its LEDs while it ran each project's
MicroPython-tab script. `../_make_diagrams.py` replays it in the pictures, and refuses to run if a
script's connected rows no longer match the capture. To capture again, with the board plugged in and
the Serial CEO hub running (these scripts reach ports 5 and 7 through it and never open port 1):

    python3 capture_all.py            # every project, or: capture_all.py 5 8   (writes captures_raw.json here)
    python3 process_captures.py       # one loop per row + the ADC colour table -> ../_captures.json
    python3 ../_make_diagrams.py

Each script runs with its `time` swapped for a recorder that copies the connected rows out of the LED
buffer between short sleeps (`recorder.py`). The buffer addresses there belong to one firmware build,
see the comment above them. The scripts call `nodes_clear()` and set the top rail, so run this in a slot
you don't care about and put the rail back afterwards. The ADC table needs `sweep_raw.json`, which came
from stepping DAC 1 into an ADC row through the current sense shunt (the last block of the session that
made this; it is not in `capture_all.py`).

## The counter's OLED frames

`_captures.json` also has `counter`: the GPIO menu's counter screen at each count from 0 to 7, and the 3 rows'
LEDs with it. The menus can't be opened over USB, so open `Click` > `GPIO` > `BCD Counter` > `Count` by hand with
`GPIO 1`, `2` and `3` connected to rows 10, 15 and 20. The counter's screen follows the live pins, so each count
is put on them with `gpio_set()` over port 5 and the panel is read back with `oled_get_framebuffer()`
(`counter_helpers.py` has the read; port 7 answers `busy` while a menu is open). A wheel hold leaves the counter.
