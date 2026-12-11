/* ============================================================
   Kyrylo Kuzmenko — professional portfolio
   Menu, scroll spy, progress, reveals, testimonials.
   ============================================================ */
(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- progress ---------------- */
  var bar = $("[data-progress]");

  var progress = function () {
    if (!bar) return;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var done = max > 0 ? Math.min(1, Math.max(0, window.pageYOffset / max)) : 0;
    bar.style.width = (done * 100).toFixed(2) + "%";
  };

  window.addEventListener("scroll", progress, { passive: true });
  window.addEventListener("resize", progress);
  progress();

  /* ---------------- menu ---------------- */
  var rail = $("#rail");
  var menuBtn = $("[data-menu]");
  var closeBtn = $("[data-close]");
  var scrim = $("[data-scrim]");
  var main = $("main");
  var lastFocus = null;

  var isMobile = function () {
    return window.matchMedia("(max-width: 1023px)").matches;
  };

  var setMenu = function (open) {
    if (!rail || !menuBtn) return;
    rail.classList.toggle("is-open", open);
    menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    document.body.classList.toggle("menu-open", open);
    if (scrim) scrim.hidden = !open;

    if (isMobile()) {
      rail.inert = !open;
      if (open) rail.removeAttribute("aria-hidden");
      else rail.setAttribute("aria-hidden", "true");
      if (main) main.inert = open;
    } else {
      rail.inert = false;
      rail.removeAttribute("aria-hidden");
      if (main) main.inert = false;
    }

    if (open) {
      lastFocus = document.activeElement;
      var first = $(".rail__close", rail) || $(".rail__nav a", rail);
      if (first) first.focus();
    } else if (lastFocus && lastFocus.focus) {
      lastFocus.focus();
    }
  };

  if (menuBtn) {
    menuBtn.addEventListener("click", function () {
      setMenu(menuBtn.getAttribute("aria-expanded") !== "true");
    });
  }
  if (closeBtn) closeBtn.addEventListener("click", function () { setMenu(false); });
  if (scrim) scrim.addEventListener("click", function () { setMenu(false); });
  if (rail) {
    rail.addEventListener("click", function (event) {
      if (isMobile() && event.target.closest("a")) setMenu(false);
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && rail && rail.classList.contains("is-open")) {
      setMenu(false);
    }
  });

  /* keep keyboard focus inside the open menu */
  if (rail) {
    rail.addEventListener("keydown", function (event) {
      if (event.key !== "Tab" || !rail.classList.contains("is-open")) return;
      var focusable = $$("a[href], button:not([disabled])", rail).filter(function (el) {
        return el.offsetParent !== null;
      });
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
  }

  if (rail && isMobile()) {
    rail.inert = true;
    rail.setAttribute("aria-hidden", "true");
  }

  window.addEventListener("resize", function () {
    if (!isMobile()) {
      if (rail && rail.classList.contains("is-open")) setMenu(false);
      if (rail) {
        rail.inert = false;
        rail.removeAttribute("aria-hidden");
      }
      if (main) main.inert = false;
    } else if (rail && !rail.classList.contains("is-open")) {
      rail.inert = true;
      rail.setAttribute("aria-hidden", "true");
    }
  });

  /* ---------------- scroll spy ---------------- */
  var navLinks = $$("[data-nav]");
  var sections = $$("[data-section]");

  if (navLinks.length && sections.length && "IntersectionObserver" in window) {
    var setActive = function (id) {
      navLinks.forEach(function (link) {
        var on = link.getAttribute("href") === "#" + id;
        link.classList.toggle("is-active", on);
        if (on) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    };

    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    }, { rootMargin: "-30% 0px -60% 0px", threshold: 0 });

    sections.forEach(function (section) { spy.observe(section); });
  }

  /* ---------------- reveal on scroll ---------------- */
  var reveals = $$("[data-reveal]");

  if (reduced || !("IntersectionObserver" in window)) {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var reveal = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        reveal.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    reveals.forEach(function (el) { reveal.observe(el); });
  }

  /* ---------------- testimonials ---------------- */
  var box = $("[data-quotes]");

  if (box) {
    var slides = $$(".quote", box);
    var count = $("[data-count]", box);
    var prev = $("[data-prev]", box);
    var next = $("[data-next]", box);
    var index = 0;

    var pad = function (n) { return (n < 10 ? "0" : "") + n; };

    var show = function (n) {
      if (!slides.length) return;
      index = (n + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        slide.classList.toggle("is-active", i === index);
      });
      if (count) count.textContent = pad(index + 1) + " / " + pad(slides.length);
    };

    if (prev) prev.addEventListener("click", function () { show(index - 1); });
    if (next) next.addEventListener("click", function () { show(index + 1); });

    show(0);
  }

  /* ---------------- print: open every reflection ---------------- */
  var allDetails = $$("details");
  var printOpened = [];

  window.addEventListener("beforeprint", function () {
    printOpened = allDetails.filter(function (item) { return !item.open; });
    printOpened.forEach(function (item) { item.open = true; });
  });

  window.addEventListener("afterprint", function () {
    printOpened.forEach(function (item) { item.open = false; });
    printOpened = [];
  });
})();
