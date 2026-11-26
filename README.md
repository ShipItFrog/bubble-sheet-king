# Bubble Sheet King (塗卡王)

A tiny browser game about filling in an answer sheet properly. The proctor reads the answers aloud ("Question 7: C") and you fill in the bubbles with your finger or mouse. Then a simulated optical mark reader scans the sheet exactly as you drew it. If a bubble is too light, the scanner misses it. Two marks in one row count as wrong. Ink outside the box costs neatness. A half-erased mark can still be read. Each exam has 10 questions and lasts about a minute. At the end you get a scanner report and a title. The game is in English and Traditional Chinese (繁體中文).

**Play it free in your browser:** https://shipitfrog.itch.io/bubble-sheet-king

塗卡王:監考老師唸答案,你負責把答案卡塗好。

## How to play

1. Press **Start the exam**. A bell rings and the proctor starts reading the answers. Every answer you have heard stays listed at the top of the screen.
2. Find the row with that question number and fill in the bubble it names (A-D).
3. Watch out: once per exam the proctor says "Skip question *k* for now", reads the next two answers, and only then comes back to question *k*.
4. When the end bell rings, put your pencil down. Once the last answer has been read, you can also hand in early.
5. The scanner reads your sheet one row at a time. You get:
   - your number of correct answers out of 10
   - a neatness score from 0 to 100
   - a report for each question (correct, wrong and what it was read as, blank, too light to read, double mark)
   - a title, such as *Shifted by One*, *Invisible Ink*, *Outside-the-Box Artist* or *Woke Up at the Bell*

   You can share the result, copy it as text, or save the result card image.

### Controls

| Action | Touch / mouse | Keyboard |
|---|---|---|
| Fill a bubble | Drag over it with a finger, mouse or pen | - |
| Pencil | **Pencil** button | `P` |
| Eraser | **Eraser** button | `E` |
| Hand in early | **Hand in** button (unlocks after the last answer is read) | - |
| Switch language | **EN** / **中** button at the top right, or **English** / **中文** on the start screen | - |
| Sound on/off | Speaker button at the top right | - |

The game picks its language from your browser's language settings, and you can switch at any time. Your language and sound choices are saved in your browser. When you open `index.html` directly, you can also add `?lang=en` or `?lang=zh` to the URL.

### How the scanner reads your sheet

- A bubble counts as marked when the average darkness inside its box is at least 65%. Between 25% and 65% it is "too light to read".
- The eraser never takes a spot below 30% of the darkest it has been, so erased marks leave a ghost. A ghost that is still dark enough is read as a mark.
- Ink that strays outside the box counts against neatness, and a stroke that reaches the next box darkens it too.
- What you see on screen is exactly what the scanner reads.

All thresholds are in `src/config.js`.

## GitHub Game Off 2026: theme SHIFT

This is an entry for GitHub Game Off 2026, whose theme is **SHIFT**. The game is built around a classic answer-sheet disaster: your answers shift by one row.

In every exam, the proctor skips one question (somewhere between question 3 and question 7) and returns to it two answers later. If you fill in bubbles in the order you hear them instead of by question number, the two answers after the skip land one row too early and the skipped answer lands one row too late. Neighboring answers in the key are always different, so a shifted answer is always wrong. The scanner also detects the shift: when two or more rows in a row hold their neighbor's answer, the report says "Questions *a*-*b* are shifted by one row" and you get the title *Shifted by One*.

## Run it locally

You don't need to build or install anything.

1. Clone or download this repository.
2. Open `index.html` in a modern browser.

Every script loads through a plain `<script src>` tag. There are no ES modules and no network requests, so the game also runs from `file://`. The **Share** button only appears when your browser supports the Web Share API; **Copy text** is always there.

If you prefer a local web server, run this command and then open http://localhost:8000/ :

```sh
python3 -m http.server 8000
```

(On Windows, use `python` instead of `python3`.)

Developer debug parameters (fixed seeds, auto-fill, jumping the clock) are documented at the top of `src/main.js`.

