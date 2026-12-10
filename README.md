# kyrylo-kuzmenko-portfolio

Personal site. Black glass, blood red, pixel art and a soundtrack that is generated in the browser.

**Site:** https://k1llaro.github.io/kyrylo-kuzmenko-portfolio/

## Files

| File | What it is |
| --- | --- |
| `index.html` | The page. All sections. |
| `assets/css/site.css` | All styles. Colours and fonts are at the top. |
| `assets/js/site.js` | Pixel field, boot screen, scroll reveal, pixel art, toolkit badge, tracker. |
| `assets/js/tape.js` | The loop. Built with the Web Audio API. No audio files. |
| `assets/favicon.svg` | Browser icon. |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are. |

## Notes

- No build step and no dependencies. Open `index.html` and it works.
- The site starts with an envelope. Click it to open the portfolio. The **skip intro** button and **Escape** go straight to the page.
- The sound starts only after a click. Press **M** to play or stop it.
- The hero shows six toolkit icons on a spinning 3D plate. Each icon turns on its own axis and the set changes every 5 seconds. The dots jump to an icon.
- The signal under the hero is drawn from maths. When the loop plays, it shows the live waveform.
- To change the loop, edit `CHORDS` and `BPM` at the top of `assets/js/tape.js`.
- The project cards are sample entries. Replace them in the `#work` section.
- Fonts: Space Grotesk, JetBrains Mono, Silkscreen and VT323, from Google Fonts.

## Publish on GitHub Pages

1. Open **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Choose branch **main** and folder **/ (root)**. Click **Save**.
4. Wait 1–2 minutes. The site opens at the address above.
