/* masthead.js — the word above the page.
   The line stays on screen and follows the sections: the name at the top,
   then the name of the section you are in. It sits on a paper label; on a
   change the letters turn like cards, one after another, left to right. */

(function () {
  "use strict";

  var canvas = document.querySelector("[data-wordmark]");
  var head = document.querySelector(".hud");
  var ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;

  if (!canvas || !head || !ctx) return;

  var STILL = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var FONT = '"Saira Stencil One", "Space Grotesk", Arial, sans-serif';
  var INK = "#122932";
  var WORDS = ["kyrylo kuzmenko", "archive", "releases", "stack", "manifesto", "contact"];
  var TOP = WORDS[0];
  var MS = 780;
  var MAX = 112;
  var MIN = 22;
  var TRACK = -0.01;

  var wide = 0;
  var tall = 0;
  var size = 0;
  var pad = 0;
  var asc = 0;
  var xh = 0;
  var dpr = 1;
  var cache = {};
  var from = null;
  var to = TOP;
  var start = 0;
  var frame = 0;
  var drawn = 0;
  var queued = false;
  var resizeFrame = 0;
  var sections = [];

  var layout = function (text) {
    if (cache[text]) return cache[text];

    ctx.font = size + "px " + FONT;

    var letters = [];
    var total = 0;
    var track = size * TRACK;
    var i;

    for (i = 0; i < text.length; i += 1) {
      var ch = text.charAt(i);
      var w = ctx.measureText(ch).width;
      letters.push({ ch: ch, x: total, w: w });
      total += w + track;
    }

    var out = { letters: letters, width: Math.max(0, total - track) };
    cache[text] = out;
    return out;
  };

  var sizeNow = function () {
    var w = canvas.clientWidth;
    if (w < 40) return false;

    dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

    size = 100;
    cache = {};

    var probe = 0;
    var i;
    for (i = 0; i < WORDS.length; i += 1) {
      var lay = layout(WORDS[i]);
      if (lay.width > probe) probe = lay.width;
    }
    if (!probe) return false;

    var next = 100 * (w / probe);
    if (next > MAX) next = MAX;
    if (next < MIN) next = MIN;
    size = Math.round(next * 10) / 10;
    cache = {};
    ctx.font = size + "px " + FONT;

    var top = 0;
    var bottom = 0;
    for (i = 0; i < WORDS.length; i += 1) {
      var m = ctx.measureText(WORDS[i]);
      if (m.actualBoundingBoxAscent > top) top = m.actualBoundingBoxAscent;
      if (m.actualBoundingBoxDescent > bottom) bottom = m.actualBoundingBoxDescent;
    }

    xh = ctx.measureText("x").actualBoundingBoxAscent || top * 0.7;
    pad = Math.max(8, Math.round(size * 0.09));
    wide = w;
    asc = top;
    tall = Math.ceil(top + bottom + pad * 2);

    head.style.setProperty("--word-h", tall + "px");
    var total = Math.round(head.getBoundingClientRect().height);
    document.documentElement.style.setProperty("--hud-h", total + "px");

    var cw = Math.round(wide * dpr);
    var ch = Math.round(tall * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  };

  var glyph = function (lay, letter, scale, lift) {
    if (!letter || letter.ch === " " || !(scale > 0.015)) return;

    var x = (wide - lay.width) / 2 + letter.x + letter.w / 2;
    var stem = size * 0.075;

    ctx.save();
    ctx.translate(x, pad + asc + lift);
    ctx.scale(scale, 1);

    /* The reference keeps its l and i to a thin bar with a loose chip:
       set them by hand so they read light against the heavy face. */
    if (letter.ch === "l") {
      ctx.fillRect(-stem / 2, -asc, stem, asc);
      ctx.fillRect(stem * 0.75, -asc + size * 0.025, stem, stem);
    } else if (letter.ch === "i") {
      ctx.fillRect(-stem / 2, -xh, stem, xh);
      ctx.fillRect(-stem * 0.25, -xh - stem - size * 0.055, stem, stem);
    } else {
      ctx.fillText(letter.ch, -letter.w / 2, 0);
    }

    ctx.restore();
  };

  var draw = function (now) {
    if (!wide || !size) return;

    var toLay = layout(to);
    var fromLay = from ? layout(from) : null;
    var live = !!from && now - start < MS;
    var T = live ? Math.max(0, (now - start) / MS) : 1;
    var calm = STILL && STILL.matches;
    var n = Math.max(toLay.letters.length, fromLay ? fromLay.letters.length : 0);
    var i;

    ctx.clearRect(0, 0, wide, tall);
    ctx.fillStyle = INK;
    ctx.font = size + "px " + FONT;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";

    for (i = 0; i < n; i += 1) {
      var a = toLay.letters[i];
      var b = fromLay ? fromLay.letters[i] : null;
      var wave = calm ? 0 : Math.sin(now * 0.0011 + i * 0.55) * size * 0.018;

      if (!live) {
        glyph(toLay, a, 1, wave);
      } else if (T < 0.5) {
        /* First the old word turns away, letter by letter ... */
        if (!b) continue;
        var p = Math.min(1, Math.max(0, (T / 0.5 - (i / n) * 0.3) / 0.7));
        glyph(fromLay, b, Math.cos(p * Math.PI * 0.5), -p * size * 0.06);
      } else {
        /* ... then the new one turns in on the same beat. */
        if (!a) continue;
        var q = Math.min(1, Math.max(0, ((T - 0.5) / 0.5 - (i / n) * 0.3) / 0.7));
        glyph(toLay, a, Math.sin(q * Math.PI * 0.5), (1 - q) * size * 0.06);
      }
    }
  };

  var step = function (now) {
    frame = 0;

    if (from && now - start >= MS) from = null;

    if (!from && now - drawn < 34) {
      frame = requestAnimationFrame(step);
      return;
    }

    drawn = now;
    draw(now);

    if (!(STILL && STILL.matches)) frame = requestAnimationFrame(step);
  };

  var set = function (text) {
    if (!text || text === to) return;

    if (STILL && STILL.matches) {
      from = null;
      to = text;
      draw(performance.now());
      return;
    }

    from = to;
    to = text;
    start = performance.now();

    if (!frame) frame = requestAnimationFrame(step);
  };

  var pick = function () {
    var line = (window.innerHeight || 700) * 0.44;
    var text = TOP;

    for (var i = 0; i < sections.length; i += 1) {
      if (sections[i].el.getBoundingClientRect().top <= line) text = sections[i].word;
    }

    /* The last section is short: the page stops before its top reaches the
       line, so near the bottom the page names it. */
    if (sections.length) {
      var last = sections[sections.length - 1].el;
      var atEnd = window.innerHeight + (window.pageYOffset || 0) >= document.documentElement.scrollHeight - 4;

      if (atEnd || last.getBoundingClientRect().top <= (window.innerHeight || 700) * 0.62) {
        text = sections[sections.length - 1].word;
      }
    }

    return text;
  };

  var check = function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      set(pick());
    });
  };

  [["archive", "archive"], ["work", "releases"], ["stack", "stack"], ["manifesto", "manifesto"], ["contact", "contact"]].forEach(function (pair) {
    var el = document.getElementById(pair[0]);
    if (el) sections.push({ el: el, word: pair[1] });
  });

  var boot = function () {
    if (!sizeNow()) return;

    to = pick();
    drawn = performance.now();
    draw(drawn);

    if (!(window.matchMedia && window.matchMedia("(forced-colors: active)").matches)) {
      document.documentElement.classList.add("words");
    }

    if (!(STILL && STILL.matches)) frame = requestAnimationFrame(step);
  };

  /* Wait for the face, so the first frames are not set in the fallback font.
     The plain text line stays on the label until then. */
  if (document.fonts && document.fonts.load) {
    document.fonts.load('100px "Saira Stencil One"').then(boot, boot);
  } else {
    boot();
  }

  if (STILL) {
    var onStill = function () {
      if (STILL.matches) {
        if (frame) {
          cancelAnimationFrame(frame);
          frame = 0;
        }
        draw(performance.now());
      } else if (!frame) {
        frame = requestAnimationFrame(step);
      }
    };

    if (STILL.addEventListener) STILL.addEventListener("change", onStill);
    else if (STILL.addListener) STILL.addListener(onStill);
  }

  window.addEventListener("scroll", check, { passive: true });

  window.addEventListener("resize", function () {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(function () {
      resizeFrame = 0;
      if (!sizeNow()) return;
      draw(performance.now());
      check();
    });
  });
})();
