# Simple First Projects

These are tiny beginner projects for a Jumperless V5. They use the onboard MicroPython API to make the software jumpers for you, so the only physical parts you need to plug in are the components.

Run the scripts below from [JumperIDE](https://ide.jumperless.org/) or from the MicroPython REPL ([Running an example](08.5-examples.md#running-an-example) has how to connect). They all loop forever, so press `Run` again to stop one, or `Ctrl+Q` if you're in the terminal.

The ones that print something also put it on the [OLED](04-oled.md) with `oled_print()`, which does nothing if you don't have one.

Each script starts with `nodes_clear()`, which clears whatever you had connected, so switch to a `slot` you aren't using first (`click` > `Slots` > `Load`, or `<` in the terminal).

The row numbers here are just examples. If you put a part somewhere else, change the matching row numbers in the script. Rows 1 to 30 are the top half of the breadboard and 31 to 60 are the bottom half, so `row 30` and `row 31` are at opposite corners, and `row 25` and `row 55` are straight across the middle gap from each other.

## 1. Blink an LED

Parts: an LED and a resistor (330Ω or anything close).

Physical setup:

1. Put one end of the resistor in `row 10` and the other end in `row 11`.
2. Put the LED's long leg (`+`) in `row 11`.
3. Put the LED's short leg (`-`) in `row 12`.

```jython
import time

nodes_clear()
connect(GPIO_1, 10)
connect(GND, 12)
gpio_set_dir(1, True)

while True:
    gpio_set(1, True)
    time.sleep(0.5)
    gpio_set(1, False)
    time.sleep(0.5)
```

`row 10` and `row 12` should light up as they get connected, and the LED should blink once a second. If it stays dark, the LED is probably in backwards, turn it around.

## 2. Button Turns an LED On

Parts: the LED and resistor from project 1, and a tact switch.

Physical setup:

1. Leave the LED and resistor in `row 10`, `11` and `12`.
2. Put the tact switch with one pair of legs in `row 28` and the other pair in `row 30` (it skips `row 29`).

```jython
import time

nodes_clear()
connect(GPIO_1, 10)
connect(GND, 12)
connect(GPIO_2, 28)
connect(GND, 30)

gpio_set_dir(1, True)
gpio_set_dir(2, False)
gpio_set_pull(2, 1)

while True:
    pressed = gpio_get(2) == LOW
    gpio_set(1, pressed)
    time.sleep(0.02)
```

The LED should be on for as long as you hold the button.

**Why `== LOW`?** `gpio_get()` has 3 answers, `HIGH`, `LOW` and `FLOATING`, and only `HIGH` counts as true, so `not gpio_get(2)` can't tell a pressed button from a pin with nothing driving it.

The switch is where the reaction game in the [Examples](08.5-examples.md#interrupts) wants it, so that one runs with no changes after this.

## 3. Fade an LED

Parts: the LED and resistor from project 1.

Physical setup: leave the LED and resistor in `row 10`, `11` and `12`.

```jython
import time

nodes_clear()
connect(GPIO_1, 10)
connect(GND, 12)
gpio_set_dir(1, True)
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

## 4. Three-LED Traffic Light

Parts: 3 LEDs and 3 resistors.

Physical setup:

1. Red LED: the one from project 1, still in `row 10`, `11` and `12`.
2. Yellow LED: resistor from `row 15` to `row 16`, long leg in `row 16`, short leg in `row 17`.
3. Green LED: resistor from `row 20` to `row 21`, long leg in `row 21`, short leg in `row 22`.

```jython
import time

nodes_clear()
connect(GPIO_1, 10)
connect(GPIO_2, 15)
connect(GPIO_3, 20)
connect(GND, 12)
connect(GND, 17)
connect(GND, 22)

for pin in [1, 2, 3]:
    gpio_set_dir(pin, True)

while True:
    gpio_set(1, True);  gpio_set(2, False); gpio_set(3, False)
    time.sleep(2)
    gpio_set(1, False); gpio_set(2, False); gpio_set(3, True)
    time.sleep(2)
    gpio_set(1, False); gpio_set(2, True);  gpio_set(3, False)
    time.sleep(0.5)
```

The LEDs should go red, green, yellow and around again like a traffic light.

## 5. Read a Potentiometer

Parts: a 10k potentiometer.

Physical setup:

1. Put one outside leg in `row 40`.
2. Put the middle leg in `row 41`.
3. Put the other outside leg in `row 42`.

```jython
import time

nodes_clear()
dac_set(TOP_RAIL, 3.3)
connect(TOP_RAIL, 40)
connect(ADC0, 41)
connect(GND, 42)

while True:
    voltage = adc_get(0)
    text = "pot = " + str(round(voltage, 3)) + "V"
    print(text)
    oled_print(text)
    time.sleep(0.25)
```

Turning the knob should print a voltage from about 0V to about 3.3V.

## 6. Simple Night Light

Parts: the LED and resistor from project 1, a photoresistor, and a 10k resistor.

Physical setup:

1. Leave the LED and resistor in `row 10`, `11` and `12`.
2. Put the photoresistor between `row 40` and `row 41` (where the pot was).
3. Put the 10k resistor between `row 41` and `row 42`.

```jython
import time

nodes_clear()
dac_set(TOP_RAIL, 3.3)

connect(GPIO_1, 10)
connect(GND, 12)
connect(TOP_RAIL, 40)
connect(ADC0, 41)
connect(GND, 42)

gpio_set_dir(1, True)

while True:
    voltage = adc_get(0)
    gpio_set(1, voltage < 1.5)
    text = "light = " + str(round(voltage, 3)) + "V"
    print(text)
    oled_print(text)
    time.sleep(0.1)
```

The LED should turn on when you cover the photoresistor with your finger. If it never switches, look at what it prints in the light and in the dark and change the 1.5 to something in between.

## 7. Beep a Piezo

Parts: a passive piezo buzzer, a piezo disc, or a small speaker.

Physical setup: put it across the middle gap, with one leg in `row 25` and the other in `row 55`.

```jython
import time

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

## 8. Dim an LED with the Pot

Parts: the LED and resistor from project 1, and the pot from project 5.

Physical setup: leave the LED and resistor in `row 10`, `11` and `12`, and put the pot back in `row 40`, `41` and `42`.

```jython
import time

nodes_clear()
dac_set(TOP_RAIL, 3.3)

connect(GPIO_1, 10)
connect(GND, 12)
connect(TOP_RAIL, 40)
connect(ADC0, 41)
connect(GND, 42)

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

## 9. Count Button Presses

Parts: the LED and resistor from project 1, and the tact switch from project 2.

Physical setup: leave the LED and resistor in `row 10`, `11` and `12`, and the tact switch in `row 28` and `row 30`.

```jython
import time

nodes_clear()
connect(GPIO_1, 10)
connect(GND, 12)
connect(GPIO_2, 28)
connect(GND, 30)

gpio_set_dir(1, True)
gpio_set_dir(2, False)
gpio_set_pull(2, 1)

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

## 10. Change the Pitch with the Pot

Parts: the piezo from project 7 and the pot from project 5.

Physical setup: leave the piezo in `row 25` and `row 55`, and the pot in `row 40`, `41` and `42`.

```jython
import time

nodes_clear()
dac_set(TOP_RAIL, 3.3)

connect(GPIO_1, 25)
connect(GND, 55)
connect(TOP_RAIL, 40)
connect(ADC0, 41)
connect(GND, 42)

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

Turning the knob should sweep the tone from 200Hz to 2kHz. Swap the pot for the photoresistor and 10k resistor from project 6 (same rows) and the pitch follows the light instead.

## 11. Count in Binary

Parts: the 3 LEDs and 3 resistors from project 4.

Physical setup: leave the LEDs where project 4 put them, red in `row 10`, `11` and `12`, yellow in `row 15`, `16` and `17`, green in `row 20`, `21` and `22`.

```jython
import time

nodes_clear()
connect(GPIO_1, 10)
connect(GPIO_2, 15)
connect(GPIO_3, 20)
connect(GND, 12)
connect(GND, 17)
connect(GND, 22)

for pin in [1, 2, 3]:
    gpio_set_dir(pin, True)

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

The LEDs should count from 0 to 7 in binary, one step a second, with red worth 1, yellow worth 2 and green worth 4. [The counter](05.7-gpio.md#the-counter) on the GPIO page does this from the click wheel with no script, and `GPIO 1` is the lowest bit there too.

## Where to go next

- **[Examples](08.5-examples.md)** - the MicroPython scripts and guided projects already on the board.
- **[GPIO](05.7-gpio.md)** - direction, pulls, PWM, and a binary counter, all from the board.
- **[MicroPython](08-micropython.md)** - the REPL, JumperIDE, and how scripts are structured.
- **[MicroPython API Reference](09.5-micropythonAPIreference.md)** - every function these scripts call.
- **[Getting Started](01-getting-started.md)** - making and removing connections with the probe and the click wheel.
