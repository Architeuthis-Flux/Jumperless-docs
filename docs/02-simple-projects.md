# Simple First Projects

These are tiny beginner projects for a Jumperless V5. The only physical parts you plug in are the components, the Jumperless makes the jumpers.

Each project has its wiring 2 ways, in tabs. `Probe` has you make the connections yourself by tapping them, then run a script that only does the blinking (or whatever that project does). `MicroPython` is one script that makes the connections too. The parts, the picture and what should happen are the same for both.

If you're reading this in Chrome or Edge on a computer, each script has a `Run this on your Jumperless` button in its corner. The first time, it asks which port to use. Choose the 3rd Jumperless port in that list (on a Mac it reads `port5`, and Windows may not put them in order, so if it says the port didn't answer, try the other ones). After that it just runs, on every page here. It asks again after you restart the browser, plug the board back in, or come back to the docs in a new tab.

Whatever the script prints shows up in a little terminal under it, and you can type in there too. While the script is running, what you type goes to it. After it stops, typing gets you the MicroPython prompt, so you can poke at things (try `gpio_get(2)`).

You can change a script right there in the page before you run it, `Reset` puts it back. `Save to Jumperless` keeps your version on the board in `/python_scripts`, and `Download` gives you the `.py` file.

They all loop forever, so the button turns into `Stop` while one is running. It keeps running if you go to another page, there's a `Stop` in the top right corner of every page.

