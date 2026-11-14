/* ============================================================
   Osonflow — Cine Layer v4 (vanilla, zero dependencies)
   Publishes one smoothed scroll position as CSS custom properties;
   cine.css turns them into the hero film, scrub-read lines, ink-band
   openings, the pinned how-it-works steps, the canvas tilt, the
   travelling channel line and the photograph drift.

   Scroll is never hijacked. The page scrolls natively and only the
   *values* are eased toward it, so the choreography glides without
   the wheel feeling heavy.

   Loads after motion.js (it reuses that layer's word-split spans).

   With the WebGL scene on (`gl-on` on <html>, set by home-landing.tsx)
   the hero is a pinned film: this file scrubs its DOM half and shares
   the film's progress with the canvas through `window.__osonflowCine`.
   Without the scene, the showcase band falls back to the CSS widget
   stage (`ci-hero`).
   ============================================================ */
(function () {
  "use strict";

  if (typeof window.__destroyOsonflowCine === "function") {
    window.__destroyOsonflowCine();
  }

  var root = document.querySelector(".japandi-landing");
  var html = document.documentElement;
  if (!root) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  /* linear 0–1 across [a, b] */
  var lin = function (v, a, b) { return clamp((v - a) / (b - a), 0, 1); };
  /* the same, eased at both ends */
  var ease = function (v, a, b) { var t = lin(v, a, b); return t * t * (3 - 2 * t); };

  /* The widget stage needs a pointer-sized viewport: wide enough for copy on
     both sides of the widget, tall enough to hold it at centre. */
  var stageQuery = window.matchMedia("(min-width: 981px) and (min-height: 600px)");
  /* The pinned steps need room for the whole panel under the nav. */
  var pinQuery = window.matchMedia("(min-width: 981px) and (min-height: 760px)");
  /* Sticking needs `overflow: clip` on the landing root (see cine.css §0). */
  var canClip = !!(window.CSS && CSS.supports && CSS.supports("overflow", "clip"));
  var coarse = window.matchMedia("(pointer: coarse)").matches;
  /* fraction of the remaining distance covered per frame */
  var LERP = coarse ? 0.34 : 0.15;

  var disposers = [];
  var touched = [];
  function on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    disposers.push(function () { target.removeEventListener(type, fn, opts); });
  }
  /* write a custom property only when it actually changed */
  function put(el, name, value) {
    if (!el) return;
    var cache = el.__ci || (el.__ci = {});
    if (cache[name] === value) return;
    if (!el.__ciTracked) { el.__ciTracked = true; touched.push(el); }
    cache[name] = value;
    el.style.setProperty(name, value);
  }

  /* ---------- parts ---------- */
  var hero = $(".hero", root);

  /* the film (WebGL hero) */
  var film = $(".gl-film", root);
  var filmStage = $(".gl-stage", root);
  var filmLead = $(".gl-say--lead .ci-line", root);
  var filmBody = $(".gl-say--body .ci-line", root);
  var siteEnd = $(".site-end", root);
  var ground = $(".gl-ground", root);
  /* what the canvas reads every frame (landing-scene-engine.ts) */
  var shared = { y: window.scrollY, f: 0, ink: 0 };
  window.__osonflowCine = shared;

  /* the widget stage (fallback hero); its parts are mounted by React */
  var showcase, stageParent, trust, widget, sayLead, sayBody;
  function findStage() {
    showcase = $(".hero__showcase", root);
    stageParent = showcase ? showcase.parentElement : null;
    trust = $(".trust", root);
    widget = $(".hero__video", root);
    sayLead = $(".ci-say--lead .ci-line", root);
    sayBody = $(".ci-say--body .ci-line", root);
    [sayLead, sayBody].forEach(function (el) { if (el) el.classList.add("ci-read"); });
    return !!(hero && showcase && stageParent && widget);
  }

  var proofTitle = $(".proof__title", root);
  var endTitle = $(".site-end__title", root);
  [filmLead, filmBody, proofTitle, endTitle].forEach(function (el) { if (el) el.classList.add("ci-read"); });

  var inkBands = $$(".section--ink", root);

  /* how it works: the steps advance as the pinned panel is scrolled through */
  var pipeline = $(".pipeline", root);
  var pipeBox = pipeline ? pipeline.parentElement : null;
  var psteps = $$(".pstep", root);

  /* product frames that tip up as they arrive */
  var tilts = [$(".wfb", root), $(".opsboard", root)].filter(Boolean);
  tilts.forEach(function (el) { el.classList.add("ci-tilt"); el.parentElement.classList.add("ci-tilt-box"); });

  var scene = $(".int-scene", root);
  var sceneImg = scene ? $("img", scene) : null;
  var integrations = $(".integrations", root);

  /* proof: the first stat drawn as a tally — one chip per hundred questions,
     indigo for answered, lilac for handed to a person. The split is read from
     the stat itself, so the picture can never disagree with the number. */
  var stats = $(".proof__stats", root);
  var units = null;
  if (stats) {
    var firstCount = $("[data-count]", stats);
    var answered = firstCount ? parseInt(firstCount.getAttribute("data-count"), 10) : NaN;
    if (answered > 0 && answered <= 100) {
      units = document.createElement("div");
      units.className = "ci-units";
      units.setAttribute("aria-hidden", "true");
      for (var u = 0; u < 100; u += 1) {
        var chip = document.createElement("i");
        chip.style.setProperty("--i", u);
        if (u >= answered) chip.className = "is-person";
        units.appendChild(chip);
      }
      stats.insertBefore(units, stats.firstChild);
    }
  }

  /* platform tiles: assemble in depth, each from a different distance */
  var bento = $(".bento", root);
  var bentoTiles = bento ? $$(".bento > *", root) : [];

  /* pricing: the outer plans swing in toward the featured one */
  var plans = $(".plans", root);

  /* live demo: the questions customers ask, adrift above the place to ask
     them. The same sample questions the demo offers (main.js), as English
     source text so the page translator localises them. */
  var demo = $(".xroom .demo", root);
  var asks = null;
  if (demo) {
    asks = document.createElement("div");
    asks.className = "ci-asks";
    asks.setAttribute("aria-hidden", "true");
    [
      "Do you deliver on Sundays?",
      "Can I return a jacket after a week?",
      "Can I pay in installments?",
      "Do you sell gift cards?"
    ].forEach(function (question) {
      var line = document.createElement("span");
      line.textContent = question;
      asks.appendChild(line);
    });
    demo.parentNode.insertBefore(asks, demo);
  }

  /* the sign-off: the name, set the way the chapter words are, as the last
     thing on the page. A name, so it is never translated. */
  var endPanel = $(".site-end__panel", root);
  var wordmark = null;
  if (endPanel) {
    wordmark = document.createElement("div");
    wordmark.className = "ci-wordmark";
    wordmark.setAttribute("aria-hidden", "true");
    wordmark.setAttribute("translate", "no");
    var name = document.createElement("span");
    name.textContent = "Osonflow";
    wordmark.appendChild(name);
    endPanel.appendChild(wordmark);
  }

  /* ---------- chapters ----------
     Every section that can be linked to opens on its label set as a chapter
     word, and a numbered index of those chapters stays docked in the corner
     of the screen. Both use the label text already in the page, so they are
     translated with it and can never name a section differently. */
  var sections = $$("main > section", root);
  var chapters = [];
  sections.forEach(function (section) {
    if (!section.id || section.classList.contains("cta")) return;
    var label = $(".eyebrow", section);
    if (!label) return;
    label.classList.add("ci-chapter");
    chapters.push({ section: section, label: label, item: null });
  });

  /* the word is sized to its own length, so "FAQ" and a long translated
     label both fill the measure without wrapping */
  function fitChapter(chapter) {
    var length = (chapter.label.textContent || "").trim().length || 1;
    chapter.label.style.setProperty("--len", String(Math.max(3, length)));
  }
  chapters.forEach(fitChapter);

  var rail = null;
  var railY = 0;
  var railDark = null;
  var railCurrent = -2;
  var railAway = true;
  if (chapters.length > 2) {
    rail = document.createElement("nav");
    // starts out of the way: the first frame decides whether it may show
    rail.className = "ci-rail is-away";
    rail.setAttribute("aria-label", "On this page");
    var list = document.createElement("ol");
    chapters.forEach(function (chapter) {
      var item = document.createElement("li");
      var link = document.createElement("a");
      link.href = "#" + chapter.section.id;
      link.textContent = (chapter.label.textContent || "").trim();
      item.appendChild(link);
      list.appendChild(item);
      chapter.item = item;
    });
    rail.appendChild(list);
    root.appendChild(rail);
  }

  /* A language switch re-writes the page in front of the visitor: every
     headline and chapter word on screen rises in again, in the new language,
     rather than the text silently swapping. The translator has finished by
     the time this runs (it changes `lang` first, then the text, in one task). */
  var langWatch = null;
  if ("MutationObserver" in window) {
    langWatch = new MutationObserver(function () {
      $$(".mo-host.mo-in", root).forEach(function (host) {
        if (host.classList.contains("ci-read")) return; // scrubbed by scroll, not timed
        var r = host.getBoundingClientRect();
        if (r.bottom < 0 || r.top > H) return;
        /* snap the words back to their start (no transition), then let them
           rise: without the snap the reset is itself eased and nothing shows */
        host.classList.add("ci-snap");
        host.classList.remove("mo-in");
        void host.offsetWidth;
        host.classList.remove("ci-snap");
        host.classList.add("mo-in");
      });
      chapters.forEach(function (chapter) {
        var r = chapter.label.getBoundingClientRect();
        if (r.bottom < 0 || r.top > H) return;
        chapter.label.classList.remove("ci-rewrite");
        void chapter.label.offsetWidth;
        chapter.label.classList.add("ci-rewrite");
      });
    });
    langWatch.observe(html, { attributes: true, attributeFilter: ["lang"] });
  }

  /* a language switch rewrites the labels: refit the words */
  var chapterWatch = null;
  if ("MutationObserver" in window && chapters.length) {
    chapterWatch = new MutationObserver(function () { chapters.forEach(fitChapter); });
    chapters.forEach(function (chapter) {
      chapterWatch.observe(chapter.label, { childList: true, characterData: true, subtree: true });
    });
  }

  /* the travelling line: names of the five channels in the deck */
  var deck = $(".omni__deck", root);
  var ghost = null;
  if (deck) {
    ghost = document.createElement("p");
    ghost.className = "ci-ghost";
    ghost.setAttribute("aria-hidden", "true");
    ["Website", "Telegram", "WhatsApp", "Mobile app", "Phone call"].forEach(function (name) {
      var s = document.createElement("span");
      s.textContent = name;
      ghost.appendChild(s);
    });
    deck.insertBefore(ghost, deck.firstChild);
  }

  /* ---------- geometry ---------- */
  var H = window.innerHeight;
  var glOn = false;      // the film is running
  var stageOn = false;   // the widget stage is running instead
  var pinOn = false;     // the how-it-works panel is pinned
  var filmTop = 0;       // scroll position at which the film starts
  var filmTravel = 1;    // scroll length of the film's choreography
  var pinSpacer = 1;     // scroll length of the pinned steps
  var pinPad = 0;
  var pinStep = -1;
  var y0 = 0;            // scroll position at which the showcase band sticks
  var travel = 1;        // scroll length of the widget stage
  var S = 1;             // widget scale at centre stage
  var WY = 0;            // widget lift to the centre of the viewport

  function topWithin(el, ancestor) {
    var t = 0;
    while (el && el !== ancestor) { t += el.offsetTop; el = el.offsetParent; }
    return t;
  }

  function measure() {
    H = window.innerHeight;

    glOn = !!(film && filmStage && html.classList.contains("gl-on"));
    if (glOn) {
      filmTop = film.getBoundingClientRect().top + window.scrollY;
      /* the film is one stage tall, plus its travel, plus one more stage for
         the showcase to rise over it */
      filmTravel = Math.max(1, film.offsetHeight - 2 * filmStage.offsetHeight);
    } else {
      shared.f = 0;
      shared.ink = 0;
    }

    if (rail) {
      /* where the index sits on screen (it is fixed, so this only changes on
         resize); zero while a narrow viewport hides it */
      var railBox = rail.getBoundingClientRect();
      railY = railBox.height ? railBox.top + railBox.height / 2 : H - 120;
    }

    pinOn = !!(pipeline && pipeBox && psteps.length > 1 && canClip && pinQuery.matches);
    html.classList.toggle("ci-pin", pinOn);
    if (pinOn) {
      pinSpacer = parseFloat(getComputedStyle(pipeBox, "::after").height) || H;
      pinPad = parseFloat(getComputedStyle(pipeBox).paddingBottom) || 0;
    }

    var ready = (showcase && widget && showcase.isConnected) || findStage();
    stageOn = !!(ready && !glOn && stageQuery.matches && canClip);
    html.classList.toggle("ci-hero", stageOn);
    if (stageOn) {
      var parentTop = stageParent.getBoundingClientRect().top + window.scrollY;
      y0 = parentTop + (trust ? trust.offsetHeight : 0);
      travel = H * 1.45;
      root.style.setProperty("--ci-band", showcase.offsetHeight + "px");
      var wh = widget.offsetHeight || 1;
      /* as tall as the viewport allows, but never so wide that it reaches
         the copy on either side */
      var ww = widget.offsetWidth || 1;
      S = clamp(Math.min((H * 0.62) / wh, (window.innerWidth * 0.36) / ww), 1.08, 1.75);
      WY = H * 0.52 - (topWithin(widget, showcase) + wh / 2);
    } else if (hero) {
      hero.classList.remove("ci-deep");
    }
    schedule();
  }

  /* ---------- the loop ---------- */
  var ys = window.scrollY;  // smoothed scroll position
  var raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(frame); }

  /* progress of a block through the viewport, from its top edge */
  function enter(rectTop, lag, from, to) {
    return lin(H - (rectTop + lag), H * from, H * to);
  }

  function readHost(el, value) {
    if (!el) return;
    var words = el.__ciWords || (el.__ciWords = el.getElementsByClassName("mo-word"));
    put(el, "--ci-n", String(words.length || 1));
    put(el, "--ci-read", value.toFixed(3));
  }

  function frame() {
    raf = 0;
    var yr = window.scrollY;
    /* With smooth scrolling on, the real scroll position is already eased
       (landing-smooth-scroll.ts): easing a copy of it again would only make
       the choreography trail the page. */
    ys += (yr - ys) * (window.__osonflowLenis ? 1 : LERP);
    if (Math.abs(yr - ys) < 0.4) ys = yr;
    /* rects are measured at the real scroll position; adding the lag gives
       where the block sits at the smoothed one */
    var lag = yr - ys;
    shared.y = ys;

    /* ---- read ---- */
    var rProof = proofTitle ? proofTitle.getBoundingClientRect() : null;
    var rEnd = endTitle ? endTitle.getBoundingClientRect() : null;
    var rInk = inkBands.map(function (b) { return b.getBoundingClientRect(); });
    var rTilts = tilts.map(function (el) { return el.parentElement.getBoundingClientRect(); });
    var rDeck = deck ? deck.getBoundingClientRect() : null;
    var rScene = scene ? scene.getBoundingClientRect() : null;
    var rSiteEnd = glOn && siteEnd ? siteEnd.getBoundingClientRect() : null;
    var rPipeBox = pinOn ? pipeBox.getBoundingClientRect() : null;
    var rPipe = pinOn ? pipeline.getBoundingClientRect() : null;
    var rUnits = units ? units.getBoundingClientRect() : null;
    var rBento = bento ? bento.getBoundingClientRect() : null;
    var rPlans = plans ? plans.getBoundingClientRect() : null;
    var rBand = glOn && showcase ? showcase.getBoundingClientRect() : null;
    var rAsks = asks ? asks.getBoundingClientRect() : null;
    var rWordmark = wordmark ? wordmark.getBoundingClientRect() : null;
    var rSections = chapters.length ? sections.map(function (s) { return s.getBoundingClientRect(); }) : [];
    var rLabels = chapters.map(function (c) { return c.label.parentElement.getBoundingClientRect(); });
    var rHub = glOn && integrations ? integrations.getBoundingClientRect() : null;

    /* ---- write ---- */
    if (glOn && hero) {
      var f = clamp((ys - filmTop) / filmTravel, 0, 1);
      /* The ground under the canvas: stone at the top of the film, ink by the
         time the mark reaches centre stage, stone again where the scene shows
         through the integrations section, and ink for the finale. Every other
         section is opaque, so the changes in between are never seen. */
      var ink = ease(f, 0.105, 0.265);
      if (rSiteEnd && rSiteEnd.top < H * 2) ink = 1;
      else if (rHub && rHub.top < H * 1.6 && rHub.bottom > -H * 0.6) ink = 0;
      shared.f = f;
      shared.ink = ink;
      /* on the ground itself, not the root: a custom property set on the root
         would restyle the whole page on every frame of the film */
      put(ground, "--gl-ink", ink.toFixed(3));
      if (ground) ground.classList.toggle("is-full", ink >= 0.999);
      /* Beats of the film, as fractions of its travel (keep in step with the
         `filmLive` block in landing-scene-engine.ts):
           0.00  hero: headline beside the mark
           0.09  the mark turns to centre stage, the ink opens
           0.27  the queue runs, the claim fills in on either side
           0.62  the mark lifts away and the widget comes up in its place
           0.90  the widget tips back as the showcase rises over the stage */
      put(hero, "--gl-copy", ease(f, 0.033, 0.165).toFixed(3));
      put(hero, "--gl-says", ease(f, 0.265, 0.345).toFixed(3));
      hero.classList.toggle("gl-past", f > 0.17);
      readHost(filmLead, lin(f, 0.29, 0.45));
      readHost(filmBody, lin(f, 0.355, 0.6));
    }

    if (stageOn && hero) {
      var p = clamp((ys - y0) / travel, 0, 1);         // pinned progress
      var a = clamp(ys / Math.max(1, y0), 0, 1);       // approach, before the pin
      var lift = ease(p, 0, 0.42);
      var turnOut = ease(p, 0.2, 0.58);
      var turnBack = ease(p, 0.58, 1);
      var ry = -18 * turnOut + 30 * turnBack;

      put(hero, "--ci-zoom", (1 + 0.1 * clamp(ys / (y0 + travel), 0, 1)).toFixed(4));
      put(hero, "--ci-dim", ease(ys, y0 * 0.55, y0 + travel * 0.3).toFixed(3));
      put(hero, "--ci-card", ease(a, 0.45, 1).toFixed(3));
      put(hero, "--ci-ws", (1 + (S - 1) * lift).toFixed(4));
      put(hero, "--ci-wy", (WY * lift).toFixed(1) + "px");
      put(hero, "--ci-ry", ry.toFixed(2) + "deg");
      put(hero, "--ci-rx", (5 * turnOut - 2 * turnBack).toFixed(2) + "deg");
      put(hero, "--ci-edge", (ry * 0.42).toFixed(2));
      put(hero, "--ci-says", ease(p, 0.14, 0.3).toFixed(3));
      hero.classList.toggle("ci-deep", a >= 1 && p > 0.01);

      readHost(sayLead, lin(p, 0.2, 0.6));
      readHost(sayBody, lin(p, 0.4, 0.92));
    }

    /* chapter words rise out of their own baseline as the section arrives;
       measured on the label's parent so the word's travel never feeds back */
    chapters.forEach(function (chapter, i) {
      var r = rLabels[i];
      if (r.top > H * 1.3 || r.bottom < -H * 0.3) return;
      put(chapter.label, "--ci-c", ease(H - (r.top + lag), H * 0.04, H * 0.42).toFixed(3));
    });

    /* the docked index: which chapter is being read, and whether what lies
       behind the index is dark */
    if (rail) {
      var current = -1;
      var dark = false;
      sections.forEach(function (section, i) {
        var r = rSections[i];
        if (r.top <= railY && r.bottom > railY) {
          dark =
            section.classList.contains("section--ink") ||
            section.classList.contains("cta") ||
            (section === hero && glOn && shared.ink > 0.5);
        }
      });
      chapters.forEach(function (chapter, i) {
        var r = rSections[sections.indexOf(chapter.section)];
        if (r.top <= H * 0.42 && r.bottom > H * 0.42) current = i;
      });
      if (dark !== railDark) {
        railDark = dark;
        rail.classList.toggle("is-dark", dark);
      }
      /* the hero's copy and buttons hold the same corner: wait until they
         have gone (the film has moved on, or the hero has mostly scrolled by) */
      var heroBox = rSections[0];
      var away = glOn ? shared.f < 0.2 : !!heroBox && heroBox.bottom > H * 0.5;
      /* the case-study band keeps its stat card in the same corner */
      if (rBand && rBand.top < railY + 110 && rBand.bottom > railY - 110) away = true;
      /* and the sign-off wants the last screen to itself */
      if (rWordmark && rWordmark.top < railY + 60) away = true;
      if (away !== railAway) {
        railAway = away;
        rail.classList.toggle("is-away", away);
      }
      if (current !== railCurrent) {
        railCurrent = current;
        chapters.forEach(function (chapter, i) {
          chapter.item.classList.toggle("is-current", i === current);
          if (i === current) chapter.item.firstChild.setAttribute("aria-current", "location");
          else chapter.item.firstChild.removeAttribute("aria-current");
        });
      }
    }

    if (rWordmark && rWordmark.top < H * 1.3) {
      put(wordmark, "--ci-w", ease(H - (rWordmark.top + lag), 0, rWordmark.height * 0.9).toFixed(3));
    }

    if (rAsks && rAsks.height && rAsks.top < H * 1.2 && rAsks.bottom > -H * 0.2) {
      put(asks, "--ci-q", lin(H - (rAsks.top + lag), 0, H + rAsks.height).toFixed(4));
    }

    /* case-study band: photograph, card and widget travel at three rates */
    if (rBand && rBand.top < H * 1.2 && rBand.bottom > -H * 0.2) {
      put(showcase, "--ci-depth", lin(H - (rBand.top + lag), 0, H + rBand.height).toFixed(4));
    }

    if (rProof && rProof.top < H * 1.4 && rProof.bottom > -H) {
      readHost(proofTitle, enter(rProof.top, lag, 0.12, 0.62));
    }
    if (rUnits && rUnits.top < H * 1.3 && rUnits.bottom > -H * 0.3) {
      put(units, "--ci-u", enter(rUnits.top, lag, 0.1, 0.62).toFixed(3));
    }

    if (rBento && rBento.top < H * 1.4 && rBento.bottom > -H * 0.4) {
      bentoTiles.forEach(function (tile) {
        /* layout position, so a tile's own travel never feeds back */
        var offset = tile.offsetParent === bento ? tile.offsetTop : tile.offsetTop - bento.offsetTop;
        put(tile, "--ci-b", ease(H - (rBento.top + offset + lag), H * 0.02, H * 0.5).toFixed(3));
      });
    }

    if (rPlans && rPlans.top < H * 1.4 && rPlans.bottom > -H * 0.4) {
      put(plans, "--ci-f", ease(H - (rPlans.top + lag), H * 0.06, H * 0.56).toFixed(3));
    }
    if (rEnd && rEnd.top < H * 1.4 && rEnd.bottom > -H) {
      readHost(endTitle, enter(rEnd.top, lag, 0.14, 0.6));
    }

    inkBands.forEach(function (band, i) {
      var r = rInk[i];
      if (r.top > H * 1.3 || r.bottom < 0) return;
      put(band, "--ci-e", enter(r.top, lag, 0.02, 0.62).toFixed(3));
    });

    if (rPipeBox && rPipe && rPipeBox.top < H && rPipeBox.bottom > 0) {
      /* The spacer under the panel is the pinned travel. While the panel is
         stuck, the room left beneath it says how far through the visitor is. */
      var left = rPipeBox.bottom - pinPad - rPipe.bottom;
      var through = 1 - clamp(left / pinSpacer, 0, 1);
      var step = Math.min(psteps.length - 1, Math.floor(through * psteps.length * 0.999));
      put(pipeline, "--ci-step", through.toFixed(3));
      if (step !== pinStep) {
        pinStep = step;
        /* the page's own click handler renders the step */
        if (!psteps[step].classList.contains("is-active")) psteps[step].click();
      }
    }

    tilts.forEach(function (el, i) {
      var r = rTilts[i];
      if (r.top > H * 1.5 || r.bottom < -H * 0.5) return;
      /* measured on the untransformed wrapper so the tilt never feeds back */
      var top = r.top + (el.offsetTop || 0);
      put(el, "--ci-t", ease(H - (top + lag), H * 0.04, H * 0.58).toFixed(3));
    });

    if (rDeck && rDeck.top < H * 1.3 && rDeck.bottom > -H * 0.3) {
      put(ghost, "--ci-x", lin(H - (rDeck.top + lag), 0, H + rDeck.height).toFixed(4));
    }

    if (rScene && rScene.top < H * 1.3 && rScene.bottom > -H * 0.3) {
      put(sceneImg, "--ci-par", lin(H - (rScene.top + lag), 0, H + rScene.height).toFixed(4));
    }

    if (ys !== yr) schedule();
  }

  /* ---------- boot ---------- */
  html.classList.add("ci-on");
  findStage();
  measure();

  on(window, "scroll", schedule, { passive: true });
  on(window, "resize", measure, { passive: true });
  on(window, "load", measure);
  if (stageQuery.addEventListener) on(stageQuery, "change", measure);
  if (pinQuery.addEventListener) on(pinQuery, "change", measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  /* The showcase is mounted by React and the hero copy reflows when fonts
     and translations land; both move the points the choreography hangs on. */
  var timers = [200, 900, 2400].map(function (ms) { return window.setTimeout(measure, ms); });
  var ro = null;
  if ("ResizeObserver" in window) {
    ro = new ResizeObserver(measure);
    [$(".hero__copy", root), film, stageParent, widget].forEach(function (el) { if (el) ro.observe(el); });
  }

  window.__destroyOsonflowCine = function () {
    disposers.forEach(function (off) { off(); });
    disposers = [];
    timers.forEach(function (t) { window.clearTimeout(t); });
    if (ro) ro.disconnect();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    html.classList.remove("ci-on", "ci-hero", "ci-pin");
    root.style.removeProperty("--ci-band");
    touched.forEach(function (el) {
      Object.keys(el.__ci || {}).forEach(function (name) { el.style.removeProperty(name); });
      el.__ci = null;
      el.__ciTracked = false;
    });
    touched = [];
    $$(".ci-read", root).forEach(function (el) { el.classList.remove("ci-read"); });
    $$(".ci-tilt", root).forEach(function (el) { el.classList.remove("ci-tilt"); });
    $$(".ci-tilt-box", root).forEach(function (el) { el.classList.remove("ci-tilt-box"); });
    if (hero) hero.classList.remove("ci-deep", "gl-past");
    if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost);
    if (units && units.parentNode) units.parentNode.removeChild(units);
    if (asks && asks.parentNode) asks.parentNode.removeChild(asks);
    if (wordmark && wordmark.parentNode) wordmark.parentNode.removeChild(wordmark);
    if (langWatch) langWatch.disconnect();
    if (chapterWatch) chapterWatch.disconnect();
    if (rail && rail.parentNode) rail.parentNode.removeChild(rail);
    chapters.forEach(function (chapter) {
      chapter.label.classList.remove("ci-chapter", "ci-rewrite");
      chapter.label.style.removeProperty("--len");
    });
    window.__osonflowCine = null;
    window.__destroyOsonflowCine = null;
  };
})();
