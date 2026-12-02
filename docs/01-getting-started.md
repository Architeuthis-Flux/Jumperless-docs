# Getting Started

![guide-42](https://github.com/user-attachments/assets/e35c42e0-b23a-4203-a836-44f0991db7fc)

This page walks you through the first hour with a Jumperless V5. Each section ends with a little `Try it` box you can follow along with on the board. If you'd rather just poke at it and come back when something confuses you, that works too.

----

## What's in the box

- **The Jumperless.** obviously.
- **The probe.** Plugs into the socket on the right side of the board. It has a `Select` / `Measure` switch and two buttons, `Connect` (front) and `Remove` (rear).
- **A little breakout board and a ribbon cable.** It brings the DACs, GPIO, and a few other signals out to pin headers so you can clip a scope or meter to them. It's optional, you don't need it for anything on this page.
- **A sheet of stick-on rubber feet.** These are for the [3D printed stand](10-3d-stand.md), which isn't in the box because it doesn't fit.

Two things that are *not* in the box but you'll probably want: a [stand](10-3d-stand.md) and an [OLED](04-oled.md). The OLED copies everything the breadboard LEDs say into actual text, and a few interactions are easier with one. On rev 7 boards it plugs straight into the pin headers on the board; on rev 5 boards (Crowd Supply and Mouser) it goes on the breakout board.

----

## Plug it in

Plug in the USB-C and it will do a startup animation on the LEDs. That's it, it's on.

It also shows up on your computer as four serial ports. The first one is the main terminal, where the menu shows up when you type `m` and where most of the typed commands on this site go. You don't *need* the terminal for anything on this page, but it's useful to have open because everything the board prints on the LEDs gets printed there too. The easiest way to open it is [the App](03-app.md), but any serial terminal works (the baud rate doesn't matter).

Type `M` and it also shows up as a USB microphone, streaming `ADC 0` and `ADC 1` to your computer (it's off by default, and turning it on or off re-enumerates USB, so the serial ports drop for about 2 seconds).

When it boots it loads the last `slot` you were using, so your circuit is still there after a power cycle.

??? tip "Try it"
    1. Plug in the Jumperless and watch the startup animation.
    2. Open the first serial port in [the App](03-app.md) or a terminal.
    3. Type `m` to print the menu, or `?` to see the firmware version.

----

## The probe

Keep the switch on the probe set to `Select`. That's the normal probing mode.

![ProbeSelect](https://github.com/user-attachments/assets/1155f75a-f800-4bc0-ba6d-49e603ad39e2)

`Measure` turns the probe into a voltmeter: the `logo` goes purple, and touching any `row` reads its voltage on the OLED and in the terminal. It uses a temporary ADC connection that never gets saved, so you can poke around without changing your circuit.

**The probe is read by a resistive voltage divider**, so putting your fingers on the pads (or the back sides of the 4 risers that connect the `probe sense` boards to the main board) will give you weird readings. If taps land on the wrong row, run `Calibration` > `Probe Pads` from the click wheel menu and follow the prompts.

----

## Connecting rows

Click the `Connect` button on the probe.

![connectButton](https://github.com/user-attachments/assets/faedd0af-8ea6-4454-8f33-01ff478bb9e7)

The `logo` turns blue and the probe LEDs change.

![connect](https://github.com/user-attachments/assets/2040417f-64c3-41dd-a3d6-8c900e15445b)

Now tap two `row`s and they get connected. Connections are made in pairs (a `bridge`, see the [glossary](99-glossary.md)). When you've tapped the first `row`, the `logo` and the `Connect` text on the probe brighten to show you're `holding` it, and the next thing you tap connects to it. A wire shows up on the LEDs between them.

Anything can be an end of a bridge: breadboard rows, the rails (`+` and `-` pads at the ends of the rail strips), the Nano header pins, and the [special functions](#special-functions) pads by the logo.

- Click `Connect` while `holding` a row to drop it and start over.
- Click `Connect` while not `holding` anything to leave `Connect` mode and go back to `idle` (rainbow `logo`, all 3 probe LEDs on).
- Made a connection you didn't mean to? **Double-tap `Remove`** to undo it. See [Undo / Redo](#undo-redo).

??? tip "Try it"
    1. Click `Connect`. The logo turns blue.
    2. Tap `row 1`, then `row 5`. A wire appears between them.
    3. Tap `row 5` again, then the `-` pad on the bottom rail. Now rows 1 and 5 are both on `GND`, and the whole `net` shares one color.
    4. Click `Connect` again to get back to idle.

### Connecting with just the click wheel

You can also make connections without touching the probe to the board: `Click` > `Connect` > `Add` (or `Remove`), or just turn the wheel while you're already in `Connect` mode. Turning the wheel scrolls a cursor through every `node` (rows, Nano pins, rails, DACs, ADCs, GPIO, UART, current sense), `click` selects the one it's on, `hold` exits. The cursor hides itself after 5 seconds without a turn.

----

## Removing rows

Click the `Remove` button.

![removeButton](https://github.com/user-attachments/assets/7fc020b7-f5ce-48f6-99eb-4e9a753a0329)

The `logo` goes red.

![remove](https://github.com/user-attachments/assets/297e169f-f9f5-4151-8fa2-de41ab14492f)

Now tap a `row` (or swipe along a few) and it gets disconnected. It only removes that `node` and what's connected directly to it, not everything on the `net`. So tapping a `row 25` that's on `GND` doesn't clear everything on `GND`, but tapping the `-` rail pad does.

The special function pads work the same way in `Remove` mode: tap the pad, pick the function, and it's gone. Click `Remove` again to leave.

??? tip "Try it"
    1. Click `Remove`. The logo turns red.
    2. Tap `row 1`. The wire to row 5 disappears, and row 5 is still on `GND`.
    3. Tap the `-` pad on the bottom rail. Row 5 comes off `GND` too.
    4. Click `Remove` to get back to idle.

----

## Undo / Redo

Every change to your circuit gets recorded, and there are two ways back through it.

**Double-tap `Remove` to undo, double-tap `Connect` to redo.** The `logo` flashes yellow and the OLED shows what got reverted.

![](assets/Undo.png)

**To walk back further,** `click` the wheel, find `History`, and `click` in. Now turning the wheel scrubs through every change, two detents a step: clockwise steps back in time, counterclockwise steps forward. The breadboard updates live as you go so you can see each state, and the OLED shows where you are (`3/12`) and what that change was. `Click` the wheel (or press `Connect`) to keep where you stopped, `hold` (or press `Remove`) to go back to where you started.

In the terminal, `^` is undo and `&` is redo.

The history is saved with your slots, so it's still there after a power cycle. Undo only ever touches the live circuit.

??? tip "Try it"
    1. Connect `row 10` to `row 15`, then `row 15` to `row 20`.
    2. Double-tap `Remove`. The last wire disappears.
    3. Double-tap `Connect`. It comes back.
    4. `Click` the wheel, scroll to `History`, `click`, and turn the wheel back and forth. `Hold` to leave it where it was.

----

## The click wheel

![wheel copy](https://github.com/user-attachments/assets/d69a5425-7131-46e3-8c17-a38819edfc16)

There are two kinds of presses: `click` (short) and `hold` (long). In general a `click` is `yes` / `go in`, and a `hold` is `no` / `back` / `get me out of here`.

When I say `click`, it's more of a diagonal push toward the center of the board ([these encoders](https://lcsc.com/product-detail/Rotary-Encoders_Mitsumi-Electric-SIQ-02FVS3_C2925423.html) were meant to poke out a little from the side of a tablet).

`Click` to open the menu, turn to scroll, `click` to go into a submenu, `hold` to back out one level. The menu draws on the breadboard LEDs, and it's copied to the terminal and the [OLED](04-oled.md) if you have one. If the text on the LEDs is hard to read, turn up the brightness: `Display Options` > `Bright` > `Menu`, scroll to a level you like, and `click`.

??? tip "Try it"
    1. `Click` the wheel. The menu shows up on the LEDs (and the terminal).
    2. Turn it to scroll through `Rails`, `Connect`, `Parts`, `GPIO`, `Output`, `Show`, `Apps` and the rest.
    3. Scroll to `Display Options` > `Bright` > `Menu` and pick a brightness. `Click` to set it.
    4. `Hold` a couple of times to get all the way out.

----

## The menu

`Click` the wheel, or type `K` in the terminal. It's the same menu either way, and whichever one you opened it with, the other one works too.

On the breadboard it shows one row at a time. In the terminal it shows the whole thing as columns, the top level stays on the left and each submenu you go into adds a column to its right.

![the click wheel menu in the terminal, three columns deep at OLED > Show in Term](assets/verify/click-menu-terminal.png)

The arrow keys are the wheel:

- `↑` / `↓` is turning it
- `→` (or `Enter`, or `Space`) is a `click`
- `←` (or `Backspace`) is a `hold`, it backs out one level (at the top level it closes the menu)
- `q` (or `Esc`) closes it from anywhere

When you pick something, the columns go away and it leaves one line with what you picked, so it's still there when you scroll back:

```jython
OLED > Show in Term > On
```

The screens that ask for a value work the same way. For a voltage, `↑` / `↓` steps it 0.1 V, `Enter` sets it, and `←` cancels. For picking a row, `↑` / `↓` moves one `node` at a time.

Here's what's in the top level:

```jython
Rails             Top / Bottom / Both, then a voltage
Connect           Add / Remove, connecting with just the wheel
Parts             Place Part, Test Part, Remove Parts, Auto Scan
GPIO              Set Pins, BCD Counter
Output            Limits, GPIO, UART, Voltage (the DACs and rails)
Show              Digital, UART, I2C, Current, Voltage
Apps              Snake, uPython REPL, I2C Scan, OLED Images and a few more
Calibration       Probe Pads, Switch Thresh, DACs Calib, Full Test and a few more
Files             the file manager
Slots             Load, Clear, Save to
History           scrub back through every change
Display Options   Colors, Jumpers, Bright
OLED              Font, Display Size, Pins, StartUp Messge, Show in Term, Lock Connect, Connect On Boot, Connect
Routing Options   Stack
```

`Files` and `History` don't have a submenu, they open as soon as you `click` them (the `›` after a row in the terminal means there's more to pick after it).

`Connect` and `History` are covered above ([Connecting with just the click wheel](#connecting-with-just-the-click-wheel), [Undo / Redo](#undo-redo)), `Rails` and `Slots` are below ([Power](#power-rails-and-dacs), [Slots](#slots)). The rest have their own pages: [Parts](05.5-parts.md), [GPIO](05.7-gpio.md), [Calibration](05.8-calibration.md), [File Manager](08-file-manager.md) and [OLED](04-oled.md).

??? tip "Try it"
    1. Type `K` in the terminal. The menu shows up as a column with `Rails` highlighted.
    2. `↓` to `Slots`, then `→`. A second column shows `Load`, `Clear` and `Save to`.
    3. `←` to back out, then `q` to close it.
    4. Now `click` the wheel and turn it. The terminal follows along.

----

## Power: rails and DACs

There are four adjustable voltage sources: the `top rail`, the `bottom rail`, `DAC 0`, and `DAC 1`. All of them go from -8 V to +8 V.

**Rails** are the easiest. `Click` the wheel, pick `Rails`, then `Top`, `Bottom`, or `Both`. Turn the wheel to pick a voltage, `click` to set it, `hold` to cancel. The rail strips light up with the voltage (red for positive, blue for negative), and the `+` pads on the ends of the rails are now that voltage. The `-` pads are always `GND`.

**DACs** are the same idea: `Output` > `Voltage` > `DAC 0` / `DAC 1`, pick the voltage, then pick a row. You can also tap the `DAC` pad by the logo while probing (see [special functions](#special-functions)). By default `DAC 0` is busy powering the probe, so `DAC 1` is the one to reach for.

**Shortcut:** in `idle` mode, tap a rail `+` pad to highlight it, then `click` the wheel within 5 seconds to adjust that voltage right there (after that the `adjust?` goes away and a `click` opens the menu like nothing's highlighted). Same for a `DAC`, once it's connected to something. This shortcut is on by default only when an OLED is connected, because the OLED's `adjust?` hint is what makes it discoverable. To have it always on, put this in your [config](06-config.md):

Type it into the terminal, backtick and all (the backtick is the config command):

```jython
`[clickwheel] rail_click_adjust = always;
```

Rail and DAC voltages are saved with the `slot`, so each circuit keeps its own power settings.

??? tip "Try it"
    1. `Click` the wheel, pick `Rails` > `Top`, turn until it says `3.3`, and `click`. The top rail strip lights up.
    2. Click `Connect`, tap the top rail `+` pad, then `row 10`. Row 10 is now at 3.3 V.
    3. Flip the probe switch to `Measure` and touch row 10. The OLED / terminal reads about 3.3 V. Flip it back to `Select`.

----

## Special functions

The three pads next to the logo, `DAC`, `GPIO`, and `ADC`, are how you connect the internal stuff to your circuit. Tap one while probing and a chooser shows up on the breadboard LEDs (and the terminal / OLED), pick what you want, then tap the row to connect it to. If you were already `holding` a row, it connects there.

![gpioTapped](https://github.com/user-attachments/assets/0b0c45ff-b98e-4a45-87b3-d3cc5c7a4544)

Think of them as `node`s that are in a folder, so there didn't need to be a dedicated pad for each one.

```jython
DAC Pad
 └─ 0 1 [Tap the pads below the selection]
  └─ -8V  !:.:!  +8V [Tap the bottom pads or turn the clickwheel to pick a voltage] > [click Connect to confirm]
   └─ [Tap a row to connect it to]
```

```jython
GPIO Pad
 └─ ⁱ1⁰ ⁱ2⁰ ⁱ3⁰ ⁱ4⁰
    ₁5₀ ₁6₀ ₁7₀ ₁8₀ [Tap a number: left side for input, right side for output]
     └─ [Tap a row to connect it to]
```

```jython
ADC Pad
 └─ 0 1 2 3 4 P [Tap an ADC, 0-3 are the general purpose ±8 V ones]
  └─ [Tap a row to connect it to, and its voltage shows on the LEDs]
```

The four `user pads` (the two little guys and the two buildings) are shortcuts to a fixed set: `top guy` is `UART Tx`, `bottom guy` is `UART Rx`, and the two `buildings` are the current sense inputs `I+` and `I-`. You can reassign them in the [config](06-config.md) under `[logo_pads]`.

![userPads](https://github.com/user-attachments/assets/6925e9ed-fb6b-46a2-b377-205107df6a78)

??? tip "Try it"
    1. Click `Connect`, then tap the `GPIO` pad by the logo.
    2. Tap the right side of the `1` (output). Then tap `row 20`. `GPIO 1` is now driving row 20.
    3. Click `Connect` to go back to idle, and tap row 20 to highlight it. Now click `Connect` and watch the row toggle between high and low.
    4. Everything here is a normal connection, so `Remove` mode and undo work on it the same way.

----

## Measuring things

A few ways to see what your circuit is doing:

- **The probe's `Measure` switch.** Touch a row, read the voltage. Nothing gets saved.
- **The `ADC` pad.** Connect an ADC to a row and it stays there, showing the voltage on that row's LEDs and, if you highlight it, on the OLED / terminal. The ADCs read -8 V to +8 V.
- **The `Show` menu.** `Show` > `Voltage` / `Digital` / `Current` picks a measurement and a row to put it on from the wheel instead of the probe.
- **Current sense.** Tap the `building` pads in `Connect` mode to get `I+` (top) and `I-` (bottom). Put them on two different `net`s and a virtual wire with "marching ants" shows the current flowing between them. (The board also scans every wire in the background and puts ants on the ones with current flowing, which you can turn off with `[measurement] net_currents = 0;` in the [config](06-config.md).)

<video autoplay loop muted playsinline width="60%">
  <source src="https://github.com/user-attachments/assets/7fa478f0-bbdf-4d48-b6a3-dcb1a36f23d0" type="video/mp4">
  Your browser does not support the video tag.
</video>

!!! warning "`I+` and `I-` are shorted together internally"
    They're the two ends of a 2 Ω shunt resistor. You measure current in series so this is expected, but it's easy to forget. Treat this like your multimeter yelling at you when the probes are in the current holes and it's set to volts.

??? tip "Try it"
    1. Set the top rail to 3.3 V (`Rails` > `Top`, see [Power](#power-rails-and-dacs)), then put an LED and a resistor (anything 220 Ω to 1 kΩ) in series between `row 10` and `row 12`, LED long leg toward row 10.
    2. Click `Connect`, tap the top rail `+`, then `row 10`. Then tap the top `building` pad (`I+`) and `row 12`. Then tap the bottom `building` pad (`I-`) and the `-` rail pad.
    3. The LED lights, and the ants march from `I+` to `I-`. The OLED shows the current as soon as `I+` and `I-` are connected (the net is called `I Sense`), and tapping row 12 in idle mode shows it on the terminal too.

----

## Idle mode

Most of the time the probe isn't in a mode (rainbow `logo`), and there's a lot you can do from here:

![idle](https://github.com/user-attachments/assets/304d787a-c5f5-4da0-bd95-1a82bcdf83c1)

- **Tap a row to highlight its `net`.** The row you tapped gets a slightly different animation from the rest of the net.
- **Turn the click wheel** to walk the highlight along the rows, as if you tapped each one. In the terminal, `←` / `→` on an empty line do the same thing, and a `Space` on its own is a `click`.
- With an OLED, turning past the last header pin (or back past row 1) shows a few status pages (power, GPIO, ADC and system) with nothing highlighted, `[clickwheel] stats_pages` in the [config](06-config.md) changes that (`on`, `logo` for the pages plus the startup logo, or `off` for just the logo).
- **`Connect`** puts you in `Connect` mode already `holding` the row you tapped within 1 second of highlighting, and drops you back to idle once you've connected it to something. (If you got to the row by turning the wheel instead of tapping it, you start out holding nothing.)
- **`Remove`** flashes a warning on the highlighted net; press it again within a second or so and you're in `Remove` mode with that `node` already picked.
- The highlighted net's voltage and current print on the OLED and the terminal, whatever is on it. A `GPIO` input or an `ADC` on the net shows its reading too.
- If it has a **`GPIO` output** on it, `Connect` toggles it high / low.
- If it's a **rail or a DAC**, `click` the wheel within 5 seconds to [adjust the voltage](#power-rails-and-dacs).
- If it's a **`GPIO`**, a `click` within 1 second of highlighting it opens that pin's options (only with an OLED connected). See [GPIO](05.7-gpio.md).
- If it's a pin of a **placed part**, the OLED shows the part and pin name. See [Parts](05.5-parts.md).

??? tip "Try it"
    1. Tap any connected row. Its whole net lights up.

    ![a highlighted net on rows 40, 50 and 58](assets/verify/idle-highlight.png)
    2. Turn the wheel a few detents each way. The highlight walks along the rows.
    3. Press `Connect`, tap another row, and you're back in idle with a new wire.

----

## Slots

There are 8 `slot`s (0-7), and each one is a saved circuit: connections, rail and DAC voltages, GPIO setup, colors. Everything you do with the probe saves into the active slot automatically, so you don't have to save anything. Switching slots switches the whole circuit.

- `Click` > `Slots` > `Load` picks a slot to switch to.
- `Slots` > `Save to` copies the current circuit into another slot.
- `Slots` > `Clear` empties a slot.
- In the terminal, `<` cycles to the next slot (it wraps from 7 back to 0), and `<3` jumps to slot 3.

On boot it loads the last slot you had active. If you'd rather always start on one particular slot, set `[slots] boot_mode = fixed_slot;` and `boot_slot` in the [config](06-config.md).

The slot files are plain YAML on the board's filesystem, so you can also read and edit them by hand. See [File Manager](08-file-manager.md).

??? tip "Try it"
    1. With a few connections made, `click` > `Slots` > `Save to` > `1`.
    2. `Slots` > `Load` > `2`. Empty board (or whatever was in slot 2).
    3. `Slots` > `Load` > `1`. Your circuit is back.

----

## From the terminal

Everything above can also be done by typing. Open the first serial port ([the App](03-app.md) does this for you) and type `m` to print the menu. A few to know:

```jython
m           show the menu again
n           show the net list (what's connected to what)
K           the click wheel menu (arrow keys to move around)
+ 1-5,10-gnd   add connections
- 1-5       remove a connection
x           clear all connections
<           next slot (or <3 for slot 3)
p           MicroPython REPL
/           file manager (or /python_scripts/examples/gpio_basics.py to run a script)
U           show up as a USB drive
```

`p` and `/` take over the terminal, `Ctrl+Q` gets you back out of both. A script you run leaves whatever it connected on the board, `x` clears it.

Type `h` (or `help`) for the onboard help browser, `help [topic]` or `[command]?` for the docs on any one of them, and `e` to show more of the menu.

??? tip "Try it"
    1. Type `+ 1-5` and watch the wire appear on the board.
    2. Type `n` to see it in the net list.
    3. Type `- 1-5` to remove it.

![rows 1 and 5 connected, row 10 on GND, as the board draws it](assets/verify/terminal-plus-1-5-10-gnd.png)

----

## Where to go next

- **[Examples](08.5-examples.md)** - the MicroPython scripts and guided projects already on the board. A good next step is the 555 LED flasher project, which shows you where each part of a real circuit goes.
- **[Simple First Projects](02-simple-projects.md)** - 7 short scripts for an LED, a button, a pot, a photoresistor and a piezo.
- **[The App](03-app.md)** - the terminal, Wokwi import, and Arduino flashing from one place.
- **[OLED](04-oled.md)** - add a screen. Cheap, and it makes a lot of this easier.
- **[Arduino Stuff](05-arduino.md)** - drop a Nano in the header, flash it through the Jumperless, and let it send commands back.
- **[Parts](05.5-parts.md)** - tell the Jumperless what chips are in the board and it wires and labels them for you.
- **[GPIO](05.7-gpio.md)** - direction, pulls, PWM, and a binary counter, all from the board.
- **[MicroPython](08-micropython.md)** - script the circuit itself. [JumperIDE](https://ide.jumperless.org/) is the easiest way in.
- **[Config File](06-config.md)** - every setting, including the ones mentioned on this page.
- **[Debug Views](07-debugging.md)** - the net list, bridge array, and crossbar views for when something isn't doing what you expect.
- **[Automation & LLM Tools](07.5-automation.md)** - drive the board from scripts, an MCP server, or an agent skill.
- **[Glossary](99-glossary.md)** - what I mean by `net`, `node`, `row`, `bridge`, and `slot`.

And if you get stuck, ask in the [Discord](https://discord.gg/bvacV7r3FP). Seriously, even the dumb questions help me figure out what to put here.