You can also run them from [JumperIDE](https://ide.jumperless.org/) or from the MicroPython REPL ([Running an example](08.5-examples.md#running-an-example) has how to connect). Press `Run` again to stop one there, or `Ctrl+Q` if you're in the terminal. Only one thing can hold that port at a time, so disconnect JumperIDE before you use the buttons here.

`time`, `math` and all the Jumperless functions are already imported, so the scripts have no `import` lines.

In the `Probe` tabs every step is 2 or 3 taps in `Connect` mode. The `GPIO` and `ADC` pads are the ones next to the logo, and the `+` and `-` pads are at the ends of the rails (see [Connecting rows](01-getting-started.md#connecting-rows) and [Special functions](01-getting-started.md#special-functions) in Getting Started).

The `MicroPython` scripts start with `nodes_clear()`, which clears whatever you had connected. In the `Probe` tabs you take the last project's connections off yourself first: click `Remove` on the probe and tap each row you want disconnected, then click `Remove` again to leave ([Removing rows](01-getting-started.md#removing-rows) has pictures). `x` in the terminal clears everything at once.

The ones that print something also put it on the [OLED](04-oled.md) with `oled_print()`, which does nothing if you don't have one.

The row numbers here are just examples. If you put a part somewhere else, change the matching row numbers in the script, or tap that row instead. Rows 1 to 30 are the top half of the breadboard and 31 to 60 are the bottom half, so `row 30` and `row 31` are at opposite corners, and `row 25` and `row 55` are straight across the middle gap from each other.

The picture in each project shows where the parts go and which rows get connected, with the LEDs the way a real board showed them while it ran that script. Rows on `GND` and the rails are animated, a `GPIO` row is red while it's high and green while it's low, and an `ADC` row goes from green at 0V toward red as the voltage comes up ([Animations](09.8-odds-and-ends.md#animations) has the rest).

The part values are loose. Most projects have a "Don't have these parts?" box with the range that works and what else you can use.

They're in an order that changes as little on the breadboard as it can. Most of them only add a part to what the one before left there, and nothing comes out until project 12.

## 1. Blink an LED

Parts: an LED and a resistor (330Ω or anything close).

??? note "Don't have these parts?"
    - The resistor can be anything from about 100Ω to 1k, it only sets how bright the LED is.
    - Or leave it out. Every connection the Jumperless makes goes through its crossbar switches, and their resistance is enough to limit an LED on a 3.3V `GPIO` by itself. Put the LED in `row 11` and `row 12` as usual and connect `GPIO 1` to `row 11` instead of `row 10`.
    - Any color of LED works. Blue and white ones are dimmer at 3.3V.

Physical setup:

1. Put one end of the resistor in `row 10` and the other end in `row 11`.
2. Put the LED's long leg (`+`) in `row 11`.
3. Put the LED's short leg (`-`) in `row 12`.

![Where the parts go: the resistor from row 10 to row 11 and the LED in rows 11 and 12](assets/projects/project-01.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 10`.
    4. Tap `row 12`, then a rail's `-` pad.
    5. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    gpio_set_dir(1, OUTPUT)

    while True:
        gpio_set(1, HIGH)
        time.sleep(0.5)
        gpio_set(1, LOW)
        time.sleep(0.5)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    connect(GPIO_1, 10)
    connect(GND, 12)
    gpio_set_dir(1, OUTPUT)

    while True:
        gpio_set(1, HIGH)
        time.sleep(0.5)
        gpio_set(1, LOW)
        time.sleep(0.5)
    ```

`row 10` and `row 12` should light up as they get connected, and the LED should blink once a second. If it stays dark, the LED is probably in backwards, turn it around.

Go further:

- [Set up a pin](05.7-gpio.md#set-up-a-pin) - the same pin from the board with no script: direction, pulls and PWM from the click wheel or the probe
- [`gpio_set()`](09.5-micropythonAPIreference.md#gpio_set) and [`gpio_set_dir()`](09.5-micropythonAPIreference.md#gpio_set_dir) - everything they take
- [GPIO Animations](09.8-odds-and-ends.md#gpio-animations) - what the red and green on the row mean
- [Stopping a script](08-micropython.md#stopping-a-script) - the stop keys, and why `finally` runs

## 2. Fade an LED

Parts: the LED and resistor from project 1.

Physical setup: leave the LED and resistor in `row 10`, `11` and `12`.

![Where the parts go: the LED and resistor in rows 10, 11 and 12](assets/projects/project-02.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 10`.
    4. Tap `row 12`, then a rail's `-` pad.
    5. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    gpio_set_dir(1, OUTPUT)
    pwm(1, 1000, 0)

    try:
        while True:
            for level in range(0, 101):
                pwm_set_duty_cycle(1, level / 100)
                time.sleep(0.01)
            for level in range(100, -1, -1):
                pwm_set_duty_cycle(1, level / 100)
                time.sleep(0.01)
    finally:
        pwm_stop(1)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    connect(GPIO_1, 10)
    connect(GND, 12)
    gpio_set_dir(1, OUTPUT)
    pwm(1, 1000, 0)

    try:
        while True:
            for level in range(0, 101):
                pwm_set_duty_cycle(1, level / 100)
                time.sleep(0.01)
            for level in range(100, -1, -1):
                pwm_set_duty_cycle(1, level / 100)
                time.sleep(0.01)
    finally:
        pwm_stop(1)
    ```

The LED should fade up and back down every 2 seconds. The `finally` is there because PWM keeps running after a script stops, so without it `GPIO 1` would stay at whatever brightness it was on when you hit `Run`.

Go further:

- [PWM](05.7-gpio.md#pwm) - PWM from the click wheel, what a pin can actually do, and typing a frequency in
- [`pwm()`](09.5-micropythonAPIreference.md#pwm) - the frequency range, and the slow PWM under 10Hz
- [Seeing all the pins at once](05.7-gpio.md#seeing-all-the-pins-at-once) - the OLED page with every GPIO on it

## 3. Button Turns an LED On

Parts: the LED and resistor from project 1, and a tact switch.

??? note "Don't have these parts?"
    - Any pushbutton or switch works. One with 2 legs goes in `row 28` and `row 30`.
    - No switch at all: put one end of a wire in `row 30` and touch the other end to `row 28`.

Physical setup:

1. Leave the LED and resistor in `row 10`, `11` and `12`.
2. Put the tact switch across the middle gap, with its top legs in `row 28` and `row 30` and its bottom legs in `row 58` and `row 60` (it skips `row 29`).

![Where the parts go: the LED and resistor in rows 10 to 12, and the tact switch across the middle gap in rows 28, 30, 58 and 60](assets/projects/project-03.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 10`.
    4. Tap `row 12`, then a rail's `-` pad.
    5. Tap the `GPIO` pad, then the left side of the `2` (input), then `row 28`.
    6. Tap `row 30`, then a rail's `-` pad.
    7. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    gpio_set_dir(1, OUTPUT)
    gpio_set_dir(2, INPUT)
    gpio_set_pull(2, "PULLUP")

    while True:
        pressed = gpio_get(2) == LOW
        gpio_set(1, pressed)
        time.sleep(0.02)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    connect(GPIO_1, 10)
    connect(GND, 12)
    connect(GPIO_2, 28)
    connect(GND, 30)

    gpio_set_dir(1, OUTPUT)
    gpio_set_dir(2, INPUT)
    gpio_set_pull(2, "PULLUP")

    while True:
        pressed = gpio_get(2) == LOW
        gpio_set(1, pressed)
        time.sleep(0.02)
    ```

The LED should be on for as long as you hold the button.

**Why `== LOW`?** `gpio_get()` has 3 answers, `HIGH`, `LOW` and `FLOATING`, and only `HIGH` counts as true, so `not gpio_get(2)` can't tell a pressed button from a pin with nothing driving it.

The switch is where the reaction game in the [Examples](08.5-examples.md#interrupts) wants it, so that one runs with no changes after this.

Go further:

- [`gpio_get()`](09.5-micropythonAPIreference.md#gpio_get) and [`gpio_set_pull()`](09.5-micropythonAPIreference.md#gpio_set_pull) - the pulls, and when a read comes back `FLOATING`
- [Formatted Output and Custom Types](08-micropython.md#formatted-output-and-custom-types) - how `HIGH`, `LOW` and `FLOATING` behave in an `if`
- [Interrupts](08.5-examples.md#interrupts) - catching the press the instant it happens instead of checking in a loop, including the reaction game

## 4. Count Button Presses

Parts: the LED and resistor from project 1, and the tact switch from project 3.

Physical setup: leave the LED and resistor in `row 10`, `11` and `12`, and the tact switch in `row 28` and `row 30`.

![Where the parts go: the LED and resistor in rows 10 to 12, and the tact switch across the middle gap in rows 28, 30, 58 and 60](assets/projects/project-04.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 10`.
    4. Tap `row 12`, then a rail's `-` pad.
    5. Tap the `GPIO` pad, then the left side of the `2` (input), then `row 28`.
    6. Tap `row 30`, then a rail's `-` pad.
    7. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    gpio_set_dir(1, OUTPUT)
    gpio_set_dir(2, INPUT)
    gpio_set_pull(2, "PULLUP")

    count = 0
    was_pressed = False

    while True:
        pressed = gpio_get(2) == LOW
        if pressed and not was_pressed:
            count += 1
            gpio_set(1, count % 2)
            text = "presses = " + str(count)
            print(text)
            oled_print(text)
        was_pressed = pressed
        time.sleep(0.02)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    connect(GPIO_1, 10)
    connect(GND, 12)
    connect(GPIO_2, 28)
    connect(GND, 30)

    gpio_set_dir(1, OUTPUT)
    gpio_set_dir(2, INPUT)
    gpio_set_pull(2, "PULLUP")

    count = 0
    was_pressed = False

    while True:
        pressed = gpio_get(2) == LOW
        if pressed and not was_pressed:
            count += 1
            gpio_set(1, count % 2)
            text = "presses = " + str(count)
            print(text)
            oled_print(text)
        was_pressed = pressed
        time.sleep(0.02)
    ```

Each press should add 1 to the count and flip the LED. `was_pressed` is what makes a long press count once, without it the count would go up every 20ms for as long as you hold the button.

Go further:

- [Interrupts](08.5-examples.md#interrupts) - `pin_irq_basics.py` counts edges with an interrupt, so a press can't be missed between checks
- [Using the OLED from MicroPython](04-oled.md#using-the-oled-from-micropython) - text sizes, scrolling, and sending every `print()` to the OLED
- [`oled_print()`](09.5-micropythonAPIreference.md#oled_print) - everything it takes

## 5. Three-LED Traffic Light

Parts: 3 LEDs and 3 resistors.

??? note "Don't have these parts?"
    - Any 3 LEDs work, they don't have to be red, yellow and green.
    - The resistors are the same as in project 1: anything from about 100Ω to 1k, or none.

Physical setup:

1. Red LED: the one from project 1, still in `row 10`, `11` and `12`.
2. Yellow LED: resistor from `row 15` to `row 16`, long leg in `row 16`, short leg in `row 17`.
3. Green LED: resistor from `row 20` to `row 21`, long leg in `row 21`, short leg in `row 22`.

![Where the parts go: 3 LEDs with their resistors, in rows 10 to 12, 15 to 17 and 20 to 22](assets/projects/project-05.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 10`.
    4. Tap the `GPIO` pad, then the right side of the `2` (output), then `row 15`.
    5. Tap the `GPIO` pad, then the right side of the `3` (output), then `row 20`.
    6. Tap `row 12`, then a rail's `-` pad.
    7. Tap `row 17`, then a rail's `-` pad.
    8. Tap `row 22`, then a rail's `-` pad.
    9. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    for pin in [1, 2, 3]:
        gpio_set_dir(pin, OUTPUT)

    while True:
        gpio_set(1, HIGH); gpio_set(2, LOW);  gpio_set(3, LOW)
        time.sleep(2)
        gpio_set(1, LOW);  gpio_set(2, LOW);  gpio_set(3, HIGH)
        time.sleep(2)
        gpio_set(1, LOW);  gpio_set(2, HIGH); gpio_set(3, LOW)
        time.sleep(0.5)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    connect(GPIO_1, 10)
    connect(GPIO_2, 15)
    connect(GPIO_3, 20)
    connect(GND, 12)
    connect(GND, 17)
    connect(GND, 22)

    for pin in [1, 2, 3]:
        gpio_set_dir(pin, OUTPUT)

    while True:
        gpio_set(1, HIGH); gpio_set(2, LOW);  gpio_set(3, LOW)
        time.sleep(2)
        gpio_set(1, LOW);  gpio_set(2, LOW);  gpio_set(3, HIGH)
        time.sleep(2)
        gpio_set(1, LOW);  gpio_set(2, HIGH); gpio_set(3, LOW)
        time.sleep(0.5)
    ```

The LEDs should go red, green, yellow and around again like a traffic light.

Go further:

- [Net List](07-debugging.md#net-list) - enter `n` in the menu to see what's connected to what
- [Logic Gates 101](08.5-examples.md#logic-gates-101) - the same 3 GPIOs driving and reading a real chip
- [Slots](01-getting-started.md#slots) - keep this circuit in one slot and the next project in another

## 6. Count in Binary

Parts: the 3 LEDs and 3 resistors from project 5.

Physical setup: leave the LEDs where project 5 put them, red in `row 10`, `11` and `12`, yellow in `row 15`, `16` and `17`, green in `row 20`, `21` and `22`.

![Where the parts go: 3 LEDs with their resistors, in rows 10 to 12, 15 to 17 and 20 to 22](assets/projects/project-06.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 10`.
    4. Tap the `GPIO` pad, then the right side of the `2` (output), then `row 15`.
    5. Tap the `GPIO` pad, then the right side of the `3` (output), then `row 20`.
    6. Tap `row 12`, then a rail's `-` pad.
    7. Tap `row 17`, then a rail's `-` pad.
    8. Tap `row 22`, then a rail's `-` pad.
    9. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    for pin in [1, 2, 3]:
        gpio_set_dir(pin, OUTPUT)

    count = 0

    while True:
        ones = count & 1
        twos = (count >> 1) & 1
        fours = (count >> 2) & 1
        gpio_set(1, ones)
        gpio_set(2, twos)
        gpio_set(3, fours)
        text = str(count) + " = " + str(fours) + str(twos) + str(ones)
        print(text)
        oled_print(text)
        count = (count + 1) % 8
        time.sleep(1)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    connect(GPIO_1, 10)
    connect(GPIO_2, 15)
    connect(GPIO_3, 20)
    connect(GND, 12)
    connect(GND, 17)
    connect(GND, 22)

    for pin in [1, 2, 3]:
        gpio_set_dir(pin, OUTPUT)

    count = 0

    while True:
        ones = count & 1
        twos = (count >> 1) & 1
        fours = (count >> 2) & 1
        gpio_set(1, ones)
        gpio_set(2, twos)
        gpio_set(3, fours)
        text = str(count) + " = " + str(fours) + str(twos) + str(ones)
        print(text)
        oled_print(text)
        count = (count + 1) % 8
        time.sleep(1)
    ```

The LEDs should count from 0 to 7 in binary, one step a second, with red worth 1, yellow worth 2 and green worth 4.

You can also do this one with no script at all. Once the 3 `GPIO`s are connected (the taps in the `Probe` tab, or run the `MicroPython` script and stop it, the connections stay), the counter in the GPIO menu drives the same pins from the click wheel:

1. With the probe idle, tap `row 10` to highlight it. The OLED should show `GPIO 1 out` and its level, with an `options?` tag.

    ![the OLED showing GPIO 1 out on a row, LOW, with the options? tag](assets/verify/gpio-oled-options-card.png)

2. While the tag is showing, press `Remove` on the probe (or `click` the wheel) and the pin's options open. Turn to `BCD`.

    ![the options for a GPIO, on BCD, with the current count](assets/verify/gpio-oled-options-bcd.png)

3. `Click`. The OLED shows the pins across the top with their levels under them, and the count.

    ![the counter on the OLED counting from 0 to 7, with the 3 rows and the LEDs on them following](assets/projects/project-06-counter.svg)

4. Turn the wheel. Clockwise counts up, and the 3 LEDs follow. `Click` or `hold` to leave.

The first 2 screens are from the [GPIO](05.7-gpio.md#the-counter) page (another pin, another count). The counter is this project's own, with the rows and LEDs under it at each count (`GPIO 1` is the lowest bit). `Click` > `GPIO` > `BCD Counter` > `Count` gets to the same place from the menu. If it counts on some other pins, `GPIO` > `BCD Counter` > `Range` > `Routed` sets it to the ones you just connected.

Go further:

- [The counter](05.7-gpio.md#the-counter) - its `Range` setting, and counting with the logo pads so no menu is open
- [Status pages](04-oled.md#status-pages) - all ten GPIOs live on the OLED while it counts
- [Logic Gates 101](08.5-examples.md#logic-gates-101) - something for the counter to drive

## 7. Fade an RGB LED

Parts: a common cathode RGB LED and 3 resistors (330Ω or anything close).

??? note "Don't have these parts?"
    - 3 separate LEDs do the same job: long legs in `row 3`, `5` and `6`, and all 3 short legs in `row 4`.
    - The resistors are the same as in project 1: anything from about 100Ω to 1k, or none (then connect the `GPIO`s to `row 3`, `5` and `6`).
    - A common anode RGB LED (longest leg is `+`) needs `row 4` on the top rail at 3.3V instead of `GND`, and then the levels are upside down: 0 is full brightness.

Physical setup:

1. Put the RGB LED in `row 3`, `4`, `5` and `6`, with its longest leg in `row 4`.
2. Put the resistors across the middle gap: one from `row 3` to `row 33`, one from `row 5` to `row 35`, and one from `row 6` to `row 36`.

![Where the parts go: the RGB LED in rows 3 to 6, and 3 resistors across the middle gap to rows 33, 35 and 36](assets/projects/project-07.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 33`.
    4. Tap the `GPIO` pad, then the right side of the `3` (output), then `row 35`.
    5. Tap the `GPIO` pad, then the right side of the `5` (output), then `row 36`.
    6. Tap `row 4`, then a rail's `-` pad.
    7. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    RED = 1      # the GPIO each color is on
    GREEN = 3
    BLUE = 5

    pwm(RED, 1000, 1)
    pwm(GREEN, 1000, 0)
    pwm(BLUE, 1000, 0)

    try:
        while True:
            for fading, rising in [(RED, GREEN), (GREEN, BLUE), (BLUE, RED)]:
                for level in range(0, 101):
                    pwm_set_duty_cycle(fading, 1 - level / 100)
                    pwm_set_duty_cycle(rising, level / 100)
                    time.sleep(0.02)
    finally:
        pwm_stop(RED)
        pwm_stop(GREEN)
        pwm_stop(BLUE)
    ```

=== "MicroPython"

    ```jython
    RED = 1      # the GPIO each color is on
    GREEN = 3
    BLUE = 5

    nodes_clear()
    connect(GPIO_1, 33)
    connect(GPIO_3, 35)
    connect(GPIO_5, 36)
    connect(GND, 4)

    pwm(RED, 1000, 1)
    pwm(GREEN, 1000, 0)
    pwm(BLUE, 1000, 0)

    try:
        while True:
            for fading, rising in [(RED, GREEN), (GREEN, BLUE), (BLUE, RED)]:
                for level in range(0, 101):
                    pwm_set_duty_cycle(fading, 1 - level / 100)
                    pwm_set_duty_cycle(rising, level / 100)
                    time.sleep(0.02)
    finally:
        pwm_stop(RED)
        pwm_stop(GREEN)
        pwm_stop(BLUE)
    ```

The LED should drift from red to green to blue and back to red, about 6 seconds a lap. If the colors come out in a different order, your LED has its legs in a different order, so swap the numbers at the top.

Go further:

- [Pins that share a timer](05.7-gpio.md#pins-that-share-a-timer) - why the script uses `GPIO 1`, `3` and `5`
- [Graphic Overlays](09.5-micropythonAPIreference.md#graphic-overlays) - drawing in color on the breadboard's own LEDs from a script
- [Utilities](08.5-examples.md#utilities) - `test_neopixel.py` drives a strip of addressable LEDs

## 8. Beep a Speaker or Piezo

Parts: a small speaker, a passive piezo buzzer, or a piezo disc.

??? note "Don't have these parts?"
    - A small speaker, a passive buzzer, a piezo disc or an old earbud all work.
    - It doesn't have to go across the gap. Any 2 rows work if you change the 25 and 55 in the script, or tap those rows instead.

Physical setup: put it across the middle gap, with one leg in `row 25` and the other in `row 55`.

![Where the parts go: the speaker or piezo across the middle gap, in rows 25 and 55](assets/projects/project-08.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 25`.
    4. Tap `row 55`, then a rail's `-` pad.
    5. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    try:
        while True:
            pwm(1, 2000, 0.5)
            time.sleep(0.2)
            pwm_stop(1)
            time.sleep(0.8)
    finally:
        pwm_stop(1)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    connect(GPIO_1, 25)
    connect(GND, 55)

    try:
        while True:
            pwm(1, 2000, 0.5)
            time.sleep(0.2)
            pwm_stop(1)
            time.sleep(0.8)
    finally:
        pwm_stop(1)
    ```

It should beep once a second. That's the same spot the stylophone in the [Examples](08.5-examples.md#interactive) uses, so you can go straight to playing notes with the probe.

Go further:

- [Interactive](08.5-examples.md#interactive) - the stylophone, and the other examples you play with the probe
- [`pwm_set_frequency()`](09.5-micropythonAPIreference.md#pwm_set_frequency) - changing the pitch without stopping the tone
- [Typing the frequency in](05.7-gpio.md#typing-the-frequency-in) - setting an exact frequency on the board

## 9. Read a Potentiometer

Parts: a 10k potentiometer.

??? note "Don't have these parts?"
    - Any pot from 1k up works (10k, 50k, 100k, whatever). The value doesn't matter because all it does is divide the 3.3V.
    - A small trimmer with its legs right next to each other goes in `row 40`, `41` and `42`. Change the 42 and 44 in the script to 41 and 42, or tap those rows instead.

Physical setup:

1. Put one outside leg in `row 40`.
2. Put the middle leg in `row 42`.
3. Put the other outside leg in `row 44`.

The usual pots have their legs 2 rows apart, which is why it skips `row 41` and `row 43`.

![Where the parts go: the pot's 3 legs in rows 40, 42 and 44](assets/projects/project-09.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the top rail's `+` pad, then `row 40`.
    4. Tap the `ADC` pad, then the `0`, then `row 42`.
    5. Tap `row 44`, then a rail's `-` pad.
    6. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    dac_set(TOP_RAIL, 3.3)

    while True:
        voltage = adc_get(0)
        text = "pot = " + str(round(voltage, 3)) + "V"
        print(text)
        oled_print(text)
        time.sleep(0.25)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    dac_set(TOP_RAIL, 3.3)
    connect(TOP_RAIL, 40)
    connect(ADC0, 42)
    connect(GND, 44)

    while True:
        voltage = adc_get(0)
        text = "pot = " + str(round(voltage, 3)) + "V"
        print(text)
        oled_print(text)
        time.sleep(0.25)
    ```

Turning the knob should print a voltage from about 0V to about 3.3V.

Go further:

- [Measuring things](01-getting-started.md#measuring-things) - reading a voltage with no script: the probe's `Measure` switch, the `ADC` pad, and the `Show` menu
- [`adc_get()`](09.5-micropythonAPIreference.md#adc_get) - the channels and what each one can read
- [Power: rails and DACs](01-getting-started.md#power-rails-and-dacs) - setting the rails and the DACs from the wheel
- [ADC Animations](09.8-odds-and-ends.md#adc-animations) - the colors an `ADC` row goes through

## 10. Dim an LED with the Pot

Parts: the LED and resistor from project 1, and the pot from project 9.

Physical setup: leave the LED and resistor in `row 10`, `11` and `12`, and the pot in `row 40`, `42` and `44`.

![Where the parts go: the LED and resistor in rows 10 to 12 and the pot in rows 40, 42 and 44](assets/projects/project-10.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 10`.
    4. Tap `row 12`, then a rail's `-` pad.
    5. Tap the top rail's `+` pad, then `row 40`.
    6. Tap the `ADC` pad, then the `0`, then `row 42`.
    7. Tap `row 44`, then a rail's `-` pad.
    8. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    dac_set(TOP_RAIL, 3.3)

    pwm(1, 1000, 0)

    try:
        while True:
            level = min(max(adc_get(0) / 3.3, 0), 1)
            pwm_set_duty_cycle(1, level)
            text = "brightness = " + str(round(level * 100)) + "%"
            print(text)
            oled_print(text)
            time.sleep(0.1)
    finally:
        pwm_stop(1)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    dac_set(TOP_RAIL, 3.3)

    connect(GPIO_1, 10)
    connect(GND, 12)
    connect(TOP_RAIL, 40)
    connect(ADC0, 42)
    connect(GND, 44)

    pwm(1, 1000, 0)

    try:
        while True:
            level = min(max(adc_get(0) / 3.3, 0), 1)
            pwm_set_duty_cycle(1, level)
            text = "brightness = " + str(round(level * 100)) + "%"
            print(text)
            oled_print(text)
            time.sleep(0.1)
    finally:
        pwm_stop(1)
    ```

The LED should follow the knob from off to full brightness. The `min()` and `max()` are there because a reading can come out slightly under 0V or over 3.3V, and `pwm_set_duty_cycle()` stops the script with a `ValueError` for anything outside 0 to 1.

(This is kinda a stupid way to dim an LED. It's here to show an `ADC` reading driving PWM, the way you'd actually do it is in the box below.)

??? note "The sane way: the pot in series with the LED"
    A pot is a variable resistor, so it can sit between the rail and the LED and dim it by itself, with no script running. Same parts in the same places, `row 44` just isn't connected to anything.

    === "Probe"

        1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
        2. `Click` > `Rails` > `Top`, turn until it says 3.3, and `click`.
        3. Click `Connect` on the probe.
        4. Tap the top rail's `+` pad, then `row 40`.
        5. Tap `row 42`, then `row 10`.
        6. Tap `row 12`, then a rail's `-` pad.
        7. Click `Connect` again to go back to idle.

    === "MicroPython"

        ```jython
        nodes_clear()
        dac_set(TOP_RAIL, 3.3)
        connect(TOP_RAIL, 40)
        connect(42, 10)
        connect(GND, 12)
        ```

    Turning the knob should dim the LED from full brightness to barely lit, and it keeps working after the script ends because the connections stay. Most of the change is at one end of a 10k pot, a 1k one spreads it out more.

Go further:

- [`pwm_set_duty_cycle()`](09.5-micropythonAPIreference.md#pwm_set_duty_cycle) - the rest of the PWM functions are next to it
- [Net Current Scan API](09.5-micropythonAPIreference.md#net-current-scan-api) - the Jumperless measures the current through every connection, so with the pot in series a script can read what the LED is drawing (PWM rows read `None`)
- [Measuring things](01-getting-started.md#measuring-things) - `Show` > `Current` measures it from the menu

## 11. Change the Pitch with the Pot

Parts: the speaker or piezo from project 8 and the pot from project 9.

Physical setup: leave the speaker or piezo in `row 25` and `row 55`, and the pot in `row 40`, `42` and `44`.

![Where the parts go: the speaker or piezo in rows 25 and 55 and the pot in rows 40, 42 and 44](assets/projects/project-11.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 25`.
    4. Tap `row 55`, then a rail's `-` pad.
    5. Tap the top rail's `+` pad, then `row 40`.
    6. Tap the `ADC` pad, then the `0`, then `row 42`.
    7. Tap `row 44`, then a rail's `-` pad.
    8. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    dac_set(TOP_RAIL, 3.3)

    try:
        while True:
            level = min(max(adc_get(0) / 3.3, 0), 1)
            frequency = round(200 + level * 1800)
            pwm(1, frequency, 0.5)
            text = str(frequency) + "Hz"
            print(text)
            oled_print(text)
            time.sleep(0.1)
    finally:
        pwm_stop(1)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    dac_set(TOP_RAIL, 3.3)

    connect(GPIO_1, 25)
    connect(GND, 55)
    connect(TOP_RAIL, 40)
    connect(ADC0, 42)
    connect(GND, 44)

    try:
        while True:
            level = min(max(adc_get(0) / 3.3, 0), 1)
            frequency = round(200 + level * 1800)
            pwm(1, frequency, 0.5)
            text = str(frequency) + "Hz"
            print(text)
            oled_print(text)
            time.sleep(0.1)
    finally:
        pwm_stop(1)
    ```

Turning the knob should sweep the tone from 200Hz to 2kHz. The next project swaps the pot for a photoresistor and a 10k resistor on the same rows. Run this one again with those in and the pitch follows the light instead.

The [stylophone](08.5-examples.md#interactive) example plays notes on the same speaker or piezo from the probe's pads, with nothing to move.

Go further:

- [Interactive](08.5-examples.md#interactive) - the stylophone and the other examples that take input from the probe
- [Clickwheel](09.5-micropythonAPIreference.md#clickwheel) - reading the click wheel from a script, for a knob with no pot at all
- [Pins that share a timer](05.7-gpio.md#pins-that-share-a-timer) - what happens when 2 tones are on neighboring GPIOs

## 12. Simple Night Light

Parts: the LED and resistor from project 1, a photoresistor, and a 10k resistor.

??? note "Don't have these parts?"
    - The 10k can be anything from about 1k to 100k. It sets where the reading sits in your room's light, so if the LED never switches, try another resistor or change the 1.5 in the script.
    - No photoresistor: leave the pot from project 9 in. It's on the same 3 rows, and turning it past 1.5V switches the LED.

Physical setup:

1. Leave the LED and resistor in `row 10`, `11` and `12`.
2. Take the pot out and put the photoresistor between `row 40` and `row 42` (where the pot's first 2 legs were).
3. Put the 10k resistor between `row 42` and `row 44`.

![Where the parts go: the LED and resistor in rows 10 to 12, the photoresistor in rows 40 and 42, and the 10k resistor in rows 42 and 44](assets/projects/project-12.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 10`.
    4. Tap `row 12`, then a rail's `-` pad.
    5. Tap the top rail's `+` pad, then `row 40`.
    6. Tap the `ADC` pad, then the `0`, then `row 42`.
    7. Tap `row 44`, then a rail's `-` pad.
    8. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    dac_set(TOP_RAIL, 3.3)

    gpio_set_dir(1, OUTPUT)

    while True:
        voltage = adc_get(0)
        gpio_set(1, voltage < 1.5)
        text = "light = " + str(round(voltage, 3)) + "V"
        print(text)
        oled_print(text)
        time.sleep(0.1)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    dac_set(TOP_RAIL, 3.3)

    connect(GPIO_1, 10)
    connect(GND, 12)
    connect(TOP_RAIL, 40)
    connect(ADC0, 42)
    connect(GND, 44)

    gpio_set_dir(1, OUTPUT)

    while True:
        voltage = adc_get(0)
        gpio_set(1, voltage < 1.5)
        text = "light = " + str(round(voltage, 3)) + "V"
        print(text)
        oled_print(text)
        time.sleep(0.1)
    ```

The LED should turn on when you cover the photoresistor with your finger. If it never switches, look at what it prints in the light and in the dark and change the 1.5 to something in between.

Go further:

- [Measuring a part](08.6-measuring-a-part.md) - doing this properly: working out what an unknown light sensor is with the ADCs and a DAC
- [The basics](08.5-examples.md#the-basics) - `voltage_monitor.py` puts an `ADC` reading on the OLED and nothing else

## 13. Read the Temperature

Parts: a 10k NTC thermistor and a 10k resistor.

??? note "Don't have these parts?"
    - A thermistor of another value works if you change the numbers at the top of the script: `NOMINAL` is its resistance at 25C, and `FIXED` is the resistor next to it (use one close to `NOMINAL`).
    - No thermistor: the pot from project 9 on the same rows lets you turn the "temperature" by hand, which at least shows the math working.

Physical setup:

1. Take the photoresistor out and put the thermistor in its place, between `row 40` and `row 42`.
2. Leave the 10k resistor between `row 42` and `row 44`.

![Where the parts go: the thermistor in rows 40 and 42 and the 10k resistor in rows 42 and 44](assets/projects/project-13.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the top rail's `+` pad, then `row 40`.
    4. Tap the `ADC` pad, then the `0`, then `row 42`.
    5. Tap `row 44`, then a rail's `-` pad.
    6. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    FIXED = 10000      # the resistor in rows 42 and 44
    NOMINAL = 10000    # the thermistor at 25C
    BETA = 3950        # the thermistor's B value

    dac_set(TOP_RAIL, 3.3)

    while True:
        voltage = min(max(adc_get(0), 0.01), 3.29)
        thermistor = FIXED * (3.3 / voltage - 1)
        kelvin = 1 / (1 / 298.15 + math.log(thermistor / NOMINAL) / BETA)
        text = str(round(kelvin - 273.15, 1)) + "C"
        print(text)
        oled_print(text)
        time.sleep(0.5)
    ```

=== "MicroPython"

    ```jython
    FIXED = 10000      # the resistor in rows 42 and 44
    NOMINAL = 10000    # the thermistor at 25C
    BETA = 3950        # the thermistor's B value

    nodes_clear()
    dac_set(TOP_RAIL, 3.3)
    connect(TOP_RAIL, 40)
    connect(ADC0, 42)
    connect(GND, 44)

    while True:
        voltage = min(max(adc_get(0), 0.01), 3.29)
        thermistor = FIXED * (3.3 / voltage - 1)
        kelvin = 1 / (1 / 298.15 + math.log(thermistor / NOMINAL) / BETA)
        text = str(round(kelvin - 273.15, 1)) + "C"
        print(text)
        oled_print(text)
        time.sleep(0.5)
    ```

It should print the room's temperature in Celsius, and climb when you pinch the thermistor. 3950 is the usual B value for the 10k thermistors in parts kits, if the datasheet for yours gives a different one, change `BETA`.

Go further:

- [Measuring a part](08.6-measuring-a-part.md#current) - why reading both ends of a known resistor beats the current sensor for small currents
- [JFS](09.6-jfs.md) - writing the readings to a file on the board
- [Status pages](04-oled.md#status-pages) - the `ADC` readings on the OLED with no script running

## 14. Time a Capacitor

Parts: a 10k resistor and an electrolytic capacitor, anything from 10µF to 100µF.

??? note "Don't have these parts?"
    - Other capacitors work if you change the resistor so the two multiplied together come to between about 0.1 and 1 second: 1µF wants 100k, 1000µF wants 1k. Set `RESISTOR` in the script to whatever you used.
    - A capacitor with no stripe (ceramic or film) can go in either way round.

Physical setup:

1. Put the 10k resistor between `row 45` and `row 46`.
2. Put the capacitor's long leg (`+`) in `row 46` and its short leg (the side with the stripe) in `row 47`.

![Where the parts go: the 10k resistor in rows 45 and 46 and the capacitor in rows 46 and 47](assets/projects/project-14.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the `GPIO` pad, then the right side of the `1` (output), then `row 45`.
    4. Tap the `ADC` pad, then the `0`, then `row 46`.
    5. Tap `row 47`, then a rail's `-` pad.
    6. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    RESISTOR = 10000

    gpio_set_dir(1, OUTPUT)

    while True:
        gpio_set(1, LOW)
        time.sleep(5)
        start = time.ticks_ms()
        gpio_set(1, HIGH)
        while adc_get(0) < 2.08 and time.ticks_diff(time.ticks_ms(), start) < 10000:
            pass
        seconds = time.ticks_diff(time.ticks_ms(), start) / 1000
        text = str(round(seconds, 2)) + "s = " + str(round(seconds / RESISTOR * 1000000)) + "uF"
        print(text)
        oled_print(text)
    ```

=== "MicroPython"

    ```jython
    RESISTOR = 10000

    nodes_clear()
    connect(GPIO_1, 45)
    connect(ADC0, 46)
    connect(GND, 47)
    gpio_set_dir(1, OUTPUT)

    while True:
        gpio_set(1, LOW)
        time.sleep(5)
        start = time.ticks_ms()
        gpio_set(1, HIGH)
        while adc_get(0) < 2.08 and time.ticks_diff(time.ticks_ms(), start) < 10000:
            pass
        seconds = time.ticks_diff(time.ticks_ms(), start) / 1000
        text = str(round(seconds, 2)) + "s = " + str(round(seconds / RESISTOR * 1000000)) + "uF"
        print(text)
        oled_print(text)
    ```

Every lap it empties the capacitor for 5 seconds, then times how long `GPIO 1` takes to fill it to 2.08V through the resistor, which is 63% of 3.3V. That time is the resistance times the capacitance, so dividing it by the resistance gives the capacitance. It should land near the number printed on the capacitor (they're only good to 20% or so). If it says 10 seconds, the voltage never got there, so check the capacitor's legs.

Go further:

- [555 LED Flasher](08.5-examples.md#555-led-flasher) - a guided project that works out its capacitor's value from the blink
- [Test Part](05.5-parts.md#test-part) - the Jumperless measuring a part in place for you
- [Measuring things](01-getting-started.md#measuring-things) - watching the capacitor's row with the probe on `Measure`

## 15. Measure a Diode

Parts: a 10k resistor and a diode (a 1N4148, a 1N4007, or any LED).

??? note "Don't have these parts?"
    - Any diode works, and so does any LED, or the base and emitter legs of a transistor.
    - The 10k can be anything from 1k to 100k. A smaller one pushes more current through the diode and the reading comes up a little.

Physical setup:

1. Take the LED and its resistor out, and put the 10k resistor between `row 10` and `row 11`.
2. Put the diode between `row 11` and `row 12`, with its stripe toward `row 12`.

![Where the parts go: the 10k resistor in rows 10 and 11 and the diode in rows 11 and 12](assets/projects/project-15.svg)

=== "Probe"

    1. Clear the last project's connections (click `Remove` and tap its rows, or `x` in the terminal).
    2. Click `Connect` on the probe.
    3. Tap the top rail's `+` pad, then `row 10`.
    4. Tap the `ADC` pad, then the `0`, then `row 11`.
    5. Tap `row 12`, then a rail's `-` pad.
    6. Click `Connect` again to go back to idle.

    Then run this:

    ```jython
    dac_set(TOP_RAIL, 3.3)

    while True:
        text = "drop = " + str(round(adc_get(0), 2)) + "V"
        print(text)
        oled_print(text)
        time.sleep(0.25)
    ```

=== "MicroPython"

    ```jython
    nodes_clear()
    dac_set(TOP_RAIL, 3.3)
    connect(TOP_RAIL, 10)
    connect(ADC0, 11)
    connect(GND, 12)

    while True:
        text = "drop = " + str(round(adc_get(0), 2)) + "V"
        print(text)
        oled_print(text)
        time.sleep(0.25)
    ```

A 1N4148 or 1N4007 should read somewhere around 0.5V to 0.6V. Turn it around and it reads nearly the whole 3.3V, because nothing gets through that way. An LED in the same spot (long leg in `row 11`) reads its own drop, which is higher for blue and white ones than for red, and glows a little.

Go further:

- [Measuring a part](08.6-measuring-a-part.md) - finding the leads of an unknown part and measuring an LED across a range of currents
- [Auto Scan](05.5-parts.md#auto-scan) - the Jumperless working out what's in the board by itself
- [Scan](07-debugging.md#scan) - the voltage on every row, printed

## Where to go next

- **[Examples](08.5-examples.md)** - the MicroPython scripts and guided projects already on the board.
- **[GPIO](05.7-gpio.md)** - direction, pulls, PWM, and a binary counter, all from the board.
- **[MicroPython](08-micropython.md)** - the REPL, JumperIDE, and how scripts are structured.
- **[MicroPython API Reference](09.5-micropythonAPIreference.md)** - every function these scripts call.
- **[Getting Started](01-getting-started.md)** - making and removing connections with the probe and the click wheel.
