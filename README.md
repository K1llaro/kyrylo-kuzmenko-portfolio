# Kyrylo Kuzmenko — Professional Portfolio

A one-page professional portfolio for the Careers Lab assignment (ISE, LM173).
The Archive Tape look is back in black and white: pixel field, white accents,
grain, pixel art project cards, and a cube masthead that folds into the top bar
as you scroll. Pixel titles and labels sit above a readable prose face, and the
page keeps its text left aligned.
At the very top the name sits in the middle of a black cover. The page keeps
the seven Careers Lab sections, expandable reflections and a testimonial slider.
No build step: plain HTML, CSS and JS.

## Structure

| # | Section | Anchor |
|---|---------|--------|
| 01 | About me (homepage) | `#about` |
| 02 | Learn more — values, strengths | `#learn` |
| 03 | What I learned from others — four talks | `#voices` |
| 04 | Professional & industry — Career Connect | `#industry` |
| 05 | Beyond the classroom — community | `#community` |
| 06 | How I developed this year — evidence | `#growth` |
| 07 | Where am I going next — goals and reading | `#next` |

## Before submitting

1. Replace every `.draft` paragraph and `.slot` tile with real content and evidence.
2. Add the LinkedIn URL to every `data-linkedin` link (header menu, about, contact).
3. Add the CV file and point every `data-cv` link to it.
4. Add a professional photograph in the hero portrait frame.
5. Fill the print-only declaration at the end of the footer, then print to PDF
   for the Brightspace archive copy. The print stylesheet opens all reflections,
   hides the navigation and shows the declaration.
6. Keep the total reflective text between 1,500 and 2,000 words.

## Local preview

```bash
python3 -m http.server 3000
```

Open <http://localhost:3000>.

## Files

- `index.html` — all content and section structure
- `assets/css/site.css` — design, responsive layout, motion, print styles
- `assets/js/site.js` — pixel field, cube masthead, cover, menu, scroll spy,
  progress, reveals, slider, print handling
- `assets/favicon.svg` — monogram favicon
