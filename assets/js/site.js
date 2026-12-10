/* ============================================================
   site.js — the living parts of the page.
   Field, boot, reveal, terminal, pixel art, tape UI, tracker.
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
    var r0 = 44, g0 = 7, b0 = 15;
    var r1 = 186, g1 = 17, b1 = 38;
    var cr = r0 + (r1 - r0) * p;
    var cg = g0 + (g1 - g0) * p;
    var cb = b0 + (b1 - b0) * p;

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
          if (pd < 13) {
            glow = 1 - pd / 13;
            glow *= glow;
            val += glow * 1.05;
          }
        }

        var bayer = BAYER[(y & 3) * 4 + (x & 3)];

        if (val > 0.42 && val > bayer * 0.94) {
          var a = Math.min(1, (val - bayer) * 1.7);
          var gk = Math.min(1, glow * 1.2);
          fdata[i] = cr + (238 - cr) * gk;
          fdata[i + 1] = cg + (96 - cg) * gk;
          fdata[i + 2] = cb + (118 - cb) * gk;
          fdata[i + 3] = Math.min(255, 20 + a * 92 + gk * 120);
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
  var railFill = $("[data-rail-fill]");
  var pctEl = $("[data-pct]");
  var sideEl = $("[data-side]");

  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    scrollP = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;

    if (progressEl) progressEl.style.width = (scrollP * 100).toFixed(2) + "%";
    if (railFill) railFill.style.height = (scrollP * 100).toFixed(2) + "%";
    if (pctEl) pctEl.textContent = String(Math.round(scrollP * 100)).padStart(2, "0");
    if (sideEl) sideEl.textContent = scrollP > 0.52 ? "side b" : "side a";
  }

  var scrollQueued = false;
  window.addEventListener("scroll", function () {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(function () {
      onScroll();
      scrollQueued = false;
    });
  }, { passive: true });

  onScroll();

  /* ---------------- nav spy ---------------- */
  var navLinks = $$(".hud__nav a");
  var linkFor = {};

  navLinks.forEach(function (link) {
    var id = (link.getAttribute("href") || "").replace("#", "");
    if (id) linkFor[id] = link;
  });

  if ("IntersectionObserver" in window && navLinks.length) {
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        navLinks.forEach(function (link) { link.classList.remove("is-here"); });
        var link = linkFor[entry.target.id];
        if (link) link.classList.add("is-here");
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

      octx.fillStyle = "rgba(242, 233, 228, 0.055)";
      for (var gx = 0; gx < OW; gx += 12) octx.fillRect(gx, 0, 1, OH);

      octx.fillStyle = "rgba(176, 31, 58, 0.4)";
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
      }, "#4a0a18");

      plot(function (u) {
        return Math.sin(u * Math.PI * 4 - t * 1.1) * OH * 0.26 * amp;
      }, "#8f1a30");

      if (wave) {
        var peak = 0.14;
        for (var p = 0; p < wave.length; p += 4) {
          var dev = Math.abs(wave[p] - 128) / 128;
          if (dev > peak) peak = dev;
        }
      }

      octx.fillStyle = "#d9556f";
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
        octx.fillStyle = "rgba(242, 233, 228, 0.45)";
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
      var cream = "#e8dccb";
      var blood = "#b01f3a";
      var shell = "#1e1016";

      g.fillStyle = "#080407";
      g.fillRect(22, 61, 84, 2);

      g.fillStyle = shell;
      g.fillRect(18, 12, 92, 48);
      g.fillStyle = "#4a2836";
      g.fillRect(18, 12, 92, 1);
      g.fillRect(18, 12, 1, 48);
      g.fillRect(109, 12, 1, 48);
      g.fillStyle = "#120a10";
      g.fillRect(18, 59, 92, 1);

      g.fillStyle = cream;
      g.fillRect(24, 17, 80, 19);
      g.fillStyle = blood;
      g.fillRect(24, 36, 80, 4);
      g.fillStyle = "#5c0d1f";
      g.fillRect(24, 40, 80, 1);

      g.fillStyle = "#7d1a2e";
      g.fillRect(28, 21, 34, 1);
      g.fillStyle = "#b7a08f";
      g.fillRect(28, 25, 22, 1);
      g.fillRect(28, 29, 46, 1);

      g.fillStyle = "#070406";
      g.fillRect(38, 42, 52, 16);
      g.fillStyle = "#3a1a24";
      g.fillRect(38, 42, 52, 1);

      var reel = function (cx, cy) {
        g.fillStyle = "#0b070a";
        for (var y = -6; y <= 6; y++) {
          var w = Math.floor(Math.sqrt(36 - y * y));
          g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
        }
        g.fillStyle = "#5a2838";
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

      g.fillStyle = "#2a0b14";
      g.fillRect(60, 49, 10, 2);

      g.fillStyle = "#4a2836";
      g.fillRect(21, 15, 2, 2);
      g.fillRect(105, 15, 2, 2);
      g.fillRect(21, 55, 2, 2);
      g.fillRect(105, 55, 2, 2);

      g.fillStyle = "#140b10";
      g.fillRect(52, 54, 24, 3);
      g.fillStyle = "#2a1219";
      g.fillRect(56, 55, 16, 1);
    },

    floppy: function (g) {
      g.fillStyle = "#080407";
      g.fillRect(46, 64, 36, 2);

      g.fillStyle = "#1c1016";
      g.fillRect(42, 8, 44, 56);
      g.fillStyle = "#4a2836";
      g.fillRect(42, 8, 44, 1);
      g.fillRect(42, 8, 1, 56);
      g.fillRect(85, 8, 1, 56);
      g.fillStyle = "#120a10";
      g.fillRect(42, 63, 44, 1);

      g.fillStyle = "#8d8d96";
      g.fillRect(52, 8, 24, 16);
      g.fillStyle = "#b9b9c2";
      g.fillRect(52, 8, 24, 1);
      g.fillStyle = "#2a2228";
      g.fillRect(64, 10, 8, 12);
      g.fillStyle = "#6f6f78";
      g.fillRect(53, 9, 4, 12);

      g.fillStyle = "#e8dccb";
      g.fillRect(48, 28, 32, 28);

      g.fillStyle = "#7d1a2e";
      g.fillRect(52, 32, 18, 2);
      g.fillStyle = "#b7a08f";
      g.fillRect(52, 37, 24, 1);
      g.fillRect(52, 40, 24, 1);
      g.fillRect(52, 43, 14, 1);

      g.fillStyle = "#b01f3a";
      g.fillRect(68, 48, 8, 4);

      g.fillStyle = "#0b070a";
      g.fillRect(42, 52, 4, 8);

      g.fillStyle = "#3a1e2a";
      g.fillRect(45, 60, 1, 1);
    },

    crt: function (g) {
      g.fillStyle = "#080407";
      g.fillRect(30, 64, 68, 2);

      g.fillStyle = "#1c1016";
      g.fillRect(20, 10, 88, 44);
      g.fillStyle = "#4a2836";
      g.fillRect(20, 10, 88, 1);
      g.fillStyle = "#150b11";
      g.fillRect(16, 52, 96, 4);

      g.fillStyle = "#070406";
      g.fillRect(26, 16, 76, 32);
      g.fillStyle = "#3a1e2a";
      g.fillRect(26, 16, 76, 1);
      g.fillRect(26, 16, 1, 32);
      g.fillRect(101, 16, 1, 32);

      for (var y = 0; y < 32; y += 2) {
        for (var x = 0; x < 76; x += 2) {
          var dx = (x - 38) / 40;
          var dy = (y - 16) / 20;
          var v = 1 - Math.sqrt(dx * dx + dy * dy);
          if (v > 0.05 && (v > 0.55 || (x + y) % 4 === 0)) {
            g.fillStyle = v > 0.6 ? "#3a0a18" : "#1c0509";
            g.fillRect(26 + x, 16 + y, 2, 2);
          }
        }
      }

      for (var i = 0; i < 76; i++) {
        var wave = Math.sin(i * 0.24) * 5 + Math.sin(i * 0.07) * 3;
        g.fillStyle = "#d9556f";
        g.fillRect(26 + i, 32 + Math.round(wave), 1, 1);
      }

      for (var s = 17; s < 48; s += 3) {
        g.fillStyle = "rgba(0,0,0,0.3)";
        g.fillRect(26, s, 76, 1);
      }

      g.fillStyle = "#5c0d1f";
      g.fillRect(30, 20, 10, 1);

      g.fillStyle = "#b01f3a";
      g.fillRect(96, 53, 2, 2);

      g.fillStyle = "#1c1016";
      g.fillRect(56, 56, 16, 5);
      g.fillStyle = "#150b11";
      g.fillRect(44, 61, 40, 3);
    },

    wave: function (g) {
      g.fillStyle = "#080407";
      g.fillRect(16, 64, 96, 2);

      g.fillStyle = "#120a10";
      g.fillRect(10, 8, 108, 56);
      g.fillStyle = "#432434";
      g.fillRect(10, 8, 108, 1);
      g.fillRect(10, 8, 1, 56);
      g.fillRect(117, 8, 1, 56);
      g.fillStyle = "#0b070a";
      g.fillRect(10, 63, 108, 1);

      g.fillStyle = "rgba(176,31,58,0.14)";
      for (var gy = 16; gy < 62; gy += 8) g.fillRect(12, gy, 104, 1);

      for (var i = 0; i < 26; i++) {
        var hgt = Math.round(6 + Math.abs(Math.sin(i * 0.8) * 18 + Math.sin(i * 0.31) * 9));
        g.fillStyle = i % 7 === 0 ? "#f2e9e4" : (i % 5 === 0 ? "#d9556f" : "#b01f3a");
        g.fillRect(16 + i * 4, 54 - hgt, 2, hgt);
      }

      g.fillStyle = "#f2e9e4";
      g.fillRect(74, 13, 1, 45);
      g.fillRect(73, 13, 3, 1);

      g.fillStyle = "#5c0d1f";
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

  /* ---------------- sound ---------------- */
  var hudBtn = $("[data-sound]");
  var hudLabel = $("[data-sound-label]");
  var mainBtn = $("[data-sound-main]");
  var mainLabel = $("[data-sound-main-label]");
  var mainIcon = mainBtn ? $(".btn__ico", mainBtn) : null;

  function syncSound(on) {
    if (hudBtn) {
      hudBtn.setAttribute("aria-pressed", on ? "true" : "false");
      hudBtn.setAttribute("aria-label", on ? "Stop the soundtrack" : "Play the soundtrack");
    }
    if (hudLabel) hudLabel.textContent = on ? "sound on" : "sound off";
    if (mainLabel) mainLabel.textContent = on ? "stop the loop" : "play the loop";
    if (mainIcon) mainIcon.textContent = on ? "■" : "▶";
  }

  var busy = false;

  function toggleSound() {
    if (busy) return;

    if (!window.Tape || !window.Tape.supported) {
      if (live) live.textContent = "This browser cannot play the generated sound.";
      return;
    }

    busy = true;

    window.Tape.toggle().then(function (on) {
      busy = false;
      syncSound(on);
      if (live) {
        live.textContent = on
          ? "Sound on. A generated loop at 84 BPM, A minor."
          : "Sound off.";
      }
    });
  }

  [hudBtn, mainBtn].forEach(function (el) {
    if (el) el.addEventListener("click", toggleSound);
  });

  window.addEventListener("keydown", function (e) {
    if (e.key !== "m" && e.key !== "M") return;
    var tag = (e.target && e.target.tagName) || "";
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (e.target && e.target.isContentEditable) return;
    toggleSound();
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

  /* ---------------- hero name: one line, bent into a bow ---------------- */
  var arcBox = $("[data-arc]");

  if (arcBox) {
    var arcTitle = $(".hero__title", arcBox);
    var arcLine = $(".hero__arc", arcBox);
    var arcProbe = document.createElement("canvas").getContext("2d");
    var ARC = { scale: 0.54, curve: 0.05, gap: 0.022, tilt: 11, max: 320 };
    var arcSlots = [];
    var arcSplit = false;
    var arcFont = "";
    var arcFace = { style: "normal", weight: "400", family: '"Anton", sans-serif' };
    var arcGeom = null;
    var arcPaint = null;
    var arcCanvas = null;
    var arcGL = null;
    var arcProg = null;
    var arcLoc = {};
    var arcMaskCv = null;
    var arcHCv = null;
    var arcOutCv = null;
    var arcTexMask = null;
    var arcTexH = null;
    var arcTexChrome = null;
    var arcTexRing = null;
    var arcTexReady = false;
    var arcOffX = 0;
    var arcOffY = 0;
    var arcBlur = 12;
    var arcChromeTex = null;

    var arcFontNow = function () {
      if (arcTitle) {
        var cs = window.getComputedStyle(arcTitle);
        arcFace = { style: cs.fontStyle, weight: cs.fontWeight, family: cs.fontFamily };
      }
      return arcFace.style + " " + arcFace.weight + " 100px " + arcFace.family;
    };

    var arcWidth = function (ch) {
      if (!arcProbe) return 55;
      arcProbe.font = arcFont;
      return arcProbe.measureText(ch).width;
    };

    var arcBuild = function () {
      if (!arcTitle || !arcLine || arcSplit) return;

      var text = arcLine.textContent.replace(/\s+/g, " ").trim();
      if (!text) return;

      arcFont = arcFontNow();

      var word = 0;
      arcLine.textContent = "";
      arcSlots = [];

      Array.prototype.forEach.call(text, function (ch) {
        if (ch === " ") {
          word += 1;
          var space = document.createElement("span");
          space.className = "hero__arc-space";
          space.textContent = " ";
          space.setAttribute("aria-hidden", "true");
          arcLine.appendChild(space);
          arcSlots.push({ ch: ch, el: space, space: true, last: false });
          return;
        }

        var el = document.createElement("i");
        el.textContent = ch;
        el.setAttribute("aria-hidden", "true");
        el.className = word === 0 ? "is-word-first" : "is-word-last";
        arcLine.appendChild(el);
        arcSlots.push({ ch: ch, el: el, space: false, last: word > 0 });
      });

      arcSplit = true;
    };

    var arcLayout = function () {
      if (!arcSplit || !arcTitle) return;

      var avail = arcTitle.clientWidth;
      if (avail < 80) return;

      var n = arcSlots.length;
      var gap = ARC.gap * 100;
      var widths = arcSlots.map(function (slot) { return Math.max(1, arcWidth(slot.ch)); });
      var scales = widths.map(function () { return 1; });
      var spaceIndex = 0;
      var lefts = [];
      var centers = [];
      var dys = [];
      var angs = [];
      var laid = 0;
      var spaceCenter = 0;
      var firstCenter = 0;
      var lastCenter = 0;
      var pass;
      var i;

      for (i = 0; i < n; i += 1) {
        if (arcSlots[i].space) { spaceIndex = i; break; }
      }

      /* The pinch sits on the gap between the names. The middle letters
         shrink, so the line gets shorter: repeat until sizes and width agree. */
      for (pass = 0; pass < 4; pass += 1) {
        laid = 0;
        lefts = [];
        centers = [];

        for (i = 0; i < n; i += 1) {
          if (i) laid += gap;
          lefts.push(laid);
          var w = widths[i] * scales[i];
          centers.push(laid + w / 2);
          laid += w;
        }

        spaceCenter = centers[spaceIndex];
        firstCenter = centers[0];
        lastCenter = centers[n - 1];

        for (i = 0; i < n; i += 1) {
          var t = centers[i] < spaceCenter
            ? (centers[i] - spaceCenter) / Math.max(1, spaceCenter - firstCenter)
            : (centers[i] - spaceCenter) / Math.max(1, lastCenter - spaceCenter);
          scales[i] = ARC.scale + (1 - ARC.scale) * Math.pow(Math.abs(t), 1.15);
        }
      }

      /* One last pass with the final sizes. */
      laid = 0;
      lefts = [];
      centers = [];

      for (i = 0; i < n; i += 1) {
        if (i) laid += gap;
        lefts.push(laid);
        var w2 = widths[i] * scales[i];
        centers.push(laid + w2 / 2);
        laid += w2;
      }

      spaceCenter = centers[spaceIndex];
      firstCenter = centers[0];
      lastCenter = centers[n - 1];

      var fs = Math.min(((avail * 0.94) / laid) * 100, ARC.max);
      var k = fs / 100;

      /* Line the letters up by the middle of their capitals, not by the
         font box, so the small middle letters sit on the same axis. */
      var capTop = 0.72;
      var capGap = 0;
      var fa = 80;
      var fd = 20;

      if (arcProbe) {
        arcProbe.font = arcFont;
        var hm = arcProbe.measureText("H");
        fa = hm.fontBoundingBoxAscent || 80;
        fd = hm.fontBoundingBoxDescent || 20;
        var ca = hm.actualBoundingBoxAscent || 72;
        var cd = hm.actualBoundingBoxDescent || 0;
        capTop = (ca + cd) / 100;
        capGap = (fa - fd + cd - ca) / 2;
      }

      var height = fs * (capTop + 0.14 + ARC.curve);
      var midY = height / 2;

      arcTitle.style.fontSize = fs + "px";
      arcTitle.style.height = height + "px";

      for (i = 0; i < n; i += 1) {
        var slot = arcSlots[i];
        if (!slot.el) continue;

        var t2 = centers[i] < spaceCenter
          ? (centers[i] - spaceCenter) / Math.max(1, spaceCenter - firstCenter)
          : (centers[i] - spaceCenter) / Math.max(1, lastCenter - spaceCenter);
        var s = scales[i];
        var angle = ARC.tilt * t2;
        var dy = (midY - fs / 2) - ARC.curve * fs * (1 - t2 * t2) - capGap * k;

        if (slot.space) {
          slot.el.style.width = ((widths[i] * s + gap) * k).toFixed(2) + "px";
          dys[i] = 0;
          angs[i] = 0;
          continue;
        }

        slot.el.style.marginRight = (-(widths[i] - widths[i] * s) + (i === n - 1 ? 0 : gap)) * k + "px";
        slot.el.style.transform =
          "translateY(" + dy.toFixed(2) + "px) rotate(" + angle.toFixed(2) + "deg) scale(" + s.toFixed(3) + ")";

        dys[i] = dy;
        angs[i] = angle;
      }

      arcGeom = {
        fs: fs,
        k: k,
        shift: Math.max(0, (avail - laid * k) / 2),
        fa: fa,
        fd: fd,
        cap: capTop,
        family: arcFace.family,
        weight: arcFace.weight,
        style: arcFace.style,
        lefts: lefts,
        widths: widths,
        scales: scales,
        dys: dys,
        angs: angs,
        slots: arcSlots
      };

      if (arcPaint) arcPaint(arcGeom);
    };

    /* ---------------- chrome paint ---------------- */
    /* The line is rasterised twice: a colour mask and a blurred height map.
       The shader reads the height as a bevel, reflects a banded sky off it
       and adds rim light, so the letters read as polished metal. The DOM
       letters stay for layout, selection and the no-WebGL fallback. */

    var ARC_VS = [
      "attribute vec2 aPos;",
      "varying vec2 vUv;",
      "void main() {",
      "  vUv = aPos * 0.5 + 0.5;",
      "  gl_Position = vec4(aPos, 0.0, 1.0);",
      "}"
    ].join("\n");

    var ARC_FS = [
      "#ifdef GL_FRAGMENT_PRECISION_HIGH",
      "precision highp float;",
      "#else",
      "precision mediump float;",
      "#endif",
      "varying vec2 vUv;",
      "uniform sampler2D uMask;",
      "uniform sampler2D uHeight;",
      "uniform sampler2D uChrome;",
      "uniform sampler2D uRing;",
      "uniform float uDetail;",
      "uniform vec2 uStep;",
      "uniform vec2 uSize;",
      "uniform vec2 uBand;",
      "uniform float uSlope;",
      "float hash21(vec2 p) {",
      "  return fract(sin(dot(p, vec2(41.31, 289.17))) * 43758.5453);",
      "}",
      "float vnoise(vec2 p) {",
      "  vec2 i = floor(p);",
      "  vec2 f = fract(p);",
      "  f = f * f * (3.0 - 2.0 * f);",
      "  float a = hash21(i);",
      "  float b = hash21(i + vec2(1.0, 0.0));",
      "  float c = hash21(i + vec2(0.0, 1.0));",
      "  float d = hash21(i + vec2(1.0, 1.0));",
      "  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);",
      "}",

      "vec3 ramp(float t) {",
      "  vec3 c = vec3(1.00, 1.00, 1.00);",
      "  c = mix(c, vec3(0.72, 0.86, 0.99), smoothstep(0.08, 0.16, t));",
      "  c = mix(c, vec3(0.30, 0.47, 0.62), smoothstep(0.32, 0.42, t));",
      "  c = mix(c, vec3(0.05, 0.10, 0.16), smoothstep(0.54, 0.62, t));",
      "  c = mix(c, vec3(0.30, 0.52, 0.74), smoothstep(0.70, 0.76, t));",
      "  c = mix(c, vec3(1.00, 1.00, 1.00), smoothstep(0.84, 0.92, t));",
      "  return c;",
      "}",
      "void main() {",
      "  vec2 uv = vec2(vUv.x, 1.0 - vUv.y);",
      "  float cov = texture2D(uMask, uv).a;",
      "  if (cov < 0.004) discard;",
      "  float hl = texture2D(uHeight, uv - vec2(uStep.x, 0.0)).a;",
      "  float hr = texture2D(uHeight, uv + vec2(uStep.x, 0.0)).a;",
      "  float ht = texture2D(uHeight, uv - vec2(0.0, uStep.y)).a;",
      "  float hb = texture2D(uHeight, uv + vec2(0.0, uStep.y)).a;",
      "  vec3 n = normalize(vec3((hl - hr) * uSlope, (hb - ht) * uSlope, 1.0));",
      "  float tt = (uv.y - uBand.x) / max(uBand.y - uBand.x, 0.01);",
      "  vec2 suv = vec2(0.01 + uv.x * 0.98, 0.28 + tt * 0.44);",
      "  suv += vec2(n.x, -n.y) * 0.035;",
      "  vec3 tex = texture2D(uChrome, suv).rgb;",
      "  tex = pow(max(tex, 0.0), vec3(0.72));",
      "  tex = tex * 1.02 + vec3(0.05, 0.07, 0.10);",
      "  tex = max(tex, vec3(0.09, 0.12, 0.16));",
      "  vec3 col = mix(ramp(tt), tex, uDetail);",
      "  float tilt = n.x * -0.55 + n.y * 0.80;",
      "  float hi = smoothstep(0.08, 0.42, tilt);",
      "  float lo = smoothstep(0.05, 0.36, -tilt);",
      "  col = mix(col, vec3(1.00, 1.00, 1.00), hi * 0.80);",
      "  col = mix(col, vec3(0.00, 0.00, 0.00), lo * 0.70);",
      "  float h0 = texture2D(uHeight, uv).a;",
      "  col = mix(vec3(0.008, 0.012, 0.018), col, smoothstep(0.03, 0.16, h0));",
      "  float ring = texture2D(uRing, uv).a;",
      "  col = mix(col, vec3(0.006, 0.010, 0.016), clamp(ring, 0.0, 1.0) * 0.85);",
      "  float spec = pow(1.0 - clamp(n.z, 0.0, 1.0), 6.0);",
      "  col += spec * 0.20;",
      "  col = clamp(col, 0.0, 1.0);",
      "  gl_FragColor = vec4(col * cov, cov);",
      "}"
    ].join("\n");

    var arcShader = function (type, src) {
      var sh = arcGL.createShader(type);
      if (!sh) return null;
      arcGL.shaderSource(sh, src);
      arcGL.compileShader(sh);
      if (!arcGL.getShaderParameter(sh, arcGL.COMPILE_STATUS)) {
        arcGL.deleteShader(sh);
        return null;
      }
      return sh;
    };

    var arcGlStart = function () {
      if (arcProg) return true;
      if (!arcCanvas || !arcGL) return false;

      var vs = arcShader(arcGL.VERTEX_SHADER, ARC_VS);
      var fs = arcShader(arcGL.FRAGMENT_SHADER, ARC_FS);
      if (!vs || !fs) return false;

      var prog = arcGL.createProgram();
      arcGL.attachShader(prog, vs);
      arcGL.attachShader(prog, fs);
      arcGL.linkProgram(prog);

      if (!arcGL.getProgramParameter(prog, arcGL.LINK_STATUS)) return false;

      arcProg = prog;
      arcGL.useProgram(prog);

      arcLoc.mask = arcGL.getUniformLocation(prog, "uMask");
      arcLoc.height = arcGL.getUniformLocation(prog, "uHeight");
      arcLoc.step = arcGL.getUniformLocation(prog, "uStep");
      arcLoc.band = arcGL.getUniformLocation(prog, "uBand");
      arcLoc.chrome = arcGL.getUniformLocation(prog, "uChrome");
      arcLoc.detail = arcGL.getUniformLocation(prog, "uDetail");
      arcLoc.ring = arcGL.getUniformLocation(prog, "uRing");
      arcLoc.size = arcGL.getUniformLocation(prog, "uSize");
      arcLoc.slope = arcGL.getUniformLocation(prog, "uSlope");

      var quad = arcGL.createBuffer();
      arcGL.bindBuffer(arcGL.ARRAY_BUFFER, quad);
      arcGL.bufferData(arcGL.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), arcGL.STATIC_DRAW);

      var at = arcGL.getAttribLocation(prog, "aPos");
      arcGL.enableVertexAttribArray(at);
      arcGL.vertexAttribPointer(at, 2, arcGL.FLOAT, false, 0, 0);

      arcGL.disable(arcGL.DEPTH_TEST);
      arcGL.enable(arcGL.BLEND);
      arcGL.blendFunc(arcGL.ONE, arcGL.ONE_MINUS_SRC_ALPHA);
      arcGL.clearColor(0, 0, 0, 0);

      return true;
    };

    /* Draw every letter once, in the same place and shape the CSS puts it.
       The stroke is a little fat, which rounds the corners like poured metal. */
    var arcLetterPass = function (ctx, geom, colorOf, extra) {
      var fs = geom.fs;
      var k = geom.k;
      var base = (fs - (geom.fa + geom.fd) * k) / 2 + geom.fa * k;
      var weight = fs * 0.018 + (extra || 0);

      ctx.lineWidth = weight;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      for (var i = 0; i < geom.slots.length; i += 1) {
        var slot = geom.slots[i];
        if (!slot.el || slot.space) continue;

        ctx.save();
        ctx.translate(arcOffX + geom.shift + geom.lefts[i] * k + geom.widths[i] * k / 2, arcOffY + geom.dys[i] + fs / 2);
        ctx.rotate((geom.angs[i] * Math.PI) / 180);
        ctx.scale(geom.scales[i], geom.scales[i]);
        ctx.fillStyle = colorOf(slot);
        ctx.strokeStyle = colorOf(slot);
        ctx.strokeText(slot.ch, 0, base - fs / 2);
        ctx.fillText(slot.ch, 0, base - fs / 2);
        ctx.restore();
      }
    };

    var arcMaskPass = function (ctx, geom, colorOf) {
      arcLetterPass(ctx, geom, colorOf, 0);
    };

    /* Thin contour of every letter. The shader turns it into a dark seam, so
       two letters that touch still read as two pieces of metal. */
    var arcPaintRing = function (ctx, geom, dpr) {
      var fs = geom.fs;
      var k = geom.k;
      var base = (fs - (geom.fa + geom.fd) * k) / 2 + geom.fa * k;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = geom.style + " " + geom.weight + " " + fs + "px " + geom.family;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.filter = "none";
      ctx.lineWidth = fs * 0.035;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.strokeStyle = "#fff";

      for (var i = 0; i < geom.slots.length; i += 1) {
        var slot = geom.slots[i];
        if (!slot.el || slot.space) continue;

        ctx.save();
        ctx.translate(arcOffX + geom.shift + geom.lefts[i] * k + geom.widths[i] * k / 2, arcOffY + geom.dys[i] + fs / 2);
        ctx.rotate((geom.angs[i] * Math.PI) / 180);
        ctx.scale(geom.scales[i], geom.scales[i]);
        ctx.strokeText(slot.ch, 0, base - fs / 2);
        ctx.restore();
      }
    };

    var arcPaintMask = function (ctx, geom, dpr, isHeight) {
      var w = ctx.canvas.width;
      var h = ctx.canvas.height;
      var white = function () { return "#fff"; };
      var colors = function (slot) { return slot.last ? "#00ff00" : "#ff0000"; };

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = geom.style + " " + geom.weight + " " + geom.fs + "px " + geom.family;
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      ctx.filter = "none";

      if (!isHeight) {
        arcMaskPass(ctx, geom, colors);
        return;
      }

      /* One soft pass: the alpha becomes a dome, so the normals sweep
         across the whole stroke instead of only at the edge. */
      ctx.filter = "blur(" + (arcBlur * dpr).toFixed(1) + "px)";
      arcMaskPass(ctx, geom, white);
      ctx.filter = "none";
    };

    var arcUpload = function (tex, src, unit) {
      var gl = arcGL;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };

    var arcChrome = function (geom) {
      if (!arcCanvas || !arcGL || !arcProg || !arcTitle || !arcTexReady) return;

      var titleBox = arcTitle.getBoundingClientRect();
      var cvBox = arcCanvas.getBoundingClientRect();
      var cssW = cvBox.width;
      var cssH = cvBox.height;

      if (cssW < 60 || cssH < 12) return;

      var dpr = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
      var w = Math.max(2, Math.round(cssW * dpr));
      var h = Math.max(2, Math.round(cssH * dpr));
      var gl = arcGL;

      arcOffX = titleBox.left - cvBox.left;
      arcOffY = titleBox.top - cvBox.top;
      arcBlur = Math.max(2.5, geom.fs * 0.04);

      if (arcCanvas.width !== w || arcCanvas.height !== h) {
        arcCanvas.width = w;
        arcCanvas.height = h;
      }

      if (!arcMaskCv || arcMaskCv.width !== w || arcMaskCv.height !== h) {
        arcMaskCv = document.createElement("canvas");
        arcMaskCv.width = w;
        arcMaskCv.height = h;

        arcHCv = document.createElement("canvas");
        arcHCv.width = w;
        arcHCv.height = h;
      }

      if (!arcOutCv || arcOutCv.width !== w || arcOutCv.height !== h) {
        arcOutCv = document.createElement("canvas");
        arcOutCv.width = w;
        arcOutCv.height = h;
      }

      arcPaintRing(arcOutCv.getContext("2d"), geom, dpr);
      arcPaintMask(arcMaskCv.getContext("2d"), geom, dpr, false);
      arcPaintMask(arcHCv.getContext("2d"), geom, dpr, true);

      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(arcProg);

      arcUpload(arcTexMask, arcMaskCv, 0);
      arcUpload(arcTexH, arcHCv, 1);
      arcUpload(arcTexChrome, arcChromeTex, 2);
      arcUpload(arcTexRing, arcOutCv, 3);

      gl.uniform1i(arcLoc.mask, 0);
      gl.uniform1i(arcLoc.height, 1);
      gl.uniform1i(arcLoc.chrome, 2);
      gl.uniform1i(arcLoc.ring, 3);
      var stepPx = Math.max(2, arcBlur * dpr * 0.5);
      gl.uniform2f(arcLoc.step, stepPx / w, stepPx / h);
      gl.uniform2f(arcLoc.size, w, h);

      var bandTop = 1e9;
      var bandBot = -1e9;
      var sine;
      var cosine;
      var halfH;
      var halfW;
      var cy;

      for (var i = 0; i < geom.slots.length; i += 1) {
        if (!geom.slots[i].el || geom.slots[i].space) continue;
        cy = (arcOffY + geom.dys[i] + geom.fs / 2) * dpr;
        halfH = (geom.fs * geom.cap * geom.scales[i]) / 2 * dpr;
        halfW = (geom.widths[i] * geom.k * geom.scales[i]) / 2 * dpr;
        sine = Math.abs(Math.sin((geom.angs[i] * Math.PI) / 180));
        cosine = Math.cos((geom.angs[i] * Math.PI) / 180);
        bandTop = Math.min(bandTop, cy - halfH * cosine - halfW * sine);
        bandBot = Math.max(bandBot, cy + halfH * cosine + halfW * sine);
      }

      gl.uniform2f(arcLoc.band, bandTop / h, bandBot / h);
      gl.uniform1f(arcLoc.detail, Math.min(0.85, Math.max(0.5, (geom.fs - 50) / 130)));
      gl.uniform1f(arcLoc.slope, 2.0);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (!document.documentElement.classList.contains("chrome")) {
        document.documentElement.classList.add("chrome");
      }
    };

    var arcChromeStart = function () {
      if (arcPaint) return;
      if (!window.WebGLRenderingContext) return;
      if (window.matchMedia && window.matchMedia("(forced-colors: active)").matches) return;

      var cv = document.createElement("canvas");
      cv.className = "hero__chrome";
      cv.setAttribute("aria-hidden", "true");
      cv.style.cssText =
        "position:absolute;left:0;top:-0.12em;width:100%;height:calc(100% + 0.24em);pointer-events:none;z-index:2";

      var gl = null;

      try {
        gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, depth: false }) ||
          cv.getContext("experimental-webgl", { alpha: true, premultipliedAlpha: true });
      } catch (error) {
        gl = null;
      }

      if (!gl) return;

      arcCanvas = cv;
      arcGL = gl;

      if (!arcGlStart()) {
        arcCanvas = null;
        arcGL = null;
        return;
      }

      arcTexMask = arcGL.createTexture();
      arcTexH = arcGL.createTexture();
      arcTexChrome = arcGL.createTexture();
      arcTexRing = arcGL.createTexture();

      var art = new Image();
      art.decoding = "async";
      art.onload = function () {
        arcChromeTex = art;
        arcTexReady = true;
        if (arcPaint === arcChrome) arcLayout();
      };
      art.src = "./assets/img/chrome.jpg";

      cv.addEventListener("webglcontextlost", function (event) {
        event.preventDefault();
        arcPaint = null;
        arcProg = null;
        arcGL = null;
        arcCanvas = null;
        document.documentElement.classList.remove("chrome");
        if (cv.parentNode) cv.parentNode.removeChild(cv);
      }, false);

      arcTitle.appendChild(cv);
      arcPaint = arcChrome;
    };

    arcChromeStart();
    arcBuild();
    arcLayout();

    if (document.fonts && document.fonts.load) {
      document.fonts.load(arcFont).then(arcLayout, function () {});
      if (document.fonts.ready) document.fonts.ready.then(arcLayout);
    }

    var arcFrame = 0;

    window.addEventListener("resize", function () {
      if (arcFrame) return;
      arcFrame = requestAnimationFrame(function () {
        arcFrame = 0;
        arcLayout();
      });
    });
  }
})();
