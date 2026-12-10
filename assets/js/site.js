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

  /* ---------------- intro / envelope ---------------- */
  var intro = $("[data-intro]");
  var introDone = false;
  var introOpening = false;
  var pageParts = $$(".skip, .hud, main, .foot");

  function setPageInert(state) {
    pageParts.forEach(function (el) { el.inert = state; });
  }

  function revealPage() {
    if (introDone) return;
    introDone = true;
    setPageInert(false);
    document.documentElement.classList.add("is-ready");
    document.body.classList.remove("is-intro");

    if (intro) {
      intro.classList.add("is-gone");
      setTimeout(function () {
        if (intro.parentNode) intro.remove();
      }, 700);
    }
  }

  function openIntro() {
    if (!intro || introDone || introOpening) return;
    introOpening = true;
    intro.classList.add("is-open");
    setTimeout(function () {
      intro.classList.add("is-zoom");
      document.documentElement.classList.add("is-ready");
    }, 1750);
    setTimeout(revealPage, 2600);
  }

  if (intro) {
    if (reduced) {
      revealPage();
    } else {
      document.body.classList.add("is-intro");
      setPageInert(true);

      var openBtn = $("[data-intro-open]", intro);
      var skipBtn = $("[data-intro-skip]", intro);

      if (openBtn) openBtn.addEventListener("click", openIntro);

      if (skipBtn) {
        skipBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          revealPage();
        });
      }

      intro.addEventListener("click", function (e) {
        if (e.target.closest && e.target.closest("[data-intro-skip]")) return;
        openIntro();
      });

      window.addEventListener("keydown", function (e) {
        if (introDone) return;
        if (e.key === "Escape") {
          revealPage();
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openIntro();
        }
      });
    }
  }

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

        if (pointer.on) {
          var pdx = x - px;
          var pdy = y - py;
          var pd = Math.sqrt(pdx * pdx + pdy * pdy);
          if (pd < 8) val += (1 - pd / 8) * 0.7;
        }

        var bayer = BAYER[(y & 3) * 4 + (x & 3)];

        if (val > 0.42 && val > bayer * 0.94) {
          var a = Math.min(1, (val - bayer) * 1.7);
          fdata[i] = cr;
          fdata[i + 1] = cg;
          fdata[i + 2] = cb;
          fdata[i + 3] = 20 + a * 92;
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

      octx.fillStyle = "rgba(216, 20, 43, 0.4)";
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
      }, "#5e0a14");

      plot(function (u) {
        return Math.sin(u * Math.PI * 4 - t * 1.1) * OH * 0.26 * amp;
      }, "#a3121f");

      if (wave) {
        var peak = 0.14;
        for (var p = 0; p < wave.length; p += 4) {
          var dev = Math.abs(wave[p] - 128) / 128;
          if (dev > peak) peak = dev;
        }
      }

      octx.fillStyle = "#ff5566";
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
      var blood = "#d8142b";
      var shell = "#1e1013";

      g.fillStyle = "#080405";
      g.fillRect(22, 61, 84, 2);

      g.fillStyle = shell;
      g.fillRect(18, 12, 92, 48);
      g.fillStyle = "#4a2a32";
      g.fillRect(18, 12, 92, 1);
      g.fillRect(18, 12, 1, 48);
      g.fillRect(109, 12, 1, 48);
      g.fillStyle = "#120a0c";
      g.fillRect(18, 59, 92, 1);

      g.fillStyle = cream;
      g.fillRect(24, 17, 80, 19);
      g.fillStyle = blood;
      g.fillRect(24, 36, 80, 4);
      g.fillStyle = "#6e0b16";
      g.fillRect(24, 40, 80, 1);

      g.fillStyle = "#8d1a24";
      g.fillRect(28, 21, 34, 1);
      g.fillStyle = "#b7a08f";
      g.fillRect(28, 25, 22, 1);
      g.fillRect(28, 29, 46, 1);

      g.fillStyle = "#070405";
      g.fillRect(38, 42, 52, 16);
      g.fillStyle = "#3a1a20";
      g.fillRect(38, 42, 52, 1);

      var reel = function (cx, cy) {
        g.fillStyle = "#0b0708";
        for (var y = -6; y <= 6; y++) {
          var w = Math.floor(Math.sqrt(36 - y * y));
          g.fillRect(cx - w, cy + y, w * 2 + 1, 1);
        }
        g.fillStyle = "#5a2a32";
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

      g.fillStyle = "#2a0d12";
      g.fillRect(60, 49, 10, 2);

      g.fillStyle = "#4a2a32";
      g.fillRect(21, 15, 2, 2);
      g.fillRect(105, 15, 2, 2);
      g.fillRect(21, 55, 2, 2);
      g.fillRect(105, 55, 2, 2);

      g.fillStyle = "#140b0e";
      g.fillRect(52, 54, 24, 3);
      g.fillStyle = "#2a1418";
      g.fillRect(56, 55, 16, 1);
    },

    floppy: function (g) {
      g.fillStyle = "#080405";
      g.fillRect(46, 64, 36, 2);

      g.fillStyle = "#1c1114";
      g.fillRect(42, 8, 44, 56);
      g.fillStyle = "#4a2a32";
      g.fillRect(42, 8, 44, 1);
      g.fillRect(42, 8, 1, 56);
      g.fillRect(85, 8, 1, 56);
      g.fillStyle = "#120a0c";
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

      g.fillStyle = "#8d1a24";
      g.fillRect(52, 32, 18, 2);
      g.fillStyle = "#b7a08f";
      g.fillRect(52, 37, 24, 1);
      g.fillRect(52, 40, 24, 1);
      g.fillRect(52, 43, 14, 1);

      g.fillStyle = "#d8142b";
      g.fillRect(68, 48, 8, 4);

      g.fillStyle = "#0b0708";
      g.fillRect(42, 52, 4, 8);

      g.fillStyle = "#3a2028";
      g.fillRect(45, 60, 1, 1);
    },

    crt: function (g) {
      g.fillStyle = "#080405";
      g.fillRect(30, 64, 68, 2);

      g.fillStyle = "#1d1114";
      g.fillRect(20, 10, 88, 44);
      g.fillStyle = "#4a2a32";
      g.fillRect(20, 10, 88, 1);
      g.fillStyle = "#150c0f";
      g.fillRect(16, 52, 96, 4);

      g.fillStyle = "#070405";
      g.fillRect(26, 16, 76, 32);
      g.fillStyle = "#3a2028";
      g.fillRect(26, 16, 76, 1);
      g.fillRect(26, 16, 1, 32);
      g.fillRect(101, 16, 1, 32);

      for (var y = 0; y < 32; y += 2) {
        for (var x = 0; x < 76; x += 2) {
          var dx = (x - 38) / 40;
          var dy = (y - 16) / 20;
          var v = 1 - Math.sqrt(dx * dx + dy * dy);
          if (v > 0.05 && (v > 0.55 || (x + y) % 4 === 0)) {
            g.fillStyle = v > 0.6 ? "#430810" : "#1f0509";
            g.fillRect(26 + x, 16 + y, 2, 2);
          }
        }
      }

      for (var i = 0; i < 76; i++) {
        var wave = Math.sin(i * 0.24) * 5 + Math.sin(i * 0.07) * 3;
        g.fillStyle = "#ff5566";
        g.fillRect(26 + i, 32 + Math.round(wave), 1, 1);
      }

      for (var s = 17; s < 48; s += 3) {
        g.fillStyle = "rgba(0,0,0,0.3)";
        g.fillRect(26, s, 76, 1);
      }

      g.fillStyle = "#6e0b16";
      g.fillRect(30, 20, 10, 1);

      g.fillStyle = "#d8142b";
      g.fillRect(96, 53, 2, 2);

      g.fillStyle = "#1d1114";
      g.fillRect(56, 56, 16, 5);
      g.fillStyle = "#150c0f";
      g.fillRect(44, 61, 40, 3);
    },

    wave: function (g) {
      g.fillStyle = "#080405";
      g.fillRect(16, 64, 96, 2);

      g.fillStyle = "#120a0c";
      g.fillRect(10, 8, 108, 56);
      g.fillStyle = "#43262e";
      g.fillRect(10, 8, 108, 1);
      g.fillRect(10, 8, 1, 56);
      g.fillRect(117, 8, 1, 56);
      g.fillStyle = "#0b0708";
      g.fillRect(10, 63, 108, 1);

      g.fillStyle = "rgba(216,20,43,0.14)";
      for (var gy = 16; gy < 62; gy += 8) g.fillRect(12, gy, 104, 1);

      for (var i = 0; i < 26; i++) {
        var hgt = Math.round(6 + Math.abs(Math.sin(i * 0.8) * 18 + Math.sin(i * 0.31) * 9));
        g.fillStyle = i % 7 === 0 ? "#f2e9e4" : (i % 5 === 0 ? "#ff5566" : "#c8162a");
        g.fillRect(16 + i * 4, 54 - hgt, 2, hgt);
      }

      g.fillStyle = "#f2e9e4";
      g.fillRect(74, 13, 1, 45);
      g.fillRect(73, 13, 3, 1);

      g.fillStyle = "#6e0b16";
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

  /* ---------------- toolkit badge ---------------- */
  var orbit = $("[data-orbit]");

  if (orbit) {
    var TILE = '<svg viewBox="0 0 100 100" focusable="false">';
    var HAIR = '<rect x="1" y="1" width="98" height="98" rx="22" fill="none" stroke="#ffffff" stroke-opacity=".14"/>';
    var FONT = 'font-family="Space Grotesk, sans-serif" font-weight="700"';

    var TOOLS = [
      {
        name: "C",
        meta: "language · 1972",
        glow: "#3b4fc4",
        svg: TILE + '<rect width="100" height="100" rx="23" fill="#3b4fc4"/>' + HAIR +
          '<text x="50" y="71" text-anchor="middle" ' + FONT + ' font-size="64" fill="#eef1ff">C</text></svg>'
      },
      {
        name: "Java",
        meta: "language · 1995",
        glow: "#f89820",
        svg: TILE + '<rect width="100" height="100" rx="23" fill="#1d3d52"/>' + HAIR +
          '<path d="M28 42h38v12a19 19 0 0 1-38 0z" fill="#f6e3c8"/>' +
          '<path d="M66 46h4a9 9 0 0 1 0 18h-5" fill="none" stroke="#f6e3c8" stroke-width="4"/>' +
          '<path d="M37 33c0-4 4-6 4-10M47 31c0-5 4-6 4-11M57 33c0-4 4-6 4-10" fill="none" stroke="#f89820" stroke-width="3.4" stroke-linecap="round"/>' +
          '<path d="M24 80h46" stroke="#f89820" stroke-width="4" stroke-linecap="round"/></svg>'
      },
      {
        name: "REAPER",
        meta: "daw · cockos",
        glow: "#ff6a2a",
        svg: TILE + '<rect width="100" height="100" rx="23" fill="#160d10"/>' + HAIR +
          '<text x="50" y="66" text-anchor="middle" ' + FONT + ' font-size="52" fill="#ff6a2a">R</text>' +
          '<path d="M22 81h9l5-9 6 14 6-11 5 6h25" fill="none" stroke="#d8142b" stroke-width="3.2" stroke-linejoin="round"/></svg>'
      },
      {
        name: "VS Code",
        meta: "editor · 2015",
        glow: "#1e8fe0",
        svg: TILE + '<rect width="100" height="100" rx="23" fill="#0d6bb8"/>' + HAIR +
          '<path d="M25 28l25 26 25-26v16L50 72 25 44z" fill="#e8f4ff"/>' +
          '<path d="M50 54l25-26v16L50 72z" fill="#bfe4ff" opacity=".55"/></svg>'
      },
      {
        name: "IntelliJ IDEA",
        meta: "ide · jetbrains",
        glow: "#ff5b36",
        svg: TILE + '<rect width="100" height="100" rx="23" fill="#171216"/>' + HAIR +
          '<text x="37" y="68" text-anchor="middle" ' + FONT + ' font-size="50" fill="#f4eeec">I</text>' +
          '<text x="62" y="68" text-anchor="middle" ' + FONT + ' font-size="50" fill="#ff5b36">J</text></svg>'
      },
      {
        name: "CLion",
        meta: "ide · c / c++",
        glow: "#3ddc97",
        svg: TILE + '<rect width="100" height="100" rx="23" fill="#14181a"/>' + HAIR +
          '<text x="50" y="67" text-anchor="middle" ' + FONT + ' font-size="42" letter-spacing="1" fill="#3ddc97">CL</text></svg>'
      }
    ];

    var obFront = $("[data-orbit-front]", orbit);
    var obBack = $("[data-orbit-back]", orbit);
    var obName = $("[data-orbit-name]", orbit);
    var obMeta = $("[data-orbit-meta]", orbit);
    var obDots = $$("[data-orbit-dot]", orbit);
    var obIndex = 0;
    var obTimer = null;
    var obInView = true;
    var obSwap = null;

    var paintBadge = function (i) {
      var item = TOOLS[i];
      if (obFront) obFront.innerHTML = item.svg;
      if (obBack) obBack.innerHTML = item.svg;
      if (obName) obName.textContent = item.name;
      if (obMeta) obMeta.textContent = item.meta;
      orbit.style.setProperty("--glow", item.glow);
      obDots.forEach(function (dot, k) {
        var on = k === i;
        dot.classList.toggle("is-on", on);
        dot.setAttribute("aria-pressed", on ? "true" : "false");
      });
    };

    var swapBadge = function (i) {
      if (!TOOLS[i]) return;
      obIndex = i;
      if (obSwap) clearTimeout(obSwap);
      orbit.classList.add("is-swap");
      obSwap = setTimeout(function () {
        paintBadge(obIndex);
        orbit.classList.remove("is-swap");
      }, 180);
    };

    var slab = $("[data-orbit-slab]", orbit);

    var startBadge = function () {
      if (obTimer) clearInterval(obTimer);

      if (slab && !reduced) {
        slab.style.animation = "none";
        void slab.offsetWidth;
        slab.style.animation = "";
      }

      obTimer = setInterval(function () {
        if (document.hidden || !obInView) return;
        swapBadge((obIndex + 1) % TOOLS.length);
      }, 5000);
    };

    paintBadge(0);
    startBadge();

    obDots.forEach(function (dot, k) {
      dot.addEventListener("click", function () {
        swapBadge(k);
        startBadge();
      });
    });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        obInView = entries[0].isIntersecting;
        orbit.classList.toggle("is-paused", !obInView || document.hidden);
      }, { threshold: 0.05 }).observe(orbit);
    }

    document.addEventListener("visibilitychange", function () {
      orbit.classList.toggle("is-paused", document.hidden || !obInView);
    });
  }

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
})();
