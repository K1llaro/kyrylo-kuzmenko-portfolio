"""Generate one unique piano-roll pattern per MIDI item (SVG masks) for the intro window.

Run:  python3 tools/make_midi.py   (writes assets/img/midi/*.svg)
Change a word or a seed in ITEMS to get a new pattern.


Every item gets its own seeded pattern, so no bar repeats another. Each nav item also
spells a word with its notes in a 5x7 pixel font (a horizontal run of lit pixels becomes
one long note). The files are used as CSS masks, so the page colours them.
"""
import os, random

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'img', 'midi') + os.sep
os.makedirs(OUT, exist_ok=True)

BAR = 101          # px per bar (same grid as the lane)
H = 69             # px height of the item body
PITCH = 7          # px between note rows
NOTE_H = 5         # px height of a note
COL = 6            # px per font column
ROWS = 9           # note rows in the body (9 * 7 = 63, margin 3)
Y0 = 3

FONT = {
 'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
 'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
 'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
 'D': ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
 'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
 'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
 'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
 'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
 'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
 'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
 'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
 'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
 'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
 'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
 'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
 'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
 'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
 'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
 'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
}


def word_notes(word, x0, row0=1):
    """Return the notes (col, row, length-in-cols) that spell the word."""
    cells = set()
    x = 0
    for ch in word:
        g = FONT[ch]
        for r, line in enumerate(g):
            for c, v in enumerate(line):
                if v == '#':
                    cells.add((x + c, r))
        x += 6
    width = x - 1
    notes = []
    for r in range(7):
        c = 0
        while c < width:
            if (c, r) in cells:
                s = c
                while (c + 1, r) in cells:
                    c += 1
                notes.append((x0 + s * COL, row0 + r, (c - s + 1) * COL - 2))
            c += 1
    return notes, width * COL


def make(name, bars, word, seed, word_at_px=36, density=0.62, w_override=None):
    rnd = random.Random(seed)
    W = bars * BAR if w_override is None else w_override
    notes = []      # (x, row, w, opacity)
    box = None
    if word:
        wn, ww = word_notes(word, word_at_px)
        box = (word_at_px - 12, word_at_px + ww + 12)
        for x, r, w in wn:
            notes.append((x, r, w, 1.0))

    # scattered notes: quantised to a 16th of a bar, never inside the word's block
    q = BAR / 16.0
    count = int(bars * 15 * density)
    tries = 0
    taken = set()
    while count > 0 and tries < 4000:
        tries += 1
        row = rnd.randrange(ROWS)
        gx = rnd.randrange(0, int((W - 8) / q))
        steps = rnd.choice([1, 1, 2, 2, 2, 3, 3, 4, 5, 6])
        x = int(round(gx * q)) + 3
        w = int(round(steps * q)) - 2
        if x + w > W - 3:
            continue
        if box and 1 <= row <= 7 and not (x + w < box[0] or x > box[1]):
            continue
        key = [(row, gx + i) for i in range(steps)]
        if any(k in taken for k in key):
            continue
        for k in key:
            taken.add(k)
        # a little air before the next note on the same row
        taken.add((row, gx + steps))
        notes.append((x, row, w, rnd.choice([1.0, 1.0, 0.86, 0.72, 0.6])))
        count -= 1

    # group by opacity so the file stays small
    groups = {}
    for x, row, w, o in notes:
        y = Y0 + row * PITCH
        groups.setdefault(o, []).append(f'M{x} {y}h{w}v{NOTE_H}h-{w}z')

    parts = []
    for o in sorted(groups, reverse=True):
        op = '' if o == 1.0 else f' fill-opacity="{o}"'
        parts.append(f'<path{op} d="{"".join(groups[o])}"/>')

    # bar lines (dashed), beat lines (fainter) and the little marker at the top of each bar
    lines = []
    marks = []
    for b in range(1, bars):
        x = b * BAR
        lines.append(f'M{x} 0V{H}')
        marks.append(f'M{x - 3} 0h6l-3 3z')
    bar_path = f'<path fill="none" stroke="#000" stroke-opacity=".34" stroke-dasharray="2 2" d="{"".join(lines)}"/>' if lines else ''
    beats = []
    for b in range(bars):
        for k in (1, 2, 3):
            x = int(round(b * BAR + k * BAR / 4.0))
            if x < W:
                beats.append(f'M{x} 0V{H}')
    beat_path = f'<path fill="none" stroke="#000" stroke-opacity=".14" stroke-dasharray="1 3" d="{"".join(beats)}"/>'
    mark_path = f'<path fill-opacity=".7" d="{"".join(marks)}"/>' if marks else ''

    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none">'
           + beat_path + bar_path + mark_path + ''.join(parts) + '</svg>')
    with open(OUT + name + '.svg', 'w') as f:
        f.write(svg)
    return len(svg), len(notes)


ITEMS = [
    # name,      bars, word,       seed
    ('learn',     8, 'LEARN',      1101),
    ('voices',    7, 'VOICES',     2203),
    ('industry',  8, 'INDUSTRY',   3307),
    ('beyond',    6, 'BEYOND',     4409),
    ('growth',    8, 'GROWTH',     5501),
    ('next',      7, 'NEXT',       6607),
]

def make_bio(name='bio', bars=12, height=1200, seed=9091):
    """One big, sparse, unique piano roll for the bio item (used faintly behind the text)."""
    rnd = random.Random(seed)
    W = bars * BAR
    rows = (height - 6) // PITCH
    q = BAR / 16.0
    taken = set()
    notes = []
    target = int(bars * rows * 0.55)
    tries = 0
    while len(notes) < target and tries < 60000:
        tries += 1
        row = rnd.randrange(rows)
        gx = rnd.randrange(0, int((W - 8) / q))
        steps = rnd.choice([1, 2, 2, 3, 3, 4, 5, 6, 8])
        x = int(round(gx * q)) + 3
        w = int(round(steps * q)) - 2
        if x + w > W - 3:
            continue
        key = [(row, gx + i) for i in range(steps + 1)]
        if any(k in taken for k in key):
            continue
        for k in key:
            taken.add(k)
        notes.append((x, row, w, rnd.choice([1.0, 1.0, 0.7, 0.5])))
    groups = {}
    for x, row, w, o in notes:
        y = 3 + row * PITCH
        groups.setdefault(o, []).append(f'M{x} {y}h{w}v{NOTE_H}h-{w}z')
    parts = []
    for o in sorted(groups, reverse=True):
        op = '' if o == 1.0 else f' fill-opacity="{o}"'
        parts.append(f'<path{op} d="{"".join(groups[o])}"/>')
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{height}" viewBox="0 0 {W} {height}">' + ''.join(parts) + '</svg>'
    open(OUT + name + '.svg', 'w').write(svg)
    return len(svg), len(notes)

if __name__ == '__main__':
    for name, bars, word, seed in ITEMS:
        print(name, make(name, bars, word, seed))
    print('bio', make_bio())
