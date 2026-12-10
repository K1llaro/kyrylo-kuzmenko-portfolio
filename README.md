# kyrylo-kuzmenko-portfolio

Personal site. Black glass, burgundy, pixel art and a soundtrack that is generated in the browser.

**Site:** https://k1llaro.github.io/kyrylo-kuzmenko-portfolio/

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page. All sections. |
| `assets/css/site.css` | All styles. Colours and fonts are at the top. |
| `assets/js/site.js` | Pixel field, masthead word, scroll reveal, pixel art, tracker, sound UI. |
| `assets/js/tape.js` | The loop. Built with the Web Audio API. No audio files. |
| `assets/favicon.svg` | Browser icon. |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are. |

## Notes

- No build step and no dependencies. Open `index.html` and it works.
- The sound starts only after a click. Press **M** to play or stop it.
- The signal under the hero is drawn from maths. When the loop plays, it shows the live waveform.
- To change the loop, edit `CHORDS` and `BPM` at the top of `assets/js/tape.js`.
- The project cards are sample entries. Replace them in the `#work` section.
- Fonts: Space Grotesk, JetBrains Mono, Silkscreen and VT323, from Google Fonts.
- The masthead is a wall of white cubes in a stencil face: heavy letters with thin slots cut through them, and a light I and L. It stays on screen, turns into the name of the section you are in, and the cubes spin and move to rebuild the word. Every cube is the same square with the same gap, so the wall sits on an even grid. At the top of the page the masthead opens over the whole screen with the word in the middle; the first scroll folds it back into the bar. Without JavaScript it is a plain pixel line.

## Publish on GitHub Pages

1. Open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Choose branch **main** and folder **/ (root)**. Click **Save**.
4. Wait 1–2 minutes. The site opens at the address above.
