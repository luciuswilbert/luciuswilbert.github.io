(function () {
  var root = document.documentElement;

  // ---------------------------------------------------------------
  // 1. Subtle fade/slide-in as sections scroll into view.
  //    CSS only hides .reveal elements when <html> has the "js" class,
  //    so the page is fully visible if this script never runs.
  // ---------------------------------------------------------------
  var items = document.querySelectorAll(".reveal");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduce || !("IntersectionObserver" in window)) {
    items.forEach(function (el) { el.classList.add("is-visible"); });
  } else {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target); // animate once, then stop watching
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { observer.observe(el); });
  }

  // ---------------------------------------------------------------
  // 1b. Smooth scrolling for in-page links, done in JS. Chrome on
  //     Windows switches CSS smooth scrolling off entirely when the
  //     system "Animation effects" setting is off, so CSS alone is
  //     not reliable.
  // ---------------------------------------------------------------
  function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function smoothScrollTo(targetY) {
    var startY = window.scrollY;
    var distance = targetY - startY;
    var duration = Math.min(1000, Math.max(450, Math.abs(distance) * 0.35));
    var start = null;
    root.style.scrollBehavior = "auto"; // avoid CSS and JS both animating
    function step(now) {
      if (start === null) start = now;
      var t = Math.min(1, (now - start) / duration);
      window.scrollTo(0, startY + distance * easeInOutCubic(t));
      if (t < 1) requestAnimationFrame(step);
      else root.style.scrollBehavior = "";
    }
    requestAnimationFrame(step);
  }

  document.addEventListener("click", function (e) {
    var link = e.target.closest('a[href^="#"]');
    if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    var id = link.getAttribute("href").slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    var y = id === "top" ? 0 : target.getBoundingClientRect().top + window.scrollY;
    smoothScrollTo(Math.max(0, y));
    if (history.pushState) history.pushState(null, "", "#" + id);
    // Move keyboard focus to the section without a second jump
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
  });

  // ---------------------------------------------------------------
  // 2. Phone menu: open/close, close on link tap, Escape or outside tap.
  // ---------------------------------------------------------------
  var nav = document.querySelector(".nav");
  var toggle = document.querySelector(".nav__toggle");

  function setMenu(open) {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  if (nav && toggle) {
    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.querySelectorAll(".nav__links a").forEach(function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (nav.classList.contains("is-open") && !nav.contains(e.target)) setMenu(false);
    });
  }

  // ---------------------------------------------------------------
  // 3. Layout preview: Centered vs Wide. Only appears when the URL
  //    contains ?preview, so normal visitors always get the default.
  // ---------------------------------------------------------------
  if (new URLSearchParams(location.search).has("preview")) {
    var KEY = "layout-preview";
    var bar = document.createElement("div");
    bar.className = "layout-toggle";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Layout preview");
    bar.innerHTML =
      '<span>Layout</span>' +
      '<button type="button" data-layout="centered">Centered</button>' +
      '<button type="button" data-layout="wide">Wide</button>';
    document.body.appendChild(bar);

    function apply(mode) {
      root.classList.toggle("layout-wide", mode === "wide");
      bar.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.dataset.layout === mode));
      });
      try { localStorage.setItem(KEY, mode); } catch (e) {}
    }

    var saved = "centered";
    try { saved = localStorage.getItem(KEY) || "centered"; } catch (e) {}
    apply(saved);
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) apply(b.dataset.layout);
    });
  }
})();
