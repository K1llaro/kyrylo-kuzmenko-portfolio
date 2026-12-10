# kyrylo-kuzmenko-portfolio

Personal site. Black glass, burgundy, pixel art and a soundtrack that is generated in the browser.

**Site:** https://k1llaro.github.io/kyrylo-kuzmenko-portfolio/

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page. All sections. |
| `assets/css/site.css` | All styles. Colours and fonts are at the top. |
| `assets/js/site.js` | Pixel field, boot screen, scroll reveal, pixel art, toolkit badge, tracker. |
| `assets/js/tape.js` | The loop. Built with the Web Audio API. No audio files. |
| `assets/img/chrome.jpg` | Chrome photo. The hero name uses it as the metal. |
| `assets/favicon.svg` | Browser icon. |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are. |

## Notes

- No build step and no dependencies. Open `index.html` and it works.
- The sound starts only after a click. Press **M** to play or stop it.
- The signal under the hero is drawn from maths. When the loop plays, it shows the live waveform.
- To change the loop, edit `CHORDS` and `BPM` at the top of `assets/js/tape.js`.
- The project cards are sample entries. Replace them in the `#work` section.
- Fonts: Anton (the hero name, bent into one line), Space Grotesk, JetBrains Mono, Silkscreen and VT323, from Google Fonts.
- The hero name is real text. A WebGL shader reads the letters as a height map, bends a dark seam along every letter and fills them with the chrome photo. Without WebGL the CSS gradient takes over.

## Publish on GitHub Pages

1. Open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Choose branch **main** and folder **/ (root)**. Click **Save**.
4. Wait 1–2 minutes. The site opens at the address above.
