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
  // 3. Lightbox for project and award images.
  //    Any <a class="zoom" href="..." data-gallery="g1"> opens here;
  //    links in the same data-gallery become one swipeable set.
  //    Images by default; a link to .mp4/.webm plays as video, and
  //    data-type="youtube" with an embed URL plays as a YouTube video.
  // ---------------------------------------------------------------
  var ICON_CLOSE = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M2.146 2.854a.5.5 0 1 1 .708-.708L8 7.293l5.146-5.147a.5.5 0 0 1 .708.708L8.707 8l5.147 5.146a.5.5 0 0 1-.708.708L8 8.707l-5.146 5.147a.5.5 0 0 1-.708-.708L7.293 8z"/></svg>', ICON_PREV = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M11.354 1.646a.5.5 0 0 1 0 .708L5.707 8l5.647 5.646a.5.5 0 0 1-.708.708l-6-6a.5.5 0 0 1 0-.708l6-6a.5.5 0 0 1 .708 0"/></svg>', ICON_NEXT = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M4.646 1.646a.5.5 0 0 1 .708 0l6 6a.5.5 0 0 1 0 .708l-6 6a.5.5 0 0 1-.708-.708L10.293 8 4.646 2.354a.5.5 0 0 1 0-.708"/></svg>';
  var box = document.createElement("div");
  box.className = "lightbox";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-modal", "true");
  box.setAttribute("aria-label", "Image viewer");
  box.innerHTML =
    '<div class="lightbox__stage"></div>' +
    '<div class="lightbox__bar"><span class="lightbox__count"></span><span class="lightbox__caption"></span></div>' +
    '<button type="button" class="lightbox__btn lightbox__close" aria-label="Close">' + ICON_CLOSE + '</button>' +
    '<button type="button" class="lightbox__btn lightbox__prev" aria-label="Previous">' + ICON_PREV + '</button>' +
    '<button type="button" class="lightbox__btn lightbox__next" aria-label="Next">' + ICON_NEXT + '</button>';
  document.body.appendChild(box);

  var stage = box.querySelector(".lightbox__stage");
  var caption = box.querySelector(".lightbox__caption");
  var count = box.querySelector(".lightbox__count");
  var prevBtn = box.querySelector(".lightbox__prev");
  var nextBtn = box.querySelector(".lightbox__next");
  var set = [], index = 0, opener = null;

  function captionFor(link) {
    if (link.dataset.caption) return link.dataset.caption;
    var img = link.querySelector("img");
    var alt = img ? img.alt : "";
    // Generic thumbnail alts ("More photos from this event") read better
    // in the viewer as the event's name.
    var title = link.closest("article") && link.closest("article").querySelector("h3, h4");
    if (/^More photos/i.test(alt) && title) return title.textContent;
    return alt;
  }

  function show(i) {
    index = (i + set.length) % set.length;
    var link = set[index];
    var href = link.getAttribute("href");
    var type = link.dataset.type || (/\.(mp4|webm)$/i.test(href) ? "video" : "image");
    var el;
    if (type === "video") {
      el = document.createElement("video");
      el.controls = true; el.autoplay = true; el.playsInline = true;
      el.src = href;
      el.addEventListener("loadeddata", function () { el.classList.add("is-ready"); });
    } else if (type === "youtube") {
      el = document.createElement("iframe");
      el.src = href; el.title = captionFor(link);
      el.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      el.allowFullscreen = true;
      requestAnimationFrame(function () { el.classList.add("is-ready"); });
    } else {
      el = document.createElement("img");
      el.alt = captionFor(link);
      el.decoding = "async";
      el.onload = function () { el.classList.add("is-ready"); };
      el.src = href;
    }
    el.className = "lightbox__media" + (el.className ? " " + el.className : "");
    stage.replaceChildren(el);
    caption.textContent = captionFor(link);
    count.textContent = set.length > 1 ? (index + 1) + " / " + set.length : "";
    prevBtn.hidden = nextBtn.hidden = set.length < 2;
  }

  function open(link) {
    var group = link.dataset.gallery;
    set = group ? Array.prototype.slice.call(document.querySelectorAll('.zoom[data-gallery="' + group + '"]')) : [link];
    opener = link;
    show(set.indexOf(link));
    box.classList.add("is-open");
    root.style.overflow = "hidden";
    box.querySelector(".lightbox__close").focus();
  }

  function close() {
    box.classList.remove("is-open");
    root.style.overflow = "";
    setTimeout(function () { stage.replaceChildren(); }, 350); // also stops video
    if (opener) opener.focus({ preventScroll: true });
  }

  document.addEventListener("click", function (e) {
    var link = e.target.closest("a.zoom");
    if (!link || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    open(link);
  });
  box.querySelector(".lightbox__close").addEventListener("click", close);
  prevBtn.addEventListener("click", function () { show(index - 1); });
  nextBtn.addEventListener("click", function () { show(index + 1); });
  box.addEventListener("click", function (e) {
    if (e.target === box || e.target === stage) close(); // click the dark backdrop
  });
  document.addEventListener("keydown", function (e) {
    if (!box.classList.contains("is-open")) return;
    if (e.key === "Escape") close();
    else if (e.key === "ArrowLeft" && set.length > 1) show(index - 1);
    else if (e.key === "ArrowRight" && set.length > 1) show(index + 1);
    else if (e.key === "Tab") { // keep focus inside the viewer
      var f = Array.prototype.filter.call(box.querySelectorAll("button"), function (b) { return !b.hidden; });
      var i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });
  var touchX = null;
  box.addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (touchX === null || set.length < 2) return;
    var dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  // ---------------------------------------------------------------
  // 4. Badge style preview. Only appears when the URL contains
  //    ?preview; normal visitors always get the default ("mono").
  // ---------------------------------------------------------------
  if (new URLSearchParams(location.search).has("preview")) {
    var KEY = "badge-preview";
    var styles = [["mono", "Mono"], ["metal", "Metallic"], ["classic", "Previous"]];
    var bar = document.createElement("div");
    bar.className = "preview-toggle";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Badge style preview");
    bar.innerHTML = "<span>Badges</span>" + styles.map(function (st) {
      return '<button type="button" data-style="' + st[0] + '">' + st[1] + "</button>";
    }).join("");
    document.body.appendChild(bar);

    function apply(style) {
      if (style === "mono") delete root.dataset.badges; else root.dataset.badges = style;
      bar.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.dataset.style === style));
      });
      try { localStorage.setItem(KEY, style); } catch (e) {}
    }
    var saved = "mono";
    try { saved = localStorage.getItem(KEY) || "mono"; } catch (e) {}
    apply(saved);
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (b) apply(b.dataset.style);
    });
  }
})();
