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
- **The chooser's text is Chrome's own, and on a Mac all four ports have the same name in it.** Each entry is the port's display name followed by the last part of its device path (`serial_chooser_controller.cc` in Chromium). On macOS the display name is the USB product name (`serial_device_enumerator_mac.cc`), which macOS repeats on every interface, so every entry reads `Jumperless V5` and only the path tells them apart: `cu.usbmodemJLV5port1`, `3`, `5`, `7`. The ports' own names (`Jumperless Main`, `JL Micropython REPL`) are in the board's USB descriptors and macOS has them (`kUSBString` in `ioreg`), but Chrome doesn't read them there. Linux also gets the product name. On Windows Chrome reads the interface's own description, so the names should show there (not checked). A page can't change any of it. It puts a hint beside the list while it is open.
- **The chooser can't be answered from a script.** DevTools' `DeviceAccess` domain enables and never fires for the serial chooser. The real-board run started from a profile that already had the stored entry.
- **Chrome takes the port exclusively when it opens it, but a program that already had it open keeps reading.** With another program on the REPL port too, 3 of 20 runs came through whole. The exclusive flag then stays on the port after Chrome closes it, for as long as the other program holds it, and Chrome's own next open is refused: 0 of 10.
- **A hidden page's timers run about a second late**, so a hidden page lets go of the port at once instead of after 10 s.
- **Read the Docs' CDN keeps the script and the stylesheet for 30 minutes** (`max-age=1800`) and did not drop them when the site was rebuilt: after a push the plain URLs went on serving the old files while the page itself was new. So `docs/runnable_blocks.py` puts one version stamp, made from both files, on both URLs (`jumperless-run.js?v=...`).

## Editing a block

Checked in headless Chrome 158 (`page_check.mjs` holds it there).

- `contenteditable="plaintext-only"` on the `<code>` is enough: Enter puts a newline character in the text, never a `<br>` or `<div>`, so `textContent` stays exactly what is shown and Run can send it. Undo is the browser's own.
- Once a block has been edited its colours are painted from its text as it is now, with the CSS Custom Highlight API (`::highlight()`): the code's own elements are not touched, which is what keeps the browser's undo. The classes are Pygments' and each one's colour is read from the theme, so an edited block looks like the others. A highlight can't be bold, so a bold class gets a hairline of its own colour beside each letter, and an edited block's comments are not italic.
- The Jumperless names come from `docs/lexers/jumperless_lexer.py` through the build (`runnable_blocks.py` puts them at the end of the page's body, outside the content that search indexes). On every runnable block of five pages the painted colours match the built ones for 99% of the characters. The 1% is about 50 newer function names (`usb_audio_enable`, `remove_part`...): the build colours pages with the copy in `jumperless_lexers/`, which has 200 functions, while `docs/lexers/` is rewritten from the API reference on every build and has more. So those names turn pink when their block is edited.
- On the live site Read the Docs adds its own script (`readthedocs-hotkeys`), which listens for keys on the whole page and cancels `d` (its "show what changed" key) unless the focus is in an input or a textarea. A `d` typed in a block never arrived. Keys typed in the code no longer travel up to the page. A local build doesn't have that script, so `page_check.mjs` puts a stand-in for it on the page.
- The theme starts every line with an empty `span.linenos`, 25px wide. A typed line has none, so in blocks that can be edited those spans are hidden and the code is moved over by the same 25px.
- Dim line numbers sit in that 25px, the ones a traceback counts (`File "<stdin>", line 23`). They are an element of their own beside the code, never part of its text, so Run, Save and Download still send only the code. The `<code>` element is what scrolls sideways, and the numbers stay where they are while it does.
- Run stays in the corner. When a block's first line is long enough to reach it, the button gets a row of its own above the code: that is 6 of the 114 runnable blocks on the API reference and none on Simple Projects. `Save to Jumperless`, `Download` and `Reset` are a row under the code that only appears once a block has been clicked into or run, so an untouched page looks the way it did.

## What the board does

Same day, same board, on its MicroPython port.

- A script's output ends lines with a bare `\n`. The prompts use `\r\n`.
- `input()` and `sys.stdin.read(1)` get what is typed, Enter included, and `input()` echoes it.
- What is typed at a script that never reads it stays in the board's buffer and becomes the start of the next script (`junk` then `print(1)` gave `NameError: name 'junk'`). A Ctrl-C in front of the next script clears it, and 25 scripts in a row sent that way were never interrupted by it.
- On firmware 5.7.11.8 and earlier, Enter on an empty line at the normal prompt prints `SyntaxError: invalid syntax`, and it shows in the block's terminal. The page's handshake sends no Enter because of it.
- On firmware 5.7.11.8 and earlier, `gpio_set_dir("GPIO_1", True)` raises `TypeError: can't convert str to int`: only `connect()` and the DAC calls took a node's name. Later firmware takes names in the GPIO, PWM and ADC calls too.
- `connect()` returns `None` whether or not the connection was made. A refused one (`connect("TOP_RAIL", "GPIO_1")`: the firmware won't tie a rail to a GPIO) says so on the main port only, so the block's terminal shows nothing.
- `print_chip_status()` wrote its 22 KB to the main port and nothing here, so a block whose point is that kind of firmware printout shows an empty terminal. `help()` and `nodes_help()` do write here, as plain text with no colour sequences in it. The terminal's colours were checked with a script's own `print("\x1b[38;5;208m...")`.
- The script that saves a file (`savePy()` in `jumperless-run.js`) was run on the board through its REPL, not through the browser: 129 bytes with quotes, backslashes, triple quotes, a tab and non-ASCII came back byte for byte, a second save without `replace` answered `exists` and left the file alone, and with `replace` it was replaced. `/python_scripts` is first on the board's import path (`Python_Proper.cpp`), which is why the page refuses names like `time` and `boot`.
- Connecting took about 105 ms, a `print` 11 ms, Stop 6 ms. An 11 KB script and 27 KB of output arrived whole.

## Why the page never opens a port it isn't sure of

The firmware takes a rising DTR or RTS on the Arduino port (the 2nd one), more than 4 s after boot, for avrdude starting a flash (`checkDTRState()` in JumperlOS `src/tubes/AsyncPassthrough.cpp`). It pulses the Arduino's reset line and, with `autoconnect_flashing = 1` (the default), connects the UART to `D0` and `D1`. Measured: with nothing else holding that port, one close and open of it made `UART Tx - D0` and `UART Rx - D1` appear in the netlist. A second program opening it while another already held it did not (DTR was already up). So a reader who picks the 2nd port in the chooser would rewire their board, and a page that tried the ports one by one would do it for them.

## Not checked

The chooser has since been used by hand on a Mac (every entry read `Jumperless V5`). Not checked: a save from the page's own button to a real board, and Windows, Linux and Edge: the page expects Windows to remember the one port (it then never asks again) and Linux to behave like the Mac.
