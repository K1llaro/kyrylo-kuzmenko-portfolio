# Kyrylo Kuzmenko — Professional Portfolio

A one-page professional portfolio for the Careers Lab assignment (ISE, LM173).
Dark editorial design, fixed section rail, scroll-spy navigation, expandable
reflections and a testimonial slider. No build step: plain HTML, CSS and JS.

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
2. Add the LinkedIn URL to every `data-linkedin` link (rail, hero, footer).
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
- `assets/js/site.js` — menu, scroll spy, progress, reveals, slider, print handling
- `assets/favicon.svg` — monogram favicon
