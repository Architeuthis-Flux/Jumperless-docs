# Checks for the Run button

`docs/jumperless-run.js` puts "Run this on your Jumperless" on the docs' code blocks. These are its checks, and what was measured in real Chrome on a real board, because the page is built around those measurements.

| Check | Needs | Covers |
|---|---|---|
| `python3 docs/runnable_blocks.py` | nothing | which blocks get a button |
| `node tests/run_button/test_repl.js` | Node | the raw REPL session against a stand-in board (`fake_board.js`) |
| `node tests/run_button/page_check.mjs <built site> [folder for screenshots]` | Node 22+, Chrome | the built page in headless Chrome against a stand-in `navigator.serial` (`fake_serial.js`) |

Build the site somewhere outside the repo first (`mkdocs build -d /tmp/site`).

The measurements below came from a fourth run, real Chrome on a real V5, driven by a bench script that is not in this repo.

## What real Chrome does

Measured 2026-12-03 with Chrome 158 on macOS and a V5 on firmware 5.7.11.8.

- **A pick is remembered as the board, not as a port.** Chrome stores `name`, `vendor_id`, `product_id`, `serial_number` (`JLV5port`, the same on every V5) and `usb_driver`. After one pick `getPorts()` gives all four ports, and `getInfo()` is the same for each.
- **Their order changes every time Chrome starts.** The REPL port was at index 3, 0, 0, 0, 2, 0 over six starts. Inside one run of Chrome it stayed put across a link, a reload, Back and a second tab.
- **`window.name` lives exactly as long as that order.** It survived a link, a reload and Back, and was empty in a new tab and after a restart with the tab restored. `sessionStorage`, `localStorage` and a session cookie all came back after the restart, so a place stored in any of them would be wrong. That is why the page keeps the REPL's place in `window.name`, and asks with the chooser when it has none.
- **The chooser can't be answered from a script.** DevTools' `DeviceAccess` domain enables and never fires for the serial chooser. The real-board run started from a profile that already had the stored entry.
- **Chrome takes the port exclusively when it opens it, but a program that already had it open keeps reading.** With another program on the REPL port too, 3 of 20 runs came through whole. The exclusive flag then stays on the port after Chrome closes it, for as long as the other program holds it, and Chrome's own next open is refused: 0 of 10.
- **A hidden page's timers run about a second late**, so a hidden page lets go of the port at once instead of after 10 s.

## What the board does

Same day, same board, on its MicroPython port.

- A script's output ends lines with a bare `\n`. The prompts use `\r\n`.
- `input()` and `sys.stdin.read(1)` get what is typed, Enter included, and `input()` echoes it.
- What is typed at a script that never reads it stays in the board's buffer and becomes the start of the next script (`junk` then `print(1)` gave `NameError: name 'junk'`). A Ctrl-C in front of the next script clears it, and 25 scripts in a row sent that way were never interrupted by it.
- On firmware 5.7.11.8 and earlier, Enter on an empty line at the normal prompt prints `SyntaxError: invalid syntax`, and it shows in the block's terminal. The page's handshake sends no Enter because of it.
- `print_chip_status()` wrote its 22 KB to the main port and nothing here, so a block whose point is that kind of firmware printout shows an empty terminal. `help()` and `nodes_help()` do write here, as plain text with no colour sequences in it. The terminal's colours were checked with a script's own `print("\x1b[38;5;208m...")`.
- Connecting took about 105 ms, a `print` 11 ms, Stop 6 ms. An 11 KB script and 27 KB of output arrived whole.

## Why the page never opens a port it isn't sure of

The firmware takes a rising DTR or RTS on the Arduino port (the 2nd one), more than 4 s after boot, for avrdude starting a flash (`checkDTRState()` in JumperlOS `src/tubes/AsyncPassthrough.cpp`). It pulses the Arduino's reset line and, with `autoconnect_flashing = 1` (the default), connects the UART to `D0` and `D1`. Measured: with nothing else holding that port, one close and open of it made `UART Tx - D0` and `UART Rx - D1` appear in the netlist. A second program opening it while another already held it did not (DTR was already up). So a reader who picks the 2nd port in the chooser would rewire their board, and a page that tried the ports one by one would do it for them.

## Not checked

A person picking the port in the chooser, and what the chooser shows for each port (Chrome stores only the product name, `Jumperless V5`). Windows, Linux and Edge: the page expects Windows to remember the one port (it then never asks again) and Linux to behave like the Mac.