## Run the tests

Requirements: Node.js 18 or newer. You don't need `npm install`, because the tests only use Node's built-in `node:test` and `node:assert`.

From the repository root:

```sh
node --test
```

Or list the test files yourself:

```sh
node --test tests/game.test.js tests/proctor.test.js tests/reader.test.js
```

The 21 tests cover these areas:

- Scanner: reading marks, too-light marks, double marks, eraser residue and ghosts, ink spilling into a neighboring box, neatness
- Proctor: the same seed gives the same exam, every question is answered exactly once, neighboring answers differ, the skip-and-return order, exam length
- Shift detection
- Exam rules: no drawing before the start or after the bell, early hand-in waits for the last answer, marking time counts from each announcement
- Simulated players: a perfect player over 200 seeds, and over 100 seeds a player who fills in hearing order and always gets caught by the shift

The drawing, sound and page code (`src/render.js`, `src/audio.js`, `src/share.js`, `src/main.js`) only runs in a browser and is not covered by the tests.

## Project structure

```
index.html          page and script loading order
style.css           layout and colors
src/config.js       every tuning value (questions, timing, scanner thresholds, titles)
src/rng.js          seeded random numbers (same seed, same exam)
src/ink.js          sheet geometry and the pencil / eraser darkness grids
src/reader.js       the optical mark reader: reading, grading, neatness, shift detection
src/proctor.js      answer key and the timed script the proctor reads
src/titles.js       end-of-exam titles (first matching rule wins)
src/game.js         exam state machine (clock passed in, so tests run without real time)
src/bot.js          scripted pencil used by the tests and the debug options
src/strings.js      English and Traditional Chinese text
src/store.js        settings and totals in localStorage (keeps working if storage is blocked)
src/audio.js        synthesized sound effects and the proctor's voice
src/render.js       canvas drawing of the answer sheet and marks
src/share.js        result card image and share text
src/main.js         page wiring: menu, input, HUD, scanner animation, results
tests/              Node tests (node:test) and a test helper
tools/build-zip.py  builds the itch.io upload zip (Python 3)
tools/frame.html    shows the game in a fixed-size iframe for screenshots
```

To build the itch.io upload, run the command below (`python` on Windows). It packs `index.html`, `style.css` and every script that `index.html` loads.

```sh
python3 tools/build-zip.py bubble-sheet-king.zip
```

## Privacy

There are no accounts, no server and no analytics, and the game's code makes no network requests. It stores only your settings and a few totals (exams taken, best score, best neatness, how often you earned each title) in your browser's `localStorage`. The proctor's voice comes from your browser's text-to-speech; depending on your browser and the voice it picks, that speech engine may run online.

## Known limitations

- Filling in bubbles needs a pointer (touch, mouse or pen). There is no keyboard-only mode yet.
- The proctor's voice is your device's built-in speech synthesis, so it sounds different on every device. With sound off, or on a device without speech synthesis, the answers are still shown on screen.
- So far the game has been played on a Windows desktop browser and on iPhone Safari. It has not been tested on Android yet. If something looks or sounds wrong there, please open an issue.

## AI disclosure

This game was made with Claude Code, Anthropic's AI coding tool.

- **Code:** written by the AI.
- **Graphics:** there are no image files. The answer sheet, the pencil marks and the result card are drawn at runtime by the game's code on an HTML canvas. The rest of the interface is plain HTML and CSS, with your system's emoji for the icons.
- **Sound:** there are no audio files. All sound effects are synthesized at runtime by the game's code with the Web Audio API. The school bell plays the Westminster Quarters, a public-domain melody, on a synthesized bell.
- **Voice:** the proctor speaks through your browser's built-in text-to-speech. No voice recordings are included.
- **Text:** the English and Traditional Chinese text was written by the AI.
- **Fonts:** your system's own fonts. No fonts are bundled.

The human creator chose the concept and the name, made the call on every gameplay setting, and playtested the game.

## Credits

Made by **ShipItFrog**.

## License

MIT. See [LICENSE](LICENSE).
