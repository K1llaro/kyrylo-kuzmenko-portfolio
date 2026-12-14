/* ============================================================
   site.js — the living parts of the page.
   Field, cover, cube masthead, menu, reveals, pixel art, print.
   ============================================================ */
(function () {
  "use strict";

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var live = $("[data-live]");

  /* ---------------- the field ---------------- */
  var fieldCanvas = $("[data-field]");
  var fieldCtx = fieldCanvas && fieldCanvas.getContext("2d");
  var fw = 0;
  var fh = 0;
  var fimg = null;
  var fdata = null;
  var cell = 7;
  var scrollP = 0;
  var pointer = { x: -9999, y: -9999, on: false };

  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) {
    return (v + 0.5) / 16;
  });

  function hash(x, y, t) {
    var n = Math.sin(x * 12.9898 + y * 78.233 + t * 3.71) * 43758.5453;
    return n - Math.floor(n);
  }

  function sizeField() {
    cell = window.innerWidth < 760 ? 9 : 7;
    fw = Math.ceil(window.innerWidth / cell);
    fh = Math.ceil(window.innerHeight / cell);
    fieldCanvas.width = fw;
    fieldCanvas.height = fh;
    fimg = fieldCtx.createImageData(fw, fh);
    fdata = fimg.data;
  }

  function drawField(time) {
    if (!fieldCtx || !fdata) return;

    var p = scrollP;
    var c0 = 24;
    var c1 = 150;
    var cr = c0 + (c1 - c0) * p;
    var cg = cr;
    var cb = cr;

    var px = pointer.x / cell;
    var py = pointer.y / cell;

    for (var y = 0; y < fh; y++) {
      var ny = y / fh;

      for (var x = 0; x < fw; x++) {
        var i = (y * fw + x) * 4;
        var nx = x / fw;

        var v = Math.sin(nx * 6.4 + ny * 2.0 + time * 0.2 + p * 3.4);
        v += Math.sin(nx * 2.1 - ny * 5.6 - time * 0.12) * 0.78;
        v = (v + 1.78) / 3.56;

        var n = hash(x, y, Math.floor(time * 2.1));
        var val = v * 0.68 + n * 0.32;

        var dx = nx - 0.5;
        var dy = ny - 0.44;
        var d = Math.sqrt(dx * dx * 1.25 + dy * dy);
        val *= 1.22 - d * 1.08;

        var glow = 0;

        if (pointer.on) {
          var pdx = x - px;
          var pdy = y - py;
          var pd = Math.sqrt(pdx * pdx + pdy * pdy);
          if (pd < 34) {
            glow = 1 - pd / 34;
            glow *= glow;
            val += glow * 0.55;
          }
        }

        var bayer = BAYER[(y & 3) * 4 + (x & 3)];

        if (val > 0.42 && val > bayer * 0.94) {
          var a = Math.min(1, (val - bayer) * 1.7);
          var gk = Math.min(1, glow * 0.5);
          fdata[i] = cr + (245 - cr) * gk;
          fdata[i + 1] = cg + (245 - cg) * gk;
          fdata[i + 2] = cb + (245 - cb) * gk;
          fdata[i + 3] = Math.min(255, 20 + a * 92 + gk * 60);
        } else {
          fdata[i + 3] = 0;
        }
      }
    }

    fieldCtx.putImageData(fimg, 0, 0);
  }

  if (fieldCanvas && fieldCtx) {
    sizeField();
    drawField(0.4);

    if (!reduced) {
      var lastField = 0;
      var fieldLoop = function (now) {
        if (!document.hidden && now - lastField > 62) {
          drawField(now / 1000);
          lastField = now;
        }
        requestAnimationFrame(fieldLoop);
      };
      requestAnimationFrame(fieldLoop);
    }

    window.addEventListener("pointermove", function (e) {
      if (e.pointerType && e.pointerType !== "mouse") return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.on = true;
    }, { passive: true });

    document.addEventListener("pointerleave", function () {
      pointer.on = false;
    });

    window.addEventListener("resize", function () {
      sizeField();
      drawField(0.4);
    });
  }

  /* ---------------- scroll ui ---------------- */
  var progressEl = $("[data-progress]");

  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    scrollP = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;

    if (progressEl) progressEl.style.width = (scrollP * 100).toFixed(2) + "%";
  }

  var scrollQueued = false;
  window.addEventListener("scroll", function () {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () {
      onScroll();
      toneUpdate();
      scrollQueued = false;
    });
  }, { passive: true });

  onScroll();

  /* ---------------- nav spy ---------------- */
  var navLinks = $$(".menu-panel__nav a");
  var linkFor = {};

  navLinks.forEach(function (link) {
    var id = (link.getAttribute("href") || "").replace("#", "");
    if (id) linkFor[id] = link;
  });

  if ("IntersectionObserver" in window && navLinks.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) {
          link.classList.remove("is-here");
          link.removeAttribute("aria-current");
        });
        var link = linkFor[entry.target.id];
        if (link) {
          link.classList.add("is-here");
          link.setAttribute("aria-current", "location");
        }
      });
    }, { rootMargin: "-46% 0px -50% 0px" });

    $$("main section[id]").forEach(function (section) { spy.observe(section); });
  }

  /* ---------------- reveal ---------------- */
  var revealEls = $$("[data-reveal]");

  if (revealEls.length && (reduced || !("IntersectionObserver" in window))) {
    revealEls.forEach(function (el) { el.classList.add("is-in"); });
  } else if (revealEls.length) {
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        reveal.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -6% 0px" });

    revealEls.forEach(function (el) { reveal.observe(el); });
  }

  /* ---------------- intro window ---------------- */
  /* On wide screens the DAW window fills the screen under the bar and holds
     still while the page scrolls. The page scroll drives the track list inside
     it, like the program's own scroll bar: panels, lanes and clips move up
     together, and the thumb follows. The track under the mouse is the
     selected one. Sizes are in screenshot pixels (1920 px wide shot). */
  var rpr = $("#about .rpr");

  if (rpr) {
    var TRACK = 89;
    var clips = $$(".rpr__clip", rpr);
    var panels = $$(".rpr__pn", rpr);
    clips.forEach(function (el) {
      el.style.setProperty("--l", (parseInt(el.getAttribute("data-lane"), 10) || 1) - 1);
      el.style.setProperty("--x", parseFloat(el.getAttribute("data-x")) || 0);
      el.style.setProperty("--w", parseFloat(el.getAttribute("data-w")) || 40);
    });
    rpr.style.setProperty("--rpr-n", panels.length);
    var rprVs = $(".rpr__vs", rpr);
    var rprStatus = $(".rpr__status", rpr);
    var rprPlist = $(".rpr__plist", rpr);
    var rprLanes = $(".rpr__lanes", rpr);
    var rprThumb = $(".rpr__thumb", rpr);
    var rprHl = $(".rpr__hl", rpr);
    var rprBar = $(".hud");
    var rprMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    var rprLive = false;
    var rprTop = 0;
    var rprRun = 0;
    var rprStack = rpr.closest(".stack");
    var rprHero = rpr.closest(".hero");
    /* The DAW's top on screen, leaving out the shrink it gets while the
       editor slides over it (a transform moves its box, not its place). */
    var rprAt = function () {
      if (!rprHero) return rpr.getBoundingClientRect().top;
      var off = 0, n = rpr;
      while (n && n !== rprHero) { off += n.offsetTop; n = n.offsetParent; }
      return n === rprHero ? rprHero.getBoundingClientRect().top + off : rpr.getBoundingClientRect().top;
    };
    var rprShift = function () {
      if (!rprStack || !rprHero) return 0;
      return rprHero.getBoundingClientRect().top - rprStack.getBoundingClientRect().top;
    };
    var rprMax = 0;
    var rprScale = 1;
    var rprView = 0;
    var rprSel = -1;
    var rprTick = 0;
    var SLOW = 1.7;
    var BOT = 318, BOT_MIN = 64;
    var rprBot = BOT;
    var rprBotEl = $(".rpr__bot", rpr);
    /* The mixer starts folded down to the transport row, so it does not cover
       the tracks, and rises on its own near the end of the window's scroll.
       Dragging its top edge takes over; a double click there hands it back. */
    var rprAuto = true;
    var rprViewFull = 0, rprMaxFull = 0;
    var rprBotApply = function (h) {
      rprBot = h;
      rprView = rprViewFull + (BOT - h) * rprScale;
      rprMax = Math.max(0, panels.length * TRACK * rprScale - rprView);
      if (rprBotEl) rprBotEl.style.height = rprLive ? (h * rprScale).toFixed(2) + "px" : "";
    };
    var rprAutoBot = function (scrolled) {
      var from = Math.max((rprMaxFull - (BOT - BOT_MIN) * rprScale) * SLOW, rprRun * 0.65);
      var to = Math.min(from + window.innerHeight * 0.3, rprRun);
      if (scrolled <= from) return BOT_MIN;
      if (scrolled >= to || to <= from) return BOT;
      var t = (scrolled - from) / (to - from);
      return BOT_MIN + (BOT - BOT_MIN) * t * t * (3 - 2 * t);
    };

    var rprDraw = function () {
      rprTick = 0;
      if (rprBar && rprLive && rprBar.offsetHeight !== rprTop) { rprMeasure(); return; }
      if (!rprLive) return;
      var scrolled = rprTop - rprAt();
      if (rprAuto) {
        var h = rprAutoBot(scrolled);
        if (Math.abs(h - rprBot) > 0.05) rprBotApply(h);
      }
      var y = scrolled / SLOW;
      y = y < 0 ? 0 : y > rprMax ? rprMax : y;
      var shift = "translate3d(0," + (-y).toFixed(1) + "px,0)";
      if (!rprSdOn) {
        if (rprPlist) rprPlist.style.transform = shift;
        if (rprLanes) rprLanes.style.transform = shift;
      }
      var cap = 82 * rprScale;
      var track = (rprVs ? rprVs.clientHeight : 0) - cap;
      var content = panels.length * TRACK * rprScale;
      var th = Math.max(24, track * Math.min(1, rprView / content));
      if (rprThumb) {
        rprThumb.style.height = th.toFixed(1) + "px";
        rprThumb.style.transform = "translateY(" + (rprMax ? (track - th) * y / rprMax : 0).toFixed(1) + "px)";
      }
      rprY = y;
      if (rprPointer !== null) rprPick();
    };

    /* The track under the mouse is the selected one, as in the program. It stays
       selected when the mouse leaves; scrolling under a still mouse moves it on. */
    var rprY = 0;
    var rprPointer = null;
    var rprSetSel = function (sel) {
      if (sel === rprSel || !panels[sel]) return;
      if (panels[rprSel]) panels[rprSel].classList.remove("is-sel");
      rprSel = sel;
      panels[sel].classList.add("is-sel");
      if (rprHl) rprHl.style.transform = "translateY(" + (sel * TRACK * rprScale).toFixed(1) + "px)";
      if (rprStatus) {
        var name = panels[sel].querySelector("b");
        rprStatus.setAttribute("data-t", "Track " + (sel + 1) + ": " + (name ? name.getAttribute("data-t") : ""));
      }
    };
    var rprPick = function () {
      var mid = $(".rpr__mid", rpr);
      if (!mid || !rprLive) return;
      var r = mid.getBoundingClientRect();
      var inY = rprPointer - r.top;
      if (inY < 0 || inY >= r.height) return;
      rprSetSel(Math.floor((inY + rprY) / (TRACK * rprScale)));
    };
    var rprMidEl = $(".rpr__mid", rpr);
    if (rprMidEl) {
      rprMidEl.addEventListener("pointermove", function (event) {
        if (event.pointerType !== "mouse") return;
        rprPointer = event.clientY;
        rprPick();
      });
      rprMidEl.addEventListener("pointerleave", function () { rprPointer = null; });
    }

    var rprQueue = function () {
      if (!rprTick) rprTick = window.requestAnimationFrame(rprDraw);
    };

    /* Where the browser supports scroll-driven animations, the track list
       is moved by the browser itself, in step with the page scroll, instead
       of a script one frame behind (that lag is what made the window feel
       slow). The script samples the same path it would draw (the list stops
       while the mixer is folded, then follows the mixer up) into keyframes.
       Dragging the mixer by hand falls back to the script. */
    var rprSdOk = !!(window.CSS && CSS.supports && CSS.supports("animation-timeline: scroll()"));
    var rprSdOn = false;
    var rprSdStyle = null;
    var rprYOf = function (scrolled) {
      var h = rprAutoBot(scrolled);
      var view = rprViewFull + (BOT - h) * rprScale;
      var max = Math.max(0, panels.length * TRACK * rprScale - view);
      var y = scrolled / SLOW;
      return y < 0 ? 0 : y > max ? max : y;
    };
    var rprSd = function () {
      var want = rprSdOk && rprLive && rprAuto;
      if (want) {
        var start = rprAt() - rprShift() + (window.pageYOffset || 0) - rprTop;
        var N = 48, rule = "@keyframes rpr-sd {";
        for (var i = 0; i <= N; i += 1) {
          rule += (i * 100 / N).toFixed(3) + "%{transform:translate3d(0," + (-rprYOf(rprRun * i / N)).toFixed(1) + "px,0)}";
        }
        rule += "}";
        if (!rprSdStyle) { rprSdStyle = document.createElement("style"); document.head.appendChild(rprSdStyle); }
        rprSdStyle.textContent = rule;
        rpr.style.setProperty("--rpr-sd-a", start.toFixed(1) + "px");
        rpr.style.setProperty("--rpr-sd-b", (start + rprRun).toFixed(1) + "px");
      }
      if (want !== rprSdOn) {
        rprSdOn = want;
        rpr.classList.toggle("rpr--sd", want);
      }
    };

    var rprMeasure = function () {
      var vw = document.documentElement.clientWidth;
      rprTop = rprBar ? rprBar.offsetHeight : 0;
      var avail = window.innerHeight - rprTop;
      rprScale = vw / 1920;
      rprView = avail - (97 + BOT) * rprScale;
      rprLive = !rprMotion.matches && vw >= 1040 && rprView >= 2.2 * TRACK * rprScale;
      rprMax = Math.max(0, panels.length * TRACK * rprScale - rprView);
      rprRun = Math.round(rprMax * SLOW + window.innerHeight * 0.35);
      /* The page length is set for the full mixer; a lower mixer shows more
         tracks, and the list simply stops scrolling sooner. */
      rprViewFull = rprView;
      rprMaxFull = rprMax;
      rprBotApply(!rprLive ? BOT : rprAuto ? rprAutoBot(rprTop - rprAt()) : rprBot);
      rpr.classList.toggle("is-live", rprLive);
      rpr.style.setProperty("--rpr-top", rprTop + "px");
      rpr.style.setProperty("--rpr-avail", avail + "px");
      rpr.style.setProperty("--rpr-run", rprRun + "px");
      if (rprLive && rprSel < 0) rprSetSel(0);
      if (rprHl && rprSel >= 0) rprHl.style.transform = "translateY(" + (rprSel * TRACK * rprScale).toFixed(1) + "px)";
      if (!rprLive) {
        if (rprPlist) rprPlist.style.transform = "";
        if (rprLanes) rprLanes.style.transform = "";
        if (panels[rprSel]) panels[rprSel].classList.remove("is-sel");
        rprSel = -1;
      }
      rprSd();
      rprDraw();
    };

    /* Keyboard focus on a clip below the view: scroll the page until its track shows. */
    rpr.addEventListener("focusin", function (event) {
      var clip = event.target.closest(".rpr__clip");
      if (!rprLive || !clip) return;
      var lane = (parseInt(clip.getAttribute("data-lane"), 10) || 1) - 1;
      var want = Math.min(rprMax, Math.max(0, (lane + 1) * TRACK * rprScale - rprView));
      var y = rprAt() - rprShift() + (window.pageYOffset || 0) - rprTop + want * SLOW;
      var now = (rprTop - rprAt()) / SLOW;
      if (Math.abs(now - want) > 2 && (lane + 1) * TRACK * rprScale > now + rprView) window.scrollTo(0, Math.round(y));
    });

    /* The lanes never scroll on their own (focus, find in page). */
    [".rpr__arr", ".rpr__panels"].forEach(function (sel) {
      var box = $(sel, rpr);
      if (box) box.addEventListener("scroll", function () { box.scrollTop = 0; box.scrollLeft = 0; });
    });

    /* Toy controls over the crops. Toggles stay on until pressed again (M red,
       S yellow, record crimson, play green, mute turns the speaker red);
       the other buttons only flash. Knobs keep their shading still and turn
       only their pointer; faders slide. Drag knobs and faders up and down;
       a double click resets them. Nothing else happens: they are toys.
       Positions are screenshot pixels inside each picture. */
    var IMG = new URL("./assets/img/daw/", document.baseURI).href;
    var make = function (host, cls, x, y, w, h) {
      if (!host) return null;
      var el = document.createElement("span");
      el.className = "rpr-c " + cls;
      el.style.setProperty("--x", x);
      el.style.setProperty("--y", y);
      el.style.setProperty("--w", w);
      el.style.setProperty("--h", h);
      host.appendChild(el);
      return el;
    };
    var press = function (el) {
      el.addEventListener("pointerdown", function () { el.classList.add("is-down"); });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (n) {
        el.addEventListener(n, function () { el.classList.remove("is-down"); });
      });
    };
    /* a toggle: kind is "", "m", "s", "rec", "play", "spk" */
    var tog = function (host, x, y, w, h, kind, round) {
      if (!host) return;
      var el = make(host, "rpr-c--b" + (kind ? " rpr-c--" + kind : "") + (round ? " is-round" : ""), x, y, w, h);
      press(el);
      el.addEventListener("click", function () { el.classList.toggle("is-on"); });
    };
    /* a momentary button: it lights for a moment and does nothing */
    var tap = function (host, x, y, w, h, round) {
      if (!host) return;
      var el = make(host, "rpr-c--b rpr-c--tap" + (round ? " is-round" : ""), x, y, w, h);
      var timer = 0;
      press(el);
      el.addEventListener("click", function () {
        el.classList.add("is-flash");
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { el.classList.remove("is-flash"); }, 160);
      });
      return el;
    };
    var drag = function (el, prop, min, max, per) {
      var val = 0;
      var start = 0;
      var from = 0;
      var set = function (v) {
        val = Math.max(min, Math.min(max, v));
        el.style.setProperty(prop, val.toFixed(1));
      };
      el.addEventListener("pointerdown", function (event) {
        event.preventDefault();
        el.setPointerCapture(event.pointerId);
        el.classList.add("is-down");
        start = event.clientY;
        from = val;
      });
      el.addEventListener("pointermove", function (event) {
        if (!el.hasPointerCapture(event.pointerId)) return;
        set(from + per(event.clientY - start));
      });
      var end = function () { el.classList.remove("is-down"); };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
      el.addEventListener("dblclick", function () { set(0); });
      set(0);
    };
    /* a knob: the body picture has no pointer; the pointer is drawn on top and turns */
    var knob = function (host, x, y, w, h, img, kind, reach) {
      if (!host) return;
      var el = make(host, "rpr-c--k rpr-c--k-" + kind, x, y, w, h);
      el.style.setProperty("--img", "url(" + IMG + img + ")");
      el.style.setProperty("--r", reach);
      drag(el, "--a", -135, 135, function (dy) { return -dy * 1.6; });
    };
    var fader = function (host, x, y, w, h, img, min, max) {
      if (!host) return;
      var el = make(host, "rpr-c--f", x, y, w, h);
      el.style.setProperty("--img", "url(" + IMG + img + ")");
      drag(el, "--o", min, max, function (dy) {
        var frame = $(".rpr__frame", rpr);
        return dy / ((frame ? frame.clientWidth : 1920) / 1920);
      });
    };

    /* toolbar: sixteen buttons that only flash */
    var tTop = $(".rpr__top", rpr);
    [13, 40, 70, 99, 128, 160, 189, 219].forEach(function (x) { tap(tTop, x, 18, 26, 26); });
    [7, 37, 67, 97, 127, 157, 187, 217].forEach(function (x) { tap(tTop, x, 47, 28, 28); });

    /* track panels (rows are 89 px tall) */
    panels.forEach(function (row) {
      tog(row, 30, 6, 20, 20, "rec", true);
      tog(row, 52, 6, 16, 20, "spk");
      knob(row, 216, 3, 25, 25, "knob-vol.png", "vol", 7.6);
      tog(row, 302, 7, 19, 20, "m");
      tog(row, 321, 7, 19, 20, "s");
      tap(row, 346, 6, 31, 20);
      tap(row, 29, 32, 20, 20);
      tap(row, 49, 32, 15, 20);
      knob(row, 105, 30, 26, 26, "knob-pan.png", "pan", 6.6);
      tap(row, 134, 33, 19, 19);
      tap(row, 153, 33, 58, 19);
      tap(row, 216, 33, 42, 19);
      tap(row, 264, 32, 41, 20);
      tog(row, 310, 35, 16, 16, "", true);
    });

    /* The top edge of the mixer drags up and down, as the dock divider does in
       the program: the mixer gets shorter (it is cut off from below, the
       transport row always stays) or taller again, up to its full height.
       After a drag the mixer stays where it was put; a double click on the
       edge lets it fold and rise with the scroll again. */
    var grip = $(".rpr__grip", rpr);
    if (grip) {
      var gripY = 0, gripFrom = 0;
      var gripMove = function (event) {
        var want = gripFrom - (event.clientY - gripY) / rprScale;
        want = Math.round(Math.max(BOT_MIN, Math.min(BOT, want)));
        rprAuto = false;
        rprSd();
        if (want === rprBot) return;
        rprBotApply(want);
        rprDraw();
      };
      var gripUp = function () {
        rpr.classList.remove("is-sizing");
        window.removeEventListener("pointermove", gripMove);
        window.removeEventListener("pointerup", gripUp);
        window.removeEventListener("pointercancel", gripUp);
      };
      grip.addEventListener("pointerdown", function (event) {
        if (!rprLive || event.button !== 0) return;
        event.preventDefault();
        gripY = event.clientY;
        gripFrom = Math.round(rprBot);
        rpr.classList.add("is-sizing");
        window.addEventListener("pointermove", gripMove);
        window.addEventListener("pointerup", gripUp);
        window.addEventListener("pointercancel", gripUp);
      });
      grip.addEventListener("dblclick", function () { if (rprLive) { rprAuto = true; rprSd(); rprDraw(); } });
    }

    /* transport, play rate and the mixer (the bottom picture starts at y 629) */
    var tBot = $(".rpr__bot", rpr);
    var Y = 629;
    var trGo = tap(tBot, 9, 657 - Y, 23, 24, true);
    var trEnd = tap(tBot, 37, 657 - Y, 23, 24, true);
    tog(tBot, 66, 657 - Y, 26, 26, "rec", true);
    var trPlay = make(tBot, "rpr-c--b rpr-c--play is-round is-on", 96, 657 - Y, 26, 26);
    if (trPlay) press(trPlay);
    tap(tBot, 125, 657 - Y, 23, 24, true);
    var trStop = tap(tBot, 156, 657 - Y, 24, 24, true);
    var trPause = tap(tBot, 183, 657 - Y, 24, 24, true);
    tap(tBot, 1757, 664 - Y, 54, 17);
    tap(tBot, 1730, 652 - Y, 14, 15);
    tap(tBot, 1730, 669 - Y, 14, 15);
    knob(tBot, 1818, 651 - Y, 34, 34, "knob-rate.png", "rate", 0);

    knob(tBot, 37, 707 - Y, 26, 26, "knob-master.png", "pan", 6.6);
    tap(tBot, 106, 697 - Y, 21, 16);
    tog(tBot, 106, 733 - Y, 21, 16, "m");
    tog(tBot, 106, 752 - Y, 21, 16, "s");
    [780, 818, 834, 860, 898].forEach(function (y) { tap(tBot, 106, y - Y, 21, y === 834 ? 17 : 17); });
    fader(tBot, 75, 796 - Y, 26, 46, "cap-master.png", -34, 96);

    for (var st = 0; st < 20; st += 1) {
      var dx = 88 * st;
      knob(tBot, 163 + dx, 692 - Y, 26, 26, "knob-mix.png", "pan", 6.6);
      tog(tBot, 194 + dx, 727 - Y, 20, 19, "m");
      tog(tBot, 194 + dx, 746 - Y, 20, 18, "s");
      tap(tBot, 195 + dx, 772 - Y, 19, 19);
      tap(tBot, 195 + dx, 801 - Y, 19, 21);
      tap(tBot, 195 + dx, 822 - Y, 19, 15);
      tap(tBot, 195 + dx, 844 - Y, 19, 18);
      tog(tBot, 196 + dx, 870.5 - Y, 16, 16, "", true);
      tog(tBot, 165 + dx, 877 - Y, 20, 20, "rec", true);
      tog(tBot, 141 + dx, 876 - Y, 14, 20, "spk-mix");
      fader(tBot, 162 + dx, 754 - Y, 27, 46, "cap.png", -32, 76);
    }

    /* The clock runs from the moment the page opened: bars.beats.hundredths
       at 120 BPM in 4/4 (one beat is half a second), then minutes:seconds.
       Go to start sets it to zero and it keeps running; pause holds it; play
       runs it on; stop sets it to zero and holds it until play. Go to end
       shows infinity signs, since time here has no end, until go to start
       or stop. */
    var clock = tBot ? make(tBot, "rpr__clock", 220, 655 - Y, 210, 31) : null;
    var now = function () { return window.performance ? performance.now() : Date.now(); };
    var clockRun = true;
    var clockFrom = now();
    var clockHeld = 0;
    var clockText = "";
    var clockEnd = false;
    var pad = function (n, len) { n = String(n); while (n.length < len) n = "0" + n; return n; };
    var clockMs = function () { return clockRun ? now() - clockFrom : clockHeld; };
    var clockDraw = function (force) {
      if (!clock) return;
      if (!force && document.hidden) return;
      var ms = Math.floor(clockMs());
      if (clockEnd) {
        if (clockText !== "end") { clockText = "end"; clock.setAttribute("data-t", "\u221e.\u221e.\u221e / \u221e:\u221e.\u221e"); }
        return;
      }
      var beats = ms / 500;
      var text = (Math.floor(beats / 4) + 1) + "." + (Math.floor(beats % 4) + 1) + "." + pad(Math.floor((beats % 1) * 100), 2) +
                 " / " + Math.floor(ms / 60000) + ":" + pad(Math.floor(ms / 1000) % 60, 2) + "." + pad(ms % 1000, 3);
      if (text !== clockText) { clockText = text; clock.setAttribute("data-t", text); }
    };
    var clockSet = function (run, ms) {
      clockRun = run;
      clockEnd = false;
      clockHeld = ms;
      clockFrom = now() - ms;
      if (trPlay) trPlay.classList.toggle("is-on", run);
      clockDraw(true);
    };
    if (trGo) trGo.addEventListener("click", function () { clockSet(clockRun, 0); });
    if (trEnd) trEnd.addEventListener("click", function () { clockEnd = true; clockDraw(true); });
    if (trPause) trPause.addEventListener("click", function () {
      if (!clockRun) return;
      var end = clockEnd;
      clockSet(false, clockMs());
      clockEnd = end;
      clockDraw(true);
    });
    if (trPlay) trPlay.addEventListener("click", function () {
      if (clockRun) return;
      var end = clockEnd;
      clockSet(true, clockHeld);
      clockEnd = end;
      clockDraw(true);
    });
    if (trStop) trStop.addEventListener("click", function () { clockSet(false, 0); });
    clockDraw(true);
    window.setInterval(clockDraw, 50);

    /* On hover and focus a contact button spells out where it goes (the
       link, the e-mail address; the CV button its full name) and grows to
       fit; every other button goes back to its short name. When a button to
       the left folds, the row gains just enough left padding that the button
       under the pointer stays under it (left and right edges move in step,
       so it never slips away mid-way); the padding only makes up for the
       button that just folded, so it cannot build up on a fast sweep.
       Leaving the buttons folds everything. */
    var btns = $$(".rpr__btn[data-alt]", rpr);
    var btnRow = $(".rpr__links", rpr);
    var btnPad = 0;
    var btnLayout = function (k, x) {
      if (!btnRow) return;
      var all = btns.concat([btnRow]);
      var from = btns.map(function (link) { return link.offsetWidth; });
      /* the target layout, measured without animation and without padding */
      all.forEach(function (el) { el.style.transition = "none"; });
      btnRow.style.paddingLeft = "0px";
      btns.forEach(function (link, i) {
        link.textContent = link.getAttribute(i === k ? "data-alt" : "data-short");
        link.style.width = "";
      });
      var want = btns.map(function (link) { return link.offsetWidth; });
      var pad = 0;
      if (k >= 0 && x !== null) {
        var r = btns[k].getBoundingClientRect();
        /* the smallest padding that keeps x inside button k, with a margin */
        var m = Math.min(12, r.width / 2);
        var folded = 0;
        for (var j = 0; j < k; j += 1) folded = Math.max(folded, from[j] - want[j]);
        pad = Math.min(Math.max(0, x + m - r.right), folded);
      }
      /* back to where things are now, then animate to the target */
      btnRow.style.paddingLeft = btnPad + "px";
      btns.forEach(function (link, i) { link.style.width = from[i] + "px"; });
      void btnRow.offsetWidth;
      all.forEach(function (el) { el.style.transition = ""; });
      btnPad = pad;
      btnRow.style.paddingLeft = pad + "px";
      btns.forEach(function (link, i) { link.style.width = want[i] + "px"; });
    };
    /* When the row moves under a pointer that stands still, the browser
       reports the pointer entering and leaving buttons. Those reports are
       ignored (same coordinates as the last change), otherwise the row would
       shake back and forth when the pointer stops in a gap. */
    var btnAt = "";
    var btnStill = function (event) {
      var at = event.clientX + "," + event.clientY;
      if (at === btnAt) return true;
      btnAt = at;
      return false;
    };
    btns.forEach(function (link, i) {
      link.setAttribute("data-short", link.textContent);
      link.addEventListener("mouseenter", function (event) {
        if (btnStill(event)) return;
        btnLayout(i, event.clientX);
      });
      link.addEventListener("mouseleave", function (event) {
        var to = event.relatedTarget;
        if (to && btns.some(function (other) { return other === to || other.contains(to); })) return;
        if (btnStill(event)) return;
        btnLayout(btns.indexOf(document.activeElement), null);
      });
      link.addEventListener("focus", function () {
        if (link.matches(":hover")) return;
        var r = link.getBoundingClientRect();
        btnLayout(i, r.left + r.width / 2);
      });
      link.addEventListener("blur", function () {
        if (!btnRow.matches(":hover")) btnLayout(-1, null);
      });
    });
    window.addEventListener("resize", function () {
      btnPad = 0;
      if (btnRow) btnRow.style.paddingLeft = "";
      btns.forEach(function (link) { link.textContent = link.getAttribute("data-short"); link.style.width = ""; });
    });
    /* Once things settle, the padding shrinks back to the least that still
       keeps the button under the pointer, so the row never stays pushed
       aside for nothing. */
    var btnX = null;
    var btnRelax = function () {
      if (!btnRow || btnX === null || btnPad <= 0) return;
      var k = -1;
      btns.forEach(function (link, i) { if (link.matches(":hover")) k = i; });
      if (k < 0) return;
      var now = parseFloat(getComputedStyle(btnRow).paddingLeft) || 0;
      var r = btns[k].getBoundingClientRect();
      var m = Math.min(12, r.width / 2);
      var need = Math.max(0, btnX + m - (r.right - now));
      if (need < btnPad - 0.5) {
        btnPad = need;
        btnRow.style.paddingLeft = need + "px";
      }
    };
    if (btnRow) {
      btnRow.addEventListener("mousemove", function (event) { btnX = event.clientX; btnRelax(); });
      btnRow.addEventListener("transitionend", function (event) {
        if (event.propertyName === "width" || event.propertyName === "padding-left") btnRelax();
      });
    }
    if (btnRow) btnRow.addEventListener("mouseleave", function () {
      btnAt = "";
      var active = btns.indexOf(document.activeElement);
      btnLayout(active, null);
    });


    rprMeasure();
    window.addEventListener("scroll", rprQueue, { passive: true });
    window.addEventListener("resize", rprMeasure);
    if (rprMotion.addEventListener) rprMotion.addEventListener("change", rprMeasure);
    window.addEventListener("beforeprint", function () { rpr.classList.remove("is-live"); });
    window.addEventListener("afterprint", rprMeasure);
  }

  /* ---------------- manifesto ---------------- */
  var maniLines = $$("[data-lit]");

  if (maniLines.length) {
    if ("IntersectionObserver" in window) {
      var lit = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) entry.target.classList.add("is-lit");
        });
      }, { rootMargin: "-16% 0px -26% 0px" });

      maniLines.forEach(function (line) { lit.observe(line); });
    } else {
      maniLines.forEach(function (line) { line.classList.add("is-lit"); });
    }
  }

  /* ---------------- signal band ---------------- */
  var osc = $("[data-osc]");

  if (osc && osc.getContext) {
    var octx = osc.getContext("2d");
    var OW = 0;
    var OH = 0;
    var oscVisible = true;
    var lastOsc = 0;

    var sizeOsc = function () {
      var rect = osc.getBoundingClientRect();
      OW = Math.max(80, Math.round(rect.width / 3));
      OH = Math.max(24, Math.round(rect.height / 3));
      osc.width = OW;
      osc.height = OH;
    };

    sizeOsc();
    window.addEventListener("resize", sizeOsc);

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        oscVisible = entries[0].isIntersecting;
      }, { threshold: 0.01 }).observe(osc);
    }

    var plot = function (fn, color) {
      octx.fillStyle = color;
      for (var x = 0; x < OW; x++) {
        var py = Math.round(OH * 0.5 - fn(x / OW));
        if (py >= 0 && py < OH) octx.fillRect(x, py, 1, 1);
      }
    };

    var drawOsc = function (now) {
      var t = now / 1000;
      octx.clearRect(0, 0, OW, OH);

      octx.fillStyle = "rgba(255, 255, 255, 0.06)";
      for (var gx = 0; gx < OW; gx += 12) octx.fillRect(gx, 0, 1, OH);

      octx.fillStyle = "rgba(255, 255, 255, 0.35)";
      octx.fillRect(0, Math.round(OH / 2), OW, 1);

      var wave = null;
      var amp = 0.4;
      var playing = window.Tape && window.Tape.isPlaying();

      if (playing) {
        wave = window.Tape.wave();
        amp = 0.35 + window.Tape.levels().low * 0.6;
      }

      plot(function (u) {
        return (Math.sin(u * Math.PI * 6 + t * 1.6) * 0.6 +
          Math.sin(u * Math.PI * 12 - t * 0.9) * 0.25) * OH * 0.34 * amp;
      }, "#2a2a2a");

      plot(function (u) {
        return Math.sin(u * Math.PI * 4 - t * 1.1) * OH * 0.26 * amp;
      }, "#7a7a7a");

      if (wave) {
        var peak = 0.14;
        for (var p = 0; p < wave.length; p += 4) {
          var dev = Math.abs(wave[p] - 128) / 128;
          if (dev > peak) peak = dev;
        }
      }

      octx.fillStyle = "#e0e0e0";
      for (var x = 0; x < OW; x++) {
        var u = x / OW;
        var v;

        if (wave) {
          var index = Math.floor(u * (wave.length - 1));
          v = Math.max(-1, Math.min(1, ((wave[index] - 128) / 128 / peak) * 0.95));
        } else {
          v = Math.sin(u * Math.PI * 8 + t * 2.2) * 0.55 +
            Math.sin(u * Math.PI * 14 - t * 1.3) * 0.2;
        }

        var py = Math.round(OH * 0.5 - v * OH * 0.36);
        if (py >= 0 && py < OH) octx.fillRect(x, py, 1, 1);
      }

      if (playing) {
        var head = Math.round((window.Tape.step / 32) * OW);
        octx.fillStyle = "rgba(255, 255, 255, 0.45)";
        octx.fillRect(head, 0, 1, OH);
      }
    };

    var oscLoop = function (now) {
      if (oscVisible && now - lastOsc > 40) {
        lastOsc = now;
        drawOsc(now);
      }
      requestAnimationFrame(oscLoop);
    };

    if (reduced) {
      drawOsc(600);
    } else {
      requestAnimationFrame(oscLoop);
    }
  }

  /* ---------------- pixel art ---------------- */
  var ART = {
    cassette: function (g) {
      var cream = "#ededed";
      var blood = "#bdbdbd";
      var shell = "#191919";

      g.fillStyle = "#070707";
      g.fillRect(22, 61, 84, 2);

      g.fillStyle = shell;
      g.fillRect(18, 12, 92, 48);
      g.fillStyle = "#3c3c3c";
      g.fillRect(18, 12, 92, 1);
      g.fillRect(18, 12, 1, 48);
      g.fillRect(109, 12, 1, 48);
      g.fillStyle = "#121212";
      g.fillRect(18, 59, 92, 1);

      g.fillStyle = cream;
      g.fillRect(24, 17, 80, 19);
      g.fillStyle = blood;
      g.fillRect(24, 36, 80, 4);
      g.fillStyle = "#5a5a5a";
      g.fillRect(24, 40, 80, 1);

      g.fillStyle = "#7d7d7d";
      g.fillRect(28, 21, 34, 1);
      g.fillStyle = "#b7b7b7";
      g.fillRect(28, 25, 22, 1);
      g.fillRect(28, 29, 46, 1);

      g.fillStyle = "#070406";
      g.fillRect(38, 42, 52, 16);
      g.fillStyle = "#2f2f2f";
      g.fillRect(38, 42, 52, 1);

      var reel = function (cx, cy) {
        g.fillStyle = "#0b0b0b";
        for (var y = -6; y <= 6; y++) {
          var w = Math.floor(Math.sqrt(36 - y * y));
          g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
        }
        g.fillStyle = "#4a4a4a";
        for (var a = 0; a < 16; a++) {
          var ang = (a / 16) * Math.PI * 2;
          g.fillRect(Math.round(cx + Math.cos(ang) * 6), Math.round(cy + Math.sin(ang) * 6), 1, 1);
        }
        g.fillStyle = cream;
        g.fillRect(cx - 2, cy - 1, 4, 2);
        g.fillRect(cx - 1, cy - 2, 2, 4);
      };

      reel(52, 50);
      reel(78, 50);

      g.fillStyle = "#1f1f1f";
      g.fillRect(60, 49, 10, 2);

      g.fillStyle = "#3c3c3c";
      g.fillRect(21, 15, 2, 2);
      g.fillRect(105, 15, 2, 2);
      g.fillRect(21, 55, 2, 2);
      g.fillRect(105, 55, 2, 2);

      g.fillStyle = "#141414";
      g.fillRect(52, 54, 24, 3);
      g.fillStyle = "#222222";
      g.fillRect(56, 55, 16, 1);
    },

    floppy: function (g) {
      g.fillStyle = "#070707";
      g.fillRect(46, 64, 36, 2);

      g.fillStyle = "#1c1c1c";
      g.fillRect(42, 8, 44, 56);
      g.fillStyle = "#3c3c3c";
      g.fillRect(42, 8, 44, 1);
      g.fillRect(42, 8, 1, 56);
      g.fillRect(85, 8, 1, 56);
      g.fillStyle = "#121212";
      g.fillRect(42, 63, 44, 1);

      g.fillStyle = "#8d8d96";
      g.fillRect(52, 8, 24, 16);
      g.fillStyle = "#b9b9b9";
      g.fillRect(52, 8, 24, 1);
      g.fillStyle = "#2a2228";
      g.fillRect(64, 10, 8, 12);
      g.fillStyle = "#6f6f6f";
      g.fillRect(53, 9, 4, 12);

      g.fillStyle = "#ededed";
      g.fillRect(48, 28, 32, 28);

      g.fillStyle = "#7d7d7d";
      g.fillRect(52, 32, 18, 2);
      g.fillStyle = "#b7b7b7";
      g.fillRect(52, 37, 24, 1);
      g.fillRect(52, 40, 24, 1);
      g.fillRect(52, 43, 14, 1);

      g.fillStyle = "#bdbdbd";
      g.fillRect(68, 48, 8, 4);

      g.fillStyle = "#0b0b0b";
      g.fillRect(42, 52, 4, 8);

      g.fillStyle = "#333333";
      g.fillRect(45, 60, 1, 1);
    },

    crt: function (g) {
      g.fillStyle = "#070707";
      g.fillRect(30, 64, 68, 2);

      g.fillStyle = "#1c1c1c";
      g.fillRect(20, 10, 88, 44);
      g.fillStyle = "#3c3c3c";
      g.fillRect(20, 10, 88, 1);
      g.fillStyle = "#151515";
      g.fillRect(16, 52, 96, 4);

      g.fillStyle = "#070406";
      g.fillRect(26, 16, 76, 32);
      g.fillStyle = "#333333";
      g.fillRect(26, 16, 76, 1);
      g.fillRect(26, 16, 1, 32);
      g.fillRect(101, 16, 1, 32);

      for (var y = 0; y < 32; y += 2) {
        for (var x = 0; x < 76; x += 2) {
          var dx = (x - 38) / 40;
          var dy = (y - 16) / 20;
          var v = 1 - Math.sqrt(dx * dx + dy * dy);
          if (v > 0.05 && (v > 0.55 || (x + y) % 4 === 0)) {
            g.fillStyle = v > 0.6 ? "#2e2e2e" : "#151515";
            g.fillRect(26 + x, 16 + y, 2, 2);
          }
        }
      }

      for (var i = 0; i < 76; i++) {
        var wave = Math.sin(i * 0.24) * 5 + Math.sin(i * 0.07) * 3;
        g.fillStyle = "#e0e0e0";
        g.fillRect(26 + i, 32 + Math.round(wave), 1, 1);
      }

      for (var s = 17; s < 48; s += 3) {
        g.fillStyle = "rgba(0,0,0,0.3)";
        g.fillRect(26, s, 76, 1);
      }

      g.fillStyle = "#5a5a5a";
      g.fillRect(30, 20, 10, 1);

      g.fillStyle = "#bdbdbd";
      g.fillRect(96, 53, 2, 2);

      g.fillStyle = "#1c1c1c";
      g.fillRect(56, 56, 16, 5);
      g.fillStyle = "#151515";
      g.fillRect(44, 61, 40, 3);
    },

    wave: function (g) {
      g.fillStyle = "#070707";
      g.fillRect(16, 64, 96, 2);

      g.fillStyle = "#121212";
      g.fillRect(10, 8, 108, 56);
      g.fillStyle = "#3c3c3c";
      g.fillRect(10, 8, 108, 1);
      g.fillRect(10, 8, 1, 56);
      g.fillRect(117, 8, 1, 56);
      g.fillStyle = "#0b0b0b";
      g.fillRect(10, 63, 108, 1);

              g.fillStyle = "rgba(255,255,255,0.12)";
      for (var gy = 16; gy < 62; gy += 8) g.fillRect(12, gy, 104, 1);

      for (var i = 0; i < 26; i++) {
        var hgt = Math.round(6 + Math.abs(Math.sin(i * 0.8) * 18 + Math.sin(i * 0.31) * 9));
        g.fillStyle = i % 7 === 0 ? "#f2f2f2" : (i % 5 === 0 ? "#e0e0e0" : "#bdbdbd");
        g.fillRect(16 + i * 4, 54 - hgt, 2, hgt);
      }

      g.fillStyle = "#f2f2f2";
      g.fillRect(74, 13, 1, 45);
      g.fillRect(73, 13, 3, 1);

      g.fillStyle = "#5a5a5a";
      g.fillRect(16, 12, 22, 1);
      g.fillRect(100, 12, 10, 1);
    }
  };

  $$("canvas[data-art]").forEach(function (canvas) {
    var g = canvas.getContext("2d");
    if (!g) return;
    g.setTransform(2, 0, 0, 2, 0, 0);
    var art = ART[canvas.getAttribute("data-art")];
    if (art) art(g);
  });

  /* ---------------- tracker playhead ---------------- */
  var tracker = $("[data-tracker]");
  var trackerRows = $$("[data-row]", tracker || document);
  var trackerInView = true;

  if (tracker && trackerRows.length) {
    if ("IntersectionObserver" in window) {
      var trackWatch = new IntersectionObserver(function (entries) {
        trackerInView = entries[0].isIntersecting;
      }, { threshold: 0.15 });

      trackWatch.observe(tracker);
    }

    trackerRows.forEach(function (row) {
      row.addEventListener("mouseenter", function () {
        trackerRows.forEach(function (r) { r.classList.remove("is-hit"); });
        row.classList.add("is-hit");
      });
    });

    var shownRow = -1;
    var lastRow = 0;

    var rowLoop = function (now) {
      if (trackerInView && now - lastRow > 80) {
        lastRow = now;
        var index;

        if (window.Tape && window.Tape.isPlaying()) {
          index = Math.floor(window.Tape.step / 4) % trackerRows.length;
        } else if (!reduced) {
          index = Math.floor(performance.now() / 640) % trackerRows.length;
        } else {
          index = -1;
        }

        if (index !== shownRow) {
          shownRow = index;
          trackerRows.forEach(function (row, i) {
            row.classList.toggle("is-hit", i === index);
          });
        }
      }
      requestAnimationFrame(rowLoop);
    };

    requestAnimationFrame(rowLoop);
  }

  /* ---------------- copy ---------------- */
  var copyBtn = $("[data-copy]");

  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var text = copyBtn.getAttribute("data-copy") || "";
      var note = function (ok) {
        copyBtn.textContent = ok ? "copied" : "select it above";
        if (live) live.textContent = ok ? "Email address copied." : "Copy did not work. Select the address.";
        setTimeout(function () { copyBtn.textContent = "copy address"; }, 1900);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { note(true); }, function () { note(false); });
        return;
      }

      var helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.opacity = "0";
      document.body.appendChild(helper);
      helper.select();

      var ok = false;
      try { ok = document.execCommand("copy"); } catch (error) { ok = false; }
      document.body.removeChild(helper);
      note(ok);
    });
  }

  /* ---------------- local visit counter ---------------- */
  var countEl = $("[data-count]");

  if (countEl) {
    var visits = 1;

    try {
      visits = parseInt(window.localStorage.getItem("kk-local-visits") || "0", 10) + 1;
      window.localStorage.setItem("kk-local-visits", String(visits));
    } catch (error) {
      visits = 1;
    }

    countEl.textContent = String(visits).padStart(6, "0");
  }
  /* ---------------- masthead: a wall of cubes that names the page ---------------- */
  /* The line above the page is built from small white cubes. It stays on
     screen and follows the sections: the name at the top, then ARCHIVE,
     RELEASES and so on. On a change every cube turns on its own beat, so the
     word looks rebuilt, not swapped. */

  var wordCanvas = $("[data-wordmark]");
  var wordHead = $(".hud");
  var wordCtx = wordCanvas && wordCanvas.getContext ? wordCanvas.getContext("2d") : null;

  if (wordCanvas && wordHead && wordCtx) {
    /* A stencil face after the reference: heavy six-cell letters, and a light
       one-cell I and L among them. Every mark is a whole square. */
    var CUBE = {
      A: [".####.", ".####.", "##..##", "##..##", "##--##", "##..##", "##..##"],
      B: ["#####.", "##..##", "##..##", "#####.", "##..##", "##..##", "#####."],
      C: [".####.", "######", "##....", "##....", "##....", "######", ".####."],
      D: ["#####.", "##..##", "##..##", "##..##", "##..##", "##..##", "#####."],
      E: ["######", "######", "##....", "##----", "##....", "######", "######"],
      F: ["######", "######", "##....", "##----", "##....", "##....", "##...."],
      G: [".####.", "######", "##....", "##.###", "##..##", "######", ".####."],
      H: ["##..##", "##..##", "##..##", "##--##", "##..##", "##..##", "##..##"],
      I: ["#", "#", "#", "#", "#", "#", "#"],
      K: ["##..##", "##.##.", "##.##.", "####..", "##.##.", "##.##.", "##..##"],
      L: ["#...", "#...", "#...", "#...", "#...", "####", "####"],
      M: ["##...##", "###.###", "##.#.##", "##...##", "##...##", "##...##", "##...##"],
      N: ["##..##", "###.##", "###.##", "######", "##.###", "##.###", "##..##"],
      O: [".####.", "######", "##..##", "##..##", "##..##", "######", ".####."],
      R: ["#####.", "##..##", "##..##", "#####.", "##.##.", "##..##", "##..##"],
      S: [".#####", "######", "##....", ".####.", "....##", "######", "#####."],
      T: ["######", "######", "..##..", "..##..", "..##..", "..##..", "..##.."],
      U: ["##..##", "##..##", "##..##", "##..##", "##..##", "######", ".####."],
      V: ["##..##", "##..##", "##..##", "##..##", "######", ".####.", "..##.."],
      W: ["##...##", "##...##", "##...##", "##.#.##", "##.#.##", "###.###", "##...##"],
      Y: ["##..##", "##..##", "##..##", "######", "..##..", "..##..", "..##.."],
      Z: ["######", "....##", "...##.", "..##..", ".##...", "##....", "######"]
    };
    var CUBE_CODE = { ".": 0, "#": 1, "-": 2 };
    var WORD_TOP = "KYRYLO KUZMENKO";
    var WORD_LIST = [WORD_TOP, "ABOUT ME", "LEARN MORE", "FROM OTHERS", "INDUSTRY", "BEYOND", "GROWTH", "NEXT"];
    var WORD_MS = 660;
    var CUBE_INK = "#f6f6f6";
    var CUBE_SIDE = "#a8a8a8";

    var wordCache = {};
    var wordColsMax = 0;
    var wordCell = 0;
    var wordX = 0;
    var wordY = 0;
    var wordH = 0;
    var wordDpr = 1;
    var wordFrom = null;
    var wordTo = WORD_TOP;
    var wordStart = 0;
    var wordFrame = 0;
    var wordQueued = false;
    var wordResize = 0;
    var wordSections = [];
    var hudCode = $(".hud__code");
    /* Over an editor section the bar spells the section word in ASCII art:
       the letters are drawn once into a tiny canvas, every lit cell becomes
       a character (denser ones where the letter is solid), and the
       characters keep changing, so the word shimmers like terminal art. */
    var hudAsciiWord = "";
    var hudAsciiMask = null;
    var hudAsciiPre = null;
    var ASCII_RAMP = " .:-=+*%#@";
    var ASCII_ANY = "#%@&$*+=-:/\\|()[]{}<>?!01";
    var hudAsciiSize = "";
    var hudAsciiBuild = function (quiet) {
      if (!hudCode || !hudAsciiWord) return;
      /* hidden bars have no size yet: build when the editor look shows */
      if (!hudCode.clientWidth) { hudAsciiSize = ""; return; }
      hudAsciiSize = hudCode.clientWidth + "x" + hudCode.clientHeight + hudAsciiWord;
      var h = hudCode.clientHeight || 40;
      var rows = Math.max(8, Math.min(14, Math.round(h / 7)));
      var cv = document.createElement("canvas");
      var cx = cv.getContext("2d");
      var fpx = rows * 1.25;
      var font = "800 " + fpx + "px Inter, Arial, sans-serif";
      cx.font = font;
      /* a character cell is 0.6 as wide as it is tall: stretch to match */
      var cols = Math.ceil(cx.measureText(hudAsciiWord).width / 0.6) + 2;
      cv.width = cols;
      cv.height = rows;
      cx.setTransform(1 / 0.6, 0, 0, 1, 1, 0);
      cx.font = font;
      cx.textBaseline = "middle";
      cx.fillStyle = "#fff";
      cx.fillText(hudAsciiWord, 0, rows / 2 + rows * 0.04);
      var data = cx.getImageData(0, 0, cols, rows).data;
      hudAsciiMask = { cols: cols, rows: rows, v: [] };
      for (var k = 0; k < cols * rows; k += 1) hudAsciiMask.v.push(data[k * 4 + 3] / 255);
      if (!hudAsciiPre) {
        hudCode.textContent = "";
        hudAsciiPre = document.createElement("pre");
        hudAsciiPre.className = "hc-ascii";
        hudCode.appendChild(hudAsciiPre);
      }
      var fs = h * 0.8 / rows;
      var wide = cols * fs * 0.6;
      var room = hudCode.clientWidth * 0.92;
      if (wide > room) fs *= room / wide;
      hudAsciiPre.style.fontSize = fs.toFixed(2) + "px";
      if (!quiet) hudAsciiDraw(true);
    };
    var hudAsciiDraw = function (all) {
      if (!hudAsciiMask || !hudAsciiPre) return;
      var m = hudAsciiMask, out = "";
      for (var y = 0; y < m.rows; y += 1) {
        for (var x = 0; x < m.cols; x += 1) {
          var v = m.v[y * m.cols + x];
          if (v < 0.25) { out += " "; continue; }
          var r = Math.random();
          if (r < 0.22) out += ASCII_ANY.charAt(Math.floor(Math.random() * ASCII_ANY.length));
          else out += ASCII_RAMP.charAt(Math.min(9, Math.max(2, Math.round(v * 9 - r * 2))));
        }
        out += "\n";
      }
      hudAsciiPre.textContent = out;
    };
    /* A new word does not replace the old one at once: a glitch wave runs
       across the bar, each row a little ahead of or behind the next, and
       the old letters break into noise and settle into the new ones. */
    var hudMorph = null;
    var HUD_MORPH_MS = 1100;
    var hudMorphDraw = function (now) {
      var mo = hudMorph;
      if (!mo || !hudAsciiPre) return;
      var t = Math.min(1, (now - mo.start) / HUD_MORPH_MS);
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      var band = 9;
      var wave = -band - 6 + e * (mo.cols + 2 * band + 12);
      var out = "";
      for (var y = 0; y < mo.rows; y += 1) {
        var lead = mo.jit[y];
        for (var x = 0; x < mo.cols; x += 1) {
          var ox = x - mo.aOff, nx = x - mo.bOff;
          var a = ox >= 0 && ox < mo.a.cols && y < mo.a.rows ? mo.a.v[y * mo.a.cols + ox] : 0;
          var b = nx >= 0 && nx < mo.b.cols && y < mo.b.rows ? mo.b.v[y * mo.b.cols + nx] : 0;
          var d = x - wave - lead;
          var v, r = Math.random();
          if (d > band / 2) v = a;
          else if (d < -band / 2) v = b;
          else {
            /* inside the wave: anything lit on either side is noise, and
               a few sparks fly in the empty cells */
            if (a >= 0.25 || b >= 0.25 || r < 0.12) { out += ASCII_ANY.charAt(Math.floor(Math.random() * ASCII_ANY.length)); continue; }
            out += " ";
            continue;
          }
          if (v < 0.25) { out += " "; continue; }
          if (r < 0.22) out += ASCII_ANY.charAt(Math.floor(Math.random() * ASCII_ANY.length));
          else out += ASCII_RAMP.charAt(Math.min(9, Math.max(2, Math.round(v * 9 - r * 2))));
        }
        out += "\n";
      }
      hudAsciiPre.textContent = out;
      if (t < 1) {
        mo.frame = window.requestAnimationFrame(hudMorphDraw);
      } else {
        hudMorph = null;
        hudAsciiPre.classList.remove("is-morph");
        hudAsciiBuild();
      }
    };
    var hudCodeSet = function (text) {
      if (!hudCode || !text) return;
      var word = String(text).toUpperCase();
      if (word === hudAsciiWord) return;
      var from = hudAsciiMask;
      var fromWord = hudAsciiWord;
      if (hudMorph) { window.cancelAnimationFrame(hudMorph.frame); hudMorph = null; }
      hudAsciiWord = word;
      /* build the new word quietly: drawing it here would flash it for a
         frame before the wave starts */
      hudAsciiBuild(true);
      var to = hudAsciiMask;
      var shown = hudEl && hudEl.classList.contains("hud--ed") && hudCode.clientWidth;
      if (reduced || !shown || !from || !to || !fromWord || from.rows !== to.rows || !hudAsciiPre) {
        hudAsciiDraw(true);
        return;
      }
      var cols = Math.max(from.cols, to.cols);
      var jit = [];
      for (var y = 0; y < to.rows; y += 1) jit.push((Math.random() - 0.5) * 6 + (y - to.rows / 2) * 0.9);
      /* the wider word sets the type size for the whole wave */
      var h = hudCode.clientHeight || 40;
      var fs = h * 0.8 / to.rows;
      var wide = cols * fs * 0.6;
      var room = hudCode.clientWidth * 0.92;
      if (wide > room) fs *= room / wide;
      hudAsciiPre.style.fontSize = fs.toFixed(2) + "px";
      hudAsciiPre.classList.add("is-morph");
      hudMorph = {
        a: from, b: to, cols: cols, rows: to.rows, jit: jit,
        aOff: Math.floor((cols - from.cols) / 2), bOff: Math.floor((cols - to.cols) / 2),
        start: performance.now(), frame: 0
      };
      /* the first frame still shows the old word, drawn now, not next frame */
      hudMorphDraw(hudMorph.start);
    };
    if (hudCode) {
      window.addEventListener("resize", function () { if (!hudMorph) hudAsciiBuild(); });
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!hudMorph) hudAsciiBuild(); });
      if (!reduced) window.setInterval(function () {
        if (!hudEl || !hudEl.classList.contains("hud--ed") || document.hidden || hudMorph) return;
        if (hudAsciiSize !== hudCode.clientWidth + "x" + hudCode.clientHeight + hudAsciiWord) hudAsciiBuild();
        else hudAsciiDraw(false);
      }, 110);
    }
    var wordDrawn = 0;
    var wordStill = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

    var wordCols = function (text) {
      if (wordCache[text]) return wordCache[text];

      var cols = [];
      var parts = text.split(" ");
      var p;
      var i;
      var c;
      var r;
      var g;

      for (p = 0; p < parts.length; p += 1) {
        if (p) {
          for (i = 0; i < 4; i += 1) cols.push(null);
        }

        for (i = 0; i < parts[p].length; i += 1) {
          if (i) cols.push(null);
          g = CUBE[parts[p].charAt(i)];
          if (!g) continue;

          var glyphW = g[0].length;

          for (c = 0; c < glyphW; c += 1) {
            var col = [];
            for (r = 0; r < 7; r += 1) col.push(CUBE_CODE[g[r].charAt(c)] || 0);
            cols.push(col);
          }
        }
      }

      wordCache[text] = cols;
      return cols;
    };

    WORD_LIST.forEach(function (text) {
      var cols = wordCols(text);
      if (cols.length > wordColsMax) wordColsMax = cols.length;
    });
    var wordSizeNow = function () {
      var wide = wordCanvas.clientWidth;
      if (wide < 40 || !wordColsMax) return false;

      wordDpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

      var cell = wide / wordColsMax;
      cell = Math.floor(cell * wordDpr) / wordDpr;
      if (cell < 2) cell = 2;

      var cap = cell * 7;
      var pad = Math.max(6, Math.round(cell * 0.5 * wordDpr) / wordDpr);
      var height = Math.ceil(cap + pad * 2);

      wordCell = cell;
      wordH = height;
      wordX = (wide - wordColsMax * cell) / 2;
      wordY = (height - cap) / 2;

      wordHead.style.setProperty("--word-h", height + "px");

      var total = Math.round(wordHead.getBoundingClientRect().height);
      document.documentElement.style.setProperty("--hud-h", total + "px");

      var cw = Math.round(wide * wordDpr);
      var ch = Math.round(height * wordDpr);

      if (wordCanvas.width !== cw || wordCanvas.height !== ch) {
        wordCanvas.width = cw;
        wordCanvas.height = ch;
      }

      wordCtx.setTransform(wordDpr, 0, 0, wordDpr, 0, 0);
      return true;
    };

    /* A cube seen from the front: the face narrows to a line, the side turns
       into view, the face comes back. All cells use the same turn. */
    var wordCube = function (x, y, w, h, angle, alpha) {
      if (alpha <= 0.015 || w <= 0.3 || h <= 0.3) return;

      var ctx = wordCtx;
      var front = w * Math.abs(Math.cos(angle));
      var side = w * Math.abs(Math.sin(angle));
      var top = y + (wordCell - h) / 2;
      var left = x + wordCell / 2 - (front + side) / 2;

      ctx.globalAlpha = alpha;

      if (side > 0.25) {
        ctx.fillStyle = CUBE_SIDE;
        ctx.fillRect(left, top, side, h);
      }

      if (front > 0.25) {
        ctx.fillStyle = CUBE_INK;
        ctx.fillRect(left + side, top, front, h);
      }

      ctx.globalAlpha = 1;
    };

    var wordDraw = function (now) {
      if (!wordCell) return;

      var ctx = wordCtx;
      var toCols = wordCols(wordTo);
      var fromCols = wordFrom ? wordCols(wordFrom) : null;
      var toStart = Math.round((wordColsMax - toCols.length) / 2);
      var fromStart = fromCols ? Math.round((wordColsMax - fromCols.length) / 2) : 0;
      var live = wordFrom && now - wordStart < WORD_MS;
      var T = live ? Math.max(0, (now - wordStart) / WORD_MS) : 1;

      ctx.clearRect(0, 0, wordCanvas.clientWidth, wordH);

      for (var c = 0; c < wordColsMax; c += 1) {
        var p = live ? Math.min(1, Math.max(0, (T - (c / wordColsMax) * 0.34) / 0.62)) : 1;
        var e = p * p * (3 - 2 * p);
        var toC = c >= toStart && c < toStart + toCols.length ? toCols[c - toStart] : null;
        var fromC = fromCols && c >= fromStart && c < fromStart + fromCols.length ? fromCols[c - fromStart] : null;

        for (var r = 0; r < 7; r += 1) {
          var was = fromC ? fromC[r] || 0 : 0;
          var is = toC ? toC[r] || 0 : 0;
          if (!was && !is) continue;

          var block = wordCell * 0.9;
          var x = wordX + c * wordCell;
          var y = wordY + r * wordCell;

          /* Every cell is the same square, so the letters hold whole blocks
             only. No half bars. */
          var fromW = block;
          var fromH = block;
          var toW = block;
          var toH = block;

          if (was && is) {
            /* A cube that stays lit only rocks and lifts: it keeps the word
               readable while the wave passes through. */
            var wx = fromW + (toW - fromW) * e;
            var hy = fromH + (toH - fromH) * e;
            wordCube(x, y - Math.sin(e * Math.PI) * wordCell * 0.3, wx, hy, Math.sin(e * Math.PI) * 0.5, 1);
          } else if (was) {
            wordCube(x, y, fromW * (1 - e * 0.82), fromH * (1 - e * 0.82), e * Math.PI * 0.5, 1 - e);
          } else {
            wordCube(x, y, toW * (0.22 + e * 0.78), toH * (0.22 + e * 0.78), (1 - e) * Math.PI * 0.5, e);
          }
        }
      }
    };
    var wordPick = function () {
      var line = (window.innerHeight || 700) * 0.44;
      var text = WORD_TOP;

      for (var i = 0; i < wordSections.length; i += 1) {
        if (wordSections[i].el.getBoundingClientRect().top <= line) text = wordSections[i].word;
      }

      /* The last section is short: the page stops before its top reaches the
         line, so near the bottom the page names it. */
      if (wordSections.length) {
        var last = wordSections[wordSections.length - 1].el;
        var atEnd = window.innerHeight + (window.pageYOffset || 0) >= document.documentElement.scrollHeight - 4;

        if (atEnd || last.getBoundingClientRect().top <= (window.innerHeight || 700) * 0.62) {
          text = wordSections[wordSections.length - 1].word;
        }
      }

      return text;
    };

    var wordStep = function (now) {
      wordFrame = 0;

      if (wordFrom && now - wordStart >= WORD_MS) wordFrom = null;

      if (!wordFrom && now - wordDrawn < 34) {
        wordFrame = requestAnimationFrame(wordStep);
        return;
      }

      wordDrawn = now;
      wordDraw(now);

      /* Redraw only while a word is folding in. A still masthead costs nothing. */
      if (wordFrom && !(wordStill && wordStill.matches)) {
        wordFrame = requestAnimationFrame(wordStep);
      }
    };

    var wordSet = function (text) {
      hudCodeSet(text);
      if (!text || text === wordTo) return;

      if (wordStill && wordStill.matches) {
        wordFrom = null;
        wordTo = text;
        wordDraw(performance.now());
        return;
      }

      wordFrom = wordTo;
      wordTo = text;
      wordStart = performance.now();

      if (!wordFrame) wordFrame = requestAnimationFrame(wordStep);
    };

    var wordCheck = function () {
      if (wordQueued) return;
      wordQueued = true;
      requestAnimationFrame(function () {
        wordQueued = false;
        wordSet(wordPick());
      });
    };

    [["learn", "LEARN MORE"], ["voices", "FROM OTHERS"], ["industry", "INDUSTRY"], ["community", "BEYOND"], ["growth", "GROWTH"], ["next", "NEXT"]].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el) wordSections.push({ el: el, word: pair[1] });
    });

    if (wordSizeNow()) {
      wordTo = wordPick();
      hudCodeSet(wordTo);
      wordDrawn = performance.now();
      wordDraw(wordDrawn);

      if (!(window.matchMedia && window.matchMedia("(forced-colors: active)").matches)) {
        document.documentElement.classList.add("words");
      }

      if (!(wordStill && wordStill.matches)) {
        wordFrame = requestAnimationFrame(wordStep);
      }
    }

    window.addEventListener("scroll", wordCheck, { passive: true });

    window.addEventListener("resize", function () {
      if (wordResize) return;
      wordResize = requestAnimationFrame(function () {
        wordResize = 0;
        if (!wordSizeNow()) return;
        wordDraw(performance.now());
        wordCheck();
      });
    });
  }

  /* The masthead opens over the screen while the page sits at the top and
     folds back into the bar on the first scroll. The page below is inert
     while the cover is up, so the keyboard cannot reach it. */
  var hudOpen = document.documentElement.classList.contains("hud-open");
  var hudBelow = [document.getElementById("main"), document.querySelector(".foot")];
  var menuOpen = false;
  var setMenu = null;

  /* The cover and the section menu both lock the page below. One helper keeps
     the two states from fighting each other. */
  function setMainInert() {
    hudBelow.forEach(function (el) { if (el) el.inert = hudOpen || menuOpen; });
  }

  /* The bar takes the opposite tone of the band under it: white paper on
     the black sections, black glass on the white ones. The probe is the
     last row of the bar, so the flip lands on the exact pixel where the
     next band touches the header. Every tone change fades, so the bar
     slides between the two looks instead of snapping. */
  var hudEl = $(".hud");
  var toneBands = $$("main > section, main > .sec, .stack > section, .stack > .sec, .doc > section, .foot");
  var toneReady = false;

  var toneNow = function () {
    if (!hudEl || !toneBands.length) return;

    var probe = hudEl.getBoundingClientRect().bottom - 1;

    var dark = true;
    var daw = false;
    /* Over an editor section the bar takes the editor's look. */
    var edNow = false;
    for (var i = toneBands.length - 1; i >= 0; i -= 1) {
      var r = toneBands[i].getBoundingClientRect();
      if (r.top <= probe && r.bottom > probe) {
        /* the document and the footer are paper: the bar turns white too */
        dark = !toneBands[i].classList.contains("sec--light");
        /* Over the DAW window the bar turns into the program's menu bar. */
        var win = toneBands[i].querySelector(".rpr");
        if (win) {
          var w = win.getBoundingClientRect();
          /* also above the window (the strip passed on the way to and from
             the cover), so the old pixel name never flashes up there */
          daw = w.bottom > probe;
        }
        var codeWin = toneBands[i].querySelector(".ed");
        if (codeWin) edNow = codeWin.getBoundingClientRect().bottom > probe;
        break;
      }
    }

    hudEl.classList.toggle("hud--light", dark && !daw && !edNow);
    hudEl.classList.toggle("hud--daw", daw);
    hudEl.classList.toggle("hud--ed", dark && !daw && edNow);
    /* the DAW window covers the screen: switch off the full-screen grain
       (a blend over the window's moving layers is what made it stutter) */
    document.documentElement.classList.toggle("in-daw", daw);
  };

  var toneUpdate = function () {
    if (!hudEl) return;
    if (hudOpen) {
      toneReady = false;
      hudEl.classList.remove("hud--light");
      hudEl.classList.remove("hud--daw");
      hudEl.classList.remove("hud--ed");
      document.documentElement.classList.remove("in-daw");
      return;
    }
    if (toneReady) toneNow();
  };

  /* The cover cycles through five looks, one second each, fading between them
     (see the stylesheet), starting with the plain one. It only cycles while
     the cover is open and motion is welcome (otherwise the plain look
     stays); leaving the cover brings the pixel name back to the bar. */
  var coverVeil = $(".hud-veil");
  var coverLines = $("[data-cover-lines]");
  var coverStep = 0;
  var coverTimer = 0;
  var coverSet = function (n) {
    coverStep = n;
    if (coverVeil) coverVeil.setAttribute("data-cover", n);
    if (hudEl) hudEl.setAttribute("data-cover", n);
  };
  var coverChaos = $(".cover__chaos");
  var coverGl = $(".cover__gl");
  /* the chaos warp breathes (SVG animation); keep it still for reduced motion */
  if (reduced) $$("#cover-chaos animate").forEach(function (el) { el.parentNode.removeChild(el); });
  var coverDraw = function () {
    /* the filtered looks are drawn at a fixed size and shrunk to fit */
    [coverChaos].forEach(function (el) {
      if (!el) return;
      var fit = Math.min(1, document.documentElement.clientWidth * 0.86 / (el.offsetWidth || 1));
      el.style.setProperty("--k", fit.toFixed(3));
    });
    if (coverGl) {
      var root = document.documentElement;
      var glFit = Math.min(1, root.clientWidth * 0.94 / 1480, window.innerHeight * 0.8 / 240);
      coverGl.style.setProperty("--k", glFit.toFixed(3));
    }
    if (!coverLines) return;
    var box = coverLines.parentNode;
    var h = parseFloat(getComputedStyle(box).fontSize) * 1.5;
    if (!h) return;
    var mid = window.innerHeight / 2;
    var above = Math.ceil((mid - h / 2) / h);
    var count = above * 2 + 2;
    var code = {};
    code[above] = '<b class="s">"KYRYLO KUZMENKO"</b><b class="cover__caret"></b>';
    var html = "";
    for (var i = 0; i < count; i += 1) {
      html += '<div class="cover__ln' + (i === above ? " is-cur" : "") + '"><i>' + (i + 1) + "</i><span>" + (code[i] || "") + "</span></div>";
    }
    coverLines.innerHTML = html;
    coverLines.style.top = (mid - h / 2 - above * h).toFixed(1) + "px";
    /* the code column starts where the main line is centred on screen */
    var rows = coverLines.children;
    var main = rows[above] && rows[above].children[1];
    var gutter = rows[above] && rows[above].children[0];
    if (main && gutter) {
      var pad = Math.max(0, (box.clientWidth - main.scrollWidth) / 2 - gutter.offsetWidth);
      for (var r = 0; r < rows.length; r += 1) rows[r].children[1].style.paddingLeft = pad.toFixed(1) + "px";
    }
  };
  var coverRun = function (on) {
    window.clearInterval(coverTimer);
    coverTimer = 0;
    if (!on) { coverSet(0); return; }
    coverSet(1);
    if (reduced) return;
    coverDraw();
    coverTimer = window.setInterval(function () { coverSet(coverStep % 5 + 1); }, 1000);
  };
  coverSet(hudOpen ? 1 : 0);
  window.addEventListener("resize", function () { if (coverTimer) coverDraw(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (coverTimer) coverDraw(); });

  var hudState = function () {
    var open = (window.pageYOffset || 0) < 24;
    if (open === hudOpen) return;
    hudOpen = open;
    document.documentElement.classList.toggle("hud-open", open);
    coverRun(open);
    setMainInert();
    if (open) {
      toneUpdate();
    } else {
      toneReady = true;
      toneNow();
    }
  };

  window.addEventListener("scroll", hudState, { passive: true });
  setMainInert();

  /* The first scroll leaves the cover in one step. The page stops at the top
     of the About slide and holds there for one second. The bar content takes
     the push and sways back while the hold runs. */
  var GATE_MS = 1000;
  var gateHead = $("#about .rpr") || $("#about .sec__head");
  var gateBar = $(".hud");

  if (gateHead && gateBar && !reduced) {
    var gateHeld = false;
    var gateTimer = 0;

    var gateSway = function () {
      gateBar.classList.remove("is-sway");
      void gateBar.offsetWidth;
      gateBar.classList.add("is-sway");
      void gateBar.offsetWidth;
    };

    var gateKick = function () {
      gateHeld = true;
      gateSway();
      var stop = gateHead.getBoundingClientRect().top +
                 (window.pageYOffset || 0) -
                 gateBar.getBoundingClientRect().bottom -
                 (gateHead.classList.contains("is-live") ? 0 : 30);
      window.scrollTo({ top: Math.max(0, stop), behavior: "smooth" });
      window.clearTimeout(gateTimer);
      gateTimer = window.setTimeout(function () { gateHeld = false; }, GATE_MS);
    };

    window.addEventListener("wheel", function (event) {
      if (event.ctrlKey || event.deltaY < 0) {
        gateHeld = false;
        return;
      }

      if (event.deltaY === 0) return;

      var atTop = (window.pageYOffset || 0) < 2;

      if (!atTop && !gateHeld) return;

      event.preventDefault();

      if (atTop && !gateHeld) gateKick();
    }, { passive: false });

    var touchY = 0;
    var touchOn = false;

    window.addEventListener("touchstart", function (event) {
      if (event.touches.length !== 1 ||
          document.documentElement.classList.contains("menu-open")) {
        touchOn = false;
        return;
      }
      touchOn = (window.pageYOffset || 0) < 2;
      touchY = event.touches[0].clientY;
    }, { passive: true });

    window.addEventListener("touchmove", function (event) {
      if (!touchOn || event.touches.length !== 1) return;

      var dy = touchY - event.touches[0].clientY;

      if (dy <= 0) {
        touchOn = false;
        gateHeld = false;
        return;
      }

      var atTop = (window.pageYOffset || 0) < 2;

      if (!atTop && !gateHeld) return;

      event.preventDefault();

      if (atTop && !gateHeld) gateKick();
    }, { passive: false });
  }

  /* A deep link to a section opens on that section, not on the cover. */
  if (!location.hash || location.hash === "#top") hudState();
  if (hudOpen) coverRun(true);

  if (!hudOpen) {
    toneReady = true;
    toneNow();
  }

  var toneRefresh = function () {
    if (toneReady) toneNow();
  };

  window.addEventListener("resize", toneRefresh);
  window.addEventListener("load", toneRefresh);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(toneRefresh);
  }

  /* ---------------- section menu ---------------- */
  var menuBtn = $("[data-menu]");
  var menuPanel = $("[data-menu-panel]");
  var menuClose = $("[data-menu-close]");
  var menuLinks = menuPanel ? $$("a, button", menuPanel) : [];

  if (menuBtn && menuPanel) {
    setMenu = function (open, returnFocus) {
      menuOpen = open;
      document.documentElement.classList.toggle("menu-open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuPanel.setAttribute("aria-hidden", String(!open));
      menuPanel.inert = !open;
      menuPanel.classList.toggle("is-open", open);
      setMainInert();

      if (open) {
        window.setTimeout(function () {
          if (!menuOpen) return;
          var first = menuPanel.querySelector(".menu-panel__nav a");
          if (first) first.focus();
        }, 60);
      } else if (returnFocus) {
        menuBtn.focus();
      }
    };

    menuBtn.addEventListener("click", function () {
      setMenu(!menuOpen, false);
    });

    if (menuClose) {
      menuClose.addEventListener("click", function () { setMenu(false, true); });
    }

    $$("a", menuPanel).forEach(function (link) {
      link.addEventListener("click", function () {
        var id = (link.getAttribute("href") || "").replace("#", "");
        setMenu(false, false);

        var target = id ? document.getElementById(id) : null;
        if (!target) return;

        var head = target.querySelector("h2, h1");
        if (!head) return;

        /* The cover keeps the page inert until the jump starts. Wait for it,
           then move the keyboard to the section title. */
        var focusHead = function (tries) {
          var main = document.getElementById("main");
          if (main && main.inert && tries < 60) {
            window.setTimeout(function () { focusHead(tries + 1); }, 50);
            return;
          }
          head.setAttribute("tabindex", "-1");
          head.focus({ preventScroll: true });
        };

        window.setTimeout(function () { focusHead(0); }, 80);
      });
    });

    document.addEventListener("keydown", function (event) {
      if (!menuOpen) return;

      if (event.key === "Escape") {
        event.preventDefault();
        setMenu(false, true);
        return;
      }

      if (event.key !== "Tab" || !menuLinks.length) return;

      var first = menuLinks[0];
      var last = menuLinks[menuLinks.length - 1];
      var here = document.activeElement;

      if (event.shiftKey && here === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && here === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (menuOpen && window.innerWidth > 1100) setMenu(false, false);
    });
  }

  /* ---------------- testimonial slider ---------------- */
  var quotesBox = $("[data-quotes]");

  if (quotesBox) {
    var quotes = $$(".quote", quotesBox);
    var quoteCount = $("[data-quotes-count]", quotesBox);
    var quoteIndex = 0;

    var showQuote = function (next) {
      if (!quotes.length) return;
      quoteIndex = (next + quotes.length) % quotes.length;

      quotes.forEach(function (quote, i) {
        var on = i === quoteIndex;
        quote.classList.toggle("is-active", on);
        quote.setAttribute("aria-hidden", String(!on));
      });

      if (quoteCount) {
        quoteCount.textContent = String(quoteIndex + 1).padStart(2, "0") + " / " + String(quotes.length).padStart(2, "0");
      }
    };

    var prevQuote = $("[data-prev]", quotesBox);
    var nextQuote = $("[data-next]", quotesBox);

    if (prevQuote) prevQuote.addEventListener("click", function () { showQuote(quoteIndex - 1); });
    if (nextQuote) nextQuote.addEventListener("click", function () { showQuote(quoteIndex + 1); });

    showQuote(0);
  }

  /* ---------------- print ---------------- */
  var openedForPrint = [];

  window.addEventListener("beforeprint", function () {
    if (menuOpen && setMenu) setMenu(false, false);

    openedForPrint = $$("details").map(function (item) {
      var was = item.open;
      item.open = true;
      return [item, was];
    });
  });

  window.addEventListener("afterprint", function () {
    openedForPrint.forEach(function (pair) { pair[0].open = pair[1]; });
    openedForPrint = [];
  });

  /* ---------------- placeholders ---------------- */
  $$("[data-placeholder]").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();
      if (live) live.textContent = "This link is a placeholder. Add the real URL in index.html.";
      link.classList.add("is-missing");
      window.setTimeout(function () { link.classList.remove("is-missing"); }, 1400);
    });
  });

  /* ---------------- skip the cover ---------------- */
  /* The windows at the top of the page are pinned (sticky) while the
     next one slides over them, so a pinned window's box on screen is not
     where it lies in the page. Links into them measure from the real
     place: the windows before it, then the offsets inside it. */
  var stackY = function (el) {
    var stack = $(".stack");
    var y0 = window.pageYOffset || 0;
    var layer = null;
    for (var n = el; stack && n && n !== stack; n = n.parentElement) {
      if (n.parentElement === stack) layer = n;
    }
    if (!layer) return el.getBoundingClientRect().top + y0;
    var top = stack.getBoundingClientRect().top + y0;
    for (var k = layer.previousElementSibling; k; k = k.previousElementSibling) top += k.offsetHeight;
    var off = 0, m = el;
    while (m && m !== layer) { off += m.offsetTop; m = m.offsetParent; }
    if (m !== layer) off = el.getBoundingClientRect().top - layer.getBoundingClientRect().top;
    return top + off;
  };

  var stackGo = function (target, id) {
    var margin = parseFloat(window.getComputedStyle(target).scrollMarginTop) || 0;
    window.scrollTo({ top: Math.max(0, stackY(target) - margin), behavior: reduced ? "auto" : "smooth" });
    if (window.history && history.pushState) history.pushState(null, "", "#" + id);
  };

  document.addEventListener("click", function (event) {
    var link = event.target.closest && event.target.closest('a[href^="#"]');
    if (!link || link.classList.contains("skip") || event.defaultPrevented) return;
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var id = (link.getAttribute("href") || "").slice(1);
    var target = id ? document.getElementById(id) : null;
    var stack = $(".stack");
    if (!target || !stack || !stack.contains(target)) return;
    event.preventDefault();
    stackGo(target, id);
  });

  var skipLink = $(".skip");
  var aboutHead = document.getElementById("about-title");

  if (skipLink && aboutHead) {
    skipLink.addEventListener("click", function (event) {
      event.preventDefault();
      aboutHead.setAttribute("tabindex", "-1");
      window.scrollTo({ top: Math.max(0, stackY($("#about .rpr") || aboutHead)), behavior: reduced ? "auto" : "smooth" });
      window.setTimeout(function () { aboutHead.focus({ preventScroll: true }); }, reduced ? 0 : 460);
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && hudOpen && !menuOpen && !event.defaultPrevented) {
      window.scrollTo(0, 60);
    }
  });

  /* ---------------- editor sections: line numbers and minimap ---------------- */
  /* Every line of the two files gets its number, in source order, so a
     folded talk skips its numbers as folding does in the editor. The
     minimap draws each line as thin bars in its syntax colour, and the
     slider and scrollbar follow the part of the file on screen. */
  var ED_LINE = ".cl, .sec__title, .value h3, .value p, .split .meta, .marks h4, .marks p, .slot, .talk summary, .fields p, .talk__shot";
  var edWins = [];

  $$(".ed").forEach(function (ed) {
    var view = $(".ed__view", ed);
    if (!view) return;
    var TILE = ".value, .marks li, .split__side, .talk";
    var tiles = $$(TILE, view);
    var lines = $$(ED_LINE, view).filter(function (el) {
      return !el.closest(TILE) && !el.classList.contains("sec__title");
    });
    lines.forEach(function (el, i) {
      var ln = document.createElement("i");
      ln.className = "ln";
      ln.setAttribute("aria-hidden", "true");
      ln.setAttribute("data-n", String(i + 1));
      el.insertBefore(ln, el.firstChild);
    });

    var status = $(".ed__ln", ed);
    if (status) {
      view.addEventListener("mouseover", function (event) {
        var ln = null;
        for (var el = event.target; el && el !== view; el = el.parentNode) {
          if (el.firstChild && el.firstChild.className === "ln") { ln = el.firstChild; break; }
        }
        if (ln) status.textContent = "Ln " + ln.getAttribute("data-n") + ", Col 1";
      });
    }

    var map = $(".ed__map", ed);
    var canvas = map && $(".ed__mm", map);
    if (canvas && canvas.getContext) {
      edWins.push({ ed: ed, view: view, lines: lines.concat(tiles), map: map, canvas: canvas,
                    slider: $(".ed__slider", map), thumb: $(".ed__thumb", map), scale: 0.12 });
    }
  });

  var edColour = function (el) {
    if (el.classList.contains("cl")) return el.textContent.indexOf("export") === 0 ? "#569cd6" : "#d4d4d4";
    if (el.classList.contains("talk__shot")) return "#3a3a3a";
    if (el.classList.contains("meta") || el.classList.contains("slot") || el.classList.contains("sec__title")) return "#6a9955";
    if (el.tagName === "H3" || el.tagName === "H4") return "#9cdcfe";
    return "#ce9178";
  };

  var edDraw = function (w) {
    if (!w.map.offsetWidth) return;
    var top = w.view.getBoundingClientRect().top;
    var viewH = w.view.offsetHeight || 1;
    var mapH = w.map.clientHeight || 1;
    var cs = window.getComputedStyle(w.view);
    var rowH = parseFloat(cs.lineHeight) || 25;
    var chW = rowH / 1.75 * 0.6;
    /* three pixels for each row of text, less if the file is long */
    w.scale = Math.min(3 / rowH, mapH / viewH);
    var dpr = window.devicePixelRatio || 1;
    var W = 90, H = Math.max(1, Math.ceil(viewH * w.scale));
    w.canvas.width = W * dpr;
    w.canvas.height = H * dpr;
    w.canvas.style.height = H + "px";
    var g = w.canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    var row = Math.max(1, rowH * w.scale * 0.66);
    w.lines.forEach(function (el) {
      if (!el.offsetParent) return;
      var r = el.getBoundingClientRect();
      var y = (r.top - top) * w.scale;
      var ls = window.getComputedStyle(el);
      var padL = parseFloat(ls.paddingLeft) || 0;
      var gx = parseFloat(window.getComputedStyle(w.view.parentNode).getPropertyValue("--gx")) || 74;
      var x = 3 + Math.max(0, padL - gx) / chW;
      g.fillStyle = edColour(el);
      if (el.matches(".value, .marks li, .split__side, .talk")) {
        g.fillStyle = "#3a3a3a";
        g.fillRect(x, y + 1, Math.max(4, W - x - 6), Math.max(2, r.height * w.scale - 2));
        return;
      }
      if (el.classList.contains("talk__shot")) {
        g.globalAlpha = 0.9;
        g.fillRect(x, y + 2, Math.min(56, W - x - 4), Math.max(2, (r.height - 14) * w.scale));
        g.globalAlpha = 1;
        return;
      }
      var chars = el.textContent.length + (el.classList.contains("cl") ? 0 : 3);
      var per = Math.max(10, Math.floor((r.width - padL - (parseFloat(ls.paddingRight) || 0)) / chW));
      var rows = Math.max(1, Math.round(r.height / rowH));
      g.globalAlpha = 0.75;
      for (var k = 0; k < rows && chars > 0; k += 1) {
        var n = Math.min(chars, per);
        g.fillRect(x, y + k * rowH * w.scale, Math.min(n * 0.8, W - x - 2), row);
        chars -= n;
      }
      g.globalAlpha = 1;
    });
    edPlace(w);
  };

  var edPlace = function (w) {
    if (!w.map.offsetWidth) return;
    var r = w.view.getBoundingClientRect();
    var hud = parseFloat(window.getComputedStyle(document.documentElement).getPropertyValue("--hud-h")) || 0;
    var winH = (window.innerHeight || 800) - hud;
    var from = Math.max(0, hud - r.top);
    var to = Math.min(r.height, hud - r.top + winH);
    var vis = Math.max(0, to - from);
    var mapH = w.map.clientHeight || 1;
    if (w.slider) {
      w.slider.style.transform = "translateY(" + (from * w.scale).toFixed(1) + "px)";
      w.slider.style.height = (vis * w.scale).toFixed(1) + "px";
    }
    if (w.thumb) {
      w.thumb.style.transform = "translateY(" + (from / r.height * mapH).toFixed(1) + "px)";
      w.thumb.style.height = Math.max(20, vis / r.height * mapH).toFixed(1) + "px";
    }
  };

  /* Focused reading: the switch beside "sections" dims the editor window
     and lifts the text tiles. The choice is remembered. */
  var focusBtn = $("[data-focus]");
  if (focusBtn) {
    var focusSet = function (on) {
      document.documentElement.classList.toggle("is-focus", on);
      focusBtn.setAttribute("aria-pressed", on ? "true" : "false");
      try { window.localStorage.setItem("focus-read", on ? "1" : "0"); } catch (e) {}
    };
    var focusWas = false;
    try { focusWas = window.localStorage.getItem("focus-read") === "1"; } catch (e) {}
    focusSet(focusWas);
    focusBtn.addEventListener("click", function () {
      focusSet(!document.documentElement.classList.contains("is-focus"));
    });
  }

  /* Stacked windows: the DAW, the editor, the document. Each one but the
     last is pinned at its last view (its top is set so its bottom meets
     the screen's bottom), and as the next slides over it, it shrinks a
     little and goes dark. */
  var stackEl = $(".stack");
  var stackKids = stackEl ? Array.prototype.filter.call(stackEl.children, function (n) {
    return n.matches(".hero, .sec--ed, .doc");
  }) : [];
  var stackPairs = [];
  for (var si = 0; si + 1 < stackKids.length; si += 1) {
    stackPairs.push({
      under: stackKids[si],
      over: stackKids[si + 1],
      veil: stackKids[si].querySelector(":scope > .stack__veil"),
      shrink: stackKids[si].querySelector(".rpr") || stackKids[si].querySelector(":scope > .ed"),
      last: -1
    });
  }
  if (stackPairs.length) {
    var stackSize = function () {
      var vh = window.innerHeight || 800;
      stackPairs.forEach(function (pair) {
        pair.under.style.setProperty("--stack-top", Math.min(0, vh - pair.under.offsetHeight) + "px");
      });
    };
    var stackFx = function () {
      var vh = window.innerHeight || 800;
      stackPairs.forEach(function (pair) {
        var p = 1 - pair.over.getBoundingClientRect().top / vh;
        p = p < 0 ? 0 : p > 1 ? 1 : p;
        if (Math.abs(p - pair.last) < 0.002) return;
        pair.last = p;
        if (pair.veil) pair.veil.style.opacity = (p * 0.78).toFixed(3);
        if (pair.shrink) pair.shrink.style.transform = p <= 0 ? "" : "scale(" + (1 - p * 0.07).toFixed(4) + ")";
      });
    };
    var stackQueued = false;
    window.addEventListener("scroll", function () {
      if (stackQueued) return;
      stackQueued = true;
      window.requestAnimationFrame(function () { stackQueued = false; stackFx(); });
    }, { passive: true });
    window.addEventListener("resize", function () {
      stackSize();
      stackPairs.forEach(function (pair) { pair.last = -1; });
      stackFx();
    });
    if (window.ResizeObserver) {
      var stackRo = new ResizeObserver(function () { stackSize(); });
      stackPairs.forEach(function (pair) { stackRo.observe(pair.under); });
    }
    stackSize();
    stackFx();
  }

  /* Both files share one window: the file in view is the active tab, the
     selected row in the explorer and the name in the breadcrumbs. */
  var edFiles = $$(".ed__file");
  var edWin = edFiles.length ? edFiles[0].closest(".ed") : null;
  var edCur = "";
  var edFileSeen = false;
  var edFileNow = function () {
    if (!edWin) return;
    var head = $(".ed__head", edWin);
    var line = (head ? head.getBoundingClientRect().bottom : 0) + (window.innerHeight || 800) * 0.25;
    var cur = edFiles[0];
    edFiles.forEach(function (f) { if (f.getBoundingClientRect().top <= line) cur = f; });
    var name = cur.getAttribute("data-file");
    if (name === edCur) return;
    edCur = name;
    $$(".ed__tab[data-file], .ed__row[data-file]", edWin).forEach(function (el) {
      el.classList.toggle("is-on", el.getAttribute("data-file") === name);
    });
    var cf = $(".ed__cf", edWin);
    var cs = $(".ed__cs", edWin);
    if (cf) cf.textContent = name;
    if (cs) cs.textContent = cur.getAttribute("data-sym") || "";
    /* the crumb and the new tab settle in, not snap */
    if (edFileSeen && !reduced) {
      $$(".ed__crumb, .ed__tab.is-on, .ed__row.is-on", edWin).forEach(function (el) {
        el.classList.remove("is-swap");
        void el.offsetWidth;
        el.classList.add("is-swap");
      });
    }
    edFileSeen = true;
  };
  if (edWin) {
    var edFileQueued = false;
    window.addEventListener("scroll", function () {
      if (edFileQueued) return;
      edFileQueued = true;
      window.requestAnimationFrame(function () { edFileQueued = false; edFileNow(); });
    }, { passive: true });
    edFileNow();

    /* The editor's buttons answer like the DAW's: they light under the
       pointer and flash for a moment on a click, and do nothing else. A
       file in the explorer or a tab opens its section of the page. */
    var ED_HIT = ".ed__menu > span, .ed__cmd, .ed__win > svg, .ed__act-ico, .ed__more, .ed__pane-head, " +
      ".ed__row, .ed__x, .ed__tab, .ed__tabs-end > svg, .ed__status > span:not(.ed__gap)";
    edWin.addEventListener("click", function (event) {
      var el = event.target.closest && event.target.closest(ED_HIT);
      if (!el || !edWin.contains(el)) return;
      el.classList.remove("is-flash");
      void el.offsetWidth;
      el.classList.add("is-flash");
      window.clearTimeout(el.edFlash);
      el.edFlash = window.setTimeout(function () { el.classList.remove("is-flash"); }, 160);
      var go = el.getAttribute("data-go");
      var target = go ? document.getElementById(go) : null;
      /* the about file opens the DAW window itself, as the skip link does */
      var daw = go === "about" ? $("#about .rpr") : null;
      if (daw) {
        window.scrollTo({ top: Math.max(0, stackY(daw)), behavior: reduced ? "auto" : "smooth" });
        if (window.history && history.pushState) history.pushState(null, "", "#about");
      } else if (target) stackGo(target, go);
    });
  }

  /* The section titles in ASCII art, built like the word in the bar. */
  var ART_RAMP = " .:-=+*%#@";
  var ART_ANY = "#%@&$*+=-:/\\|()[]{}<>?!01";
  var edArts = [];
  $$(".ed .sec__head").forEach(function (head) {
    var h2 = $(".sec__title", head);
    if (!h2) return;
    var pre = document.createElement("pre");
    pre.className = "ed-art";
    pre.setAttribute("aria-hidden", "true");
    head.appendChild(pre);
    h2.classList.add("is-art");
    edArts.push({ head: head, pre: pre, text: h2.textContent.replace(/\s+/g, " ").trim().toUpperCase(), size: "", mask: null });
  });

  var edArtMask = function (text, rows) {
    var cv = document.createElement("canvas");
    var cx = cv.getContext("2d");
    var font = "800 " + rows * 1.25 + "px Inter, Arial, sans-serif";
    cx.font = font;
    var cols = Math.ceil(cx.measureText(text).width / 0.6) + 2;
    cv.width = cols;
    cv.height = rows;
    cx.setTransform(1 / 0.6, 0, 0, 1, 1, 0);
    cx.font = font;
    cx.textBaseline = "middle";
    cx.fillStyle = "#fff";
    cx.fillText(text, 0, rows / 2 + rows * 0.04);
    var data = cx.getImageData(0, 0, cols, rows).data;
    var v = [];
    for (var k = 0; k < cols * rows; k += 1) v.push(data[k * 4 + 3] / 255);
    return { cols: cols, rows: rows, v: v };
  };

  var edArtDraw = function (a) {
    if (!a.mask) return;
    var out = "";
    a.mask.forEach(function (m, n) {
      if (n) out += "\n";
      for (var y = 0; y < m.rows; y += 1) {
        for (var x = 0; x < m.cols; x += 1) {
          var v = m.v[y * m.cols + x];
          if (v < 0.25) { out += " "; continue; }
          var r = Math.random();
          if (r < 0.22) out += ART_ANY.charAt(Math.floor(Math.random() * ART_ANY.length));
          else out += ART_RAMP.charAt(Math.min(9, Math.max(2, Math.round(v * 9 - r * 2))));
        }
        out += "\n";
      }
    });
    a.pre.textContent = out;
  };

  var edArtBuild = function (a) {
    var cs = window.getComputedStyle(a.head);
    var room = a.head.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    if (room <= 0) return;
    var size = room + a.text;
    if (size === a.size) return;
    a.size = size;
    var rows = 8;
    var masks = [edArtMask(a.text, rows)];
    var fs = Math.min(4.6, room / (masks[0].cols * 0.6));
    if (fs < 3 && a.text.indexOf(" ") > 0) {
      /* too small on one line: split the words into two lines */
      var words = a.text.split(" ");
      var best = 1, diff = 1e9;
      for (var i = 1; i < words.length; i += 1) {
        var d = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
        if (d < diff) { diff = d; best = i; }
      }
      masks = [words.slice(0, best).join(" "), words.slice(best).join(" ")].map(function (t) { return edArtMask(t, rows); });
      fs = Math.min(4.6, room / (Math.max(masks[0].cols, masks[1].cols) * 0.6));
    }
    a.mask = masks;
    a.pre.style.fontSize = fs.toFixed(2) + "px";
    edArtDraw(a);
  };

  if (edArts.length) {
    var edArtsAll = function () { edArts.forEach(edArtBuild); };
    window.addEventListener("resize", edArtsAll);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { edArts.forEach(function (a) { a.size = ""; }); edArtsAll(); });
    edArtsAll();
    if (!reduced) window.setInterval(function () {
      if (document.hidden) return;
      edArts.forEach(function (a) {
        var r = a.pre.getBoundingClientRect();
        if (r.bottom > 0 && r.top < (window.innerHeight || 800)) edArtDraw(a);
      });
    }, 120);
  }


  if (edWins.length) {
    var edQueued = false;
    var edDrawAll = function () {
      edQueued = false;
      edWins.forEach(edDraw);
    };
    var edLater = function () {
      if (!edQueued) { edQueued = true; window.requestAnimationFrame(edDrawAll); }
    };
    var edPlaceQueued = false;
    window.addEventListener("scroll", function () {
      if (edPlaceQueued) return;
      edPlaceQueued = true;
      window.requestAnimationFrame(function () {
        edPlaceQueued = false;
        edWins.forEach(function (w) {
          var r = w.ed.getBoundingClientRect();
          if (r.bottom > 0 && r.top < (window.innerHeight || 800)) edPlace(w);
        });
      });
    }, { passive: true });
    if (window.ResizeObserver) {
      var edRo = new ResizeObserver(edLater);
      edWins.forEach(function (w) { edRo.observe(w.view); edRo.observe(w.map); });
    } else {
      window.addEventListener("resize", edLater);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(edLater);
    edLater();
  }

})();
