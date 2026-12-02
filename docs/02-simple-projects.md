# Simple First Projects

These are tiny beginner projects for a Jumperless V5. They use the onboard MicroPython API to make the software jumpers for you, so the only physical parts you need to plug in are the components.

Run the scripts below from [JumperIDE](https://ide.jumperless.org/) or from the MicroPython REPL ([Running an example](08.5-examples.md#running-an-example) has how to connect). They all loop forever, so press `Run` again to stop one, or `Ctrl+Q` if you're in the terminal.

The ones that print something also put it on the [OLED](04-oled.md) with `oled_print()`, which does nothing if you don't have one.

Each script starts with `nodes_clear()`, which clears whatever you had connected, so switch to a `slot` you aren't using first (`click` > `Slots` > `Load`, or `<` in the terminal).

The row numbers here are just examples. If you put a part somewhere else, change the matching row numbers in the script. Rows 1 to 30 are the top half of the breadboard and 31 to 60 are the bottom half, so `row 30` and `row 31` are at opposite corners, and `row 25` and `row 55` are straight across the middle gap from each other.

The picture in each project shows where the parts go and which rows its script connects. The colors are only there to tell the connections apart, the board picks its own.

## 1. Blink an LED

Parts: an LED and a resistor (330Ω or anything close).

Physical setup:

1. Put one end of the resistor in `row 10` and the other end in `row 11`.
2. Put the LED's long leg (`+`) in `row 11`.
3. Put the LED's short leg (`-`) in `row 12`.

![Where the parts go: the resistor from row 10 to row 11 and the LED in rows 11 and 12](assets/projects/project-01.svg)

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
2. Put the tact switch across the middle gap, with its top legs in `row 28` and `row 30` and its bottom legs in `row 58` and `row 60` (it skips `row 29`).

![Where the parts go: the LED and resistor in rows 10 to 12, and the tact switch across the middle gap in rows 28, 30, 58 and 60](assets/projects/project-02.svg)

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

![Where the parts go: the LED and resistor in rows 10, 11 and 12](assets/projects/project-03.svg)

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

![Where the parts go: 3 LEDs with their resistors, in rows 10 to 12, 15 to 17 and 20 to 22](assets/projects/project-04.svg)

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

![Where the parts go: the pot's 3 legs in rows 40, 41 and 42](assets/projects/project-05.svg)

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

![Where the parts go: the LED and resistor in rows 10 to 12, the photoresistor in rows 40 and 41, and the 10k resistor in rows 41 and 42](assets/projects/project-06.svg)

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

![Where the parts go: the piezo across the middle gap, in rows 25 and 55](assets/projects/project-07.svg)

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

![Where the parts go: the LED and resistor in rows 10 to 12 and the pot in rows 40 to 42](assets/projects/project-08.svg)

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

![Where the parts go: the LED and resistor in rows 10 to 12, and the tact switch across the middle gap in rows 28, 30, 58 and 60](assets/projects/project-09.svg)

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

![Where the parts go: the piezo in rows 25 and 55 and the pot in rows 40 to 42](assets/projects/project-10.svg)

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

![Where the parts go: 3 LEDs with their resistors, in rows 10 to 12, 15 to 17 and 20 to 22](assets/projects/project-11.svg)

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

## 12. Fade an RGB LED

Parts: a common cathode RGB LED and 3 resistors (330Ω or anything close).

Physical setup:

1. Put the RGB LED in `row 3`, `4`, `5` and `6`, with its longest leg in `row 4`.
2. Put the resistors across the middle gap: one from `row 3` to `row 33`, one from `row 5` to `row 35`, and one from `row 6` to `row 36`.

![Where the parts go: the RGB LED in rows 3 to 6, and 3 resistors across the middle gap to rows 33, 35 and 36](assets/projects/project-12.svg)

```jython
import time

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

## 13. Read the Temperature

Parts: a 10k NTC thermistor and a 10k resistor.

Physical setup:

1. Take the pot out and put the thermistor between `row 40` and `row 41` (where the photoresistor was in project 6).
2. Put the 10k resistor between `row 41` and `row 42`.

![Where the parts go: the thermistor in rows 40 and 41 and the 10k resistor in rows 41 and 42](assets/projects/project-13.svg)

```jython
import time
import math

FIXED = 10000      # the resistor in rows 41 and 42
NOMINAL = 10000    # the thermistor at 25C
BETA = 3950        # the thermistor's B value

nodes_clear()
dac_set(TOP_RAIL, 3.3)
connect(TOP_RAIL, 40)
connect(ADC0, 41)
connect(GND, 42)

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

## 14. Time a Capacitor

Parts: a 10k resistor and an electrolytic capacitor, anything from 10µF to 100µF.

Physical setup:

1. Put the 10k resistor between `row 45` and `row 46`.
2. Put the capacitor's long leg (`+`) in `row 46` and its short leg (the side with the stripe) in `row 47`.

![Where the parts go: the 10k resistor in rows 45 and 46 and the capacitor in rows 46 and 47](assets/projects/project-14.svg)

```jython
import time

RESISTOR = 10000

nodes_clear()
connect(GPIO_1, 45)
connect(ADC0, 46)
connect(GND, 47)
gpio_set_dir(1, True)

while True:
    gpio_set(1, False)
    time.sleep(5)
    start = time.ticks_ms()
    gpio_set(1, True)
    while adc_get(0) < 2.08 and time.ticks_diff(time.ticks_ms(), start) < 10000:
        pass
    seconds = time.ticks_diff(time.ticks_ms(), start) / 1000
    text = str(round(seconds, 2)) + "s = " + str(round(seconds / RESISTOR * 1000000)) + "uF"
    print(text)
    oled_print(text)
```

Every lap it empties the capacitor for 5 seconds, then times how long `GPIO 1` takes to fill it to 2.08V through the resistor, which is 63% of 3.3V. That time is the resistance times the capacitance, so dividing it by the resistance gives the capacitance. It should land near the number printed on the capacitor (they're only good to 20% or so). If it says 10 seconds, the voltage never got there, so check the capacitor's legs.

## 15. Measure a Diode

Parts: a 10k resistor and a diode (a 1N4148, a 1N4007, or any LED).

Physical setup:

1. Take the LED and its resistor out, and put the 10k resistor between `row 10` and `row 11`.
2. Put the diode between `row 11` and `row 12`, with its stripe toward `row 12`.

![Where the parts go: the 10k resistor in rows 10 and 11 and the diode in rows 11 and 12](assets/projects/project-15.svg)

```jython
import time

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

## Where to go next

- **[Examples](08.5-examples.md)** - the MicroPython scripts and guided projects already on the board.
- **[GPIO](05.7-gpio.md)** - direction, pulls, PWM, and a binary counter, all from the board.
- **[MicroPython](08-micropython.md)** - the REPL, JumperIDE, and how scripts are structured.
- **[MicroPython API Reference](09.5-micropythonAPIreference.md)** - every function these scripts call.
- **[Getting Started](01-getting-started.md)** - making and removing connections with the probe and the click wheel.
