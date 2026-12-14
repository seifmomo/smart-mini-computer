# Smart Mini Computer

An Arduino UNO R3 project that packs three tools into one small device: a calculator, a menu system, and a servo-driven password lock. One 3×4 keypad. One 16×2 I²C LCD. One ATmega328P doing all the thinking.

**Live site:** [seifmomo.github.io/smart-mini-computer](https://seifmomo.github.io/smart-mini-computer/)

![Smart Mini Computer website preview](assets/preview.png)

## What it does

- **Calculator** — addition, subtraction, multiplication and division with a two-decimal result. Division by zero shows a message instead of a bad answer.
- **Menu system** — a six-state finite state machine that gives the same keypad different jobs depending on where you are.
- **Password lock** — compares the entry with `strcmp()`, turns the servo to 120° and lights the green LED for three seconds on success. A wrong password lights the red LED and sounds three 2 kHz beeps.

The site includes a browser replica of the device. It is wired to the same state flow as the sketch, so you can try both demo paths without touching a breadboard.

## Hardware

| Qty | Part | Job |
| --- | --- | --- |
| 1 | Arduino UNO R3 | Control and I/O |
| 1 | 3×4 matrix keypad | Shared input |
| 1 | LCD 16×2 with I²C backpack | Menus, entries, results |
| 1 | SG90 micro servo | Door-lock arm |
| 1 | Passive buzzer | Wrong-password alarm |
| 2 | Green / red LEDs + 220 Ω | Granted / denied status |
| 1 | Breadboard + jumpers | Solderless build |
| 1 | 5 V / 2 A adapter | Servo supply, shared ground |

Full pin map, wiring notes and code are on the site.

## Site structure

```text
index.html                    # single-page site
styles.css                    # design system and layout
script.js                     # simulator, tabs, accordion, pin map
assets/
  arduino-study-guide.pdf     # original team study guide (Arabic)
  smart_mini_computer.ino     # full Arduino sketch
  favicon.svg
  preview.png
```

No frameworks, no build step, no cookies. Just HTML, CSS and vanilla JavaScript. Google Fonts is the only external request.

## Run it locally

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Notes

The browser simulator is a replica of the interface, not the actual firmware. The sketch is the source of truth for the hardware. The real build uses an external 5 V supply for the servo and a common ground between the adapter, servo and Arduino.

## Credits

Designed & built by **Seif Eldin** — [GitHub](https://github.com/seifmomo) · [LinkedIn](https://www.linkedin.com/in/seif-said-a9441b366/).

Embedded Systems project, 2026. Built with an Arduino UNO R3, a keypad and a lot of jumper wires.
