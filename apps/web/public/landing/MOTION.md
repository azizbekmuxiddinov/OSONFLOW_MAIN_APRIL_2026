# Osonflow landing — Motion Layer v2

Two new files + three lines of HTML. Nothing else in your codebase changes.

## Install (standalone export)

Copy `motion.css` and `motion.js` next to `japandi-landing.css`, then:

```html
<!-- in <head>, AFTER japandi-landing.css -->
<link rel="stylesheet" href="./motion.css" />

<!-- at the very end of <body>, AFTER main.js and the init call -->
<script src="./motion.js"></script>
```

Order matters: `motion.css` must come after the base stylesheet, `motion.js` after `main.js`.

## Install (production React app)

1. Drop `motion.css` next to the runtime copy of `japandi-landing.css` (`apps/web/public/landing/`) and import it after it.
2. Load `motion.js` once on the landing route (`<script src="/landing/motion.js" defer />` or a `useEffect` import).
3. Framer Motion can stay. `motion.js` clears the `fm-pending` class on mount, so whichever layer runs first wins and nothing double-animates. If you want Framer to own a block, add `data-mo-skip` to it and delete it from the `GROUPS` list at the top of `motion.js`.

## What it does

| Area | Before | After |
| --- | --- | --- |
| Sections below the hero | no animation in the export (`fm-pending` never resolves) | fade + rise + de-blur, staggered 70ms per element within each section |
| Headlines | static | split into words, each rising with blur out, 42ms apart |
| Hero accent word | flat ink | blue → orange gradient, swept twice on arrival then held |
| Hero background | `display:none` | soft aurora glow behind the copy |
| Hero copy | static | lifts, fades and softens as you scroll past |
| Buttons | colour transition | magnetic cursor pull, sheen sweep on hover, halo pulse on the primary CTA |
| Cards | 4° tilt | tilt + radial cursor spotlight + depth shadow |
| Sparklines / ops chart | drawn instantly | stroke draw-on over 1.9s, area fill scales up, live node ping |
| Intent bars | width jump | eased fill with a shimmer pass |
| Counters | jittery width | tabular figures, arrival pop |
| Method track | static rule | top line draws left→right tied to scroll position |
| Nav | scroll shrink only | + 2px gradient scroll-progress bar, auto-hide on fast scroll down, underline on the section you're in |
| Marquee | fixed 38s | speeds up to 12s with scroll velocity, greyscale logos colour up on hover |
| Anchors | instant jump | eased scroll with 88px nav offset |
| — | — | back-to-top button after 1.2 viewports |

## Performance & accessibility

- **Nothing animates off screen.** `motion.js` §13a puts `.mo-rest` on every section outside the
  viewport (160px margin) and `motion.css` §14 pauses every keyframe animation inside it. Without
  this, ~a dozen looping animations — marquee, shimmer, pulse, breathe — repaint at 60fps for the
  whole visit, including sections the visitor never scrolls to. Measured idle cost of the landing
  route on the main thread: **10.2% before, 0.2% after**.
- Looping animations that repaint rather than composite are capped rather than left running. The
  hero accent gradient animates `background-position` through `background-clip: text`, which repaints
  the headline every frame, so it runs two cycles and then settles on the static gradient.
- One shared `requestAnimationFrame` loop drives every scroll-linked value — no per-element scroll listeners.
- Only `transform`, `opacity`, `filter`, `translate` and `scale` are animated (compositor-friendly).
- Every feature is wrapped in its own try/catch: one failure never takes the page down.
- A 3.5s failsafe force-reveals anything that somehow never intersected — content can never get stuck invisible.
- `prefers-reduced-motion: reduce` disables all of it and shows everything at rest.
- No dependencies, ~7 kB of JS, ~9 kB of CSS uncompressed.

## Tuning

Top of `motion.css`:

```css
--mo-dur: .95s;      /* base reveal duration */
--mo-stagger: 70ms;  /* delay between siblings */
--mo-out: cubic-bezier(.16,1,.3,1);
```

Top of `motion.js`: `SPLIT` (which headlines get word-split) and `GROUPS` (which containers stagger their children).

---

# Cine Layer v4 and the WebGL scene

Two parts that run together.

**The scene** — `modules/marketing/ui/components/landing-scene.tsx` mounts a
fixed canvas behind the page and lazy-loads `landing-scene-engine.ts`
(three.js). It draws the Osonflow mark, extruded from the real logo paths into
its two interlocking pieces, and a single queue of messages running through
the channel between them.
`home-landing.tsx` decides before first paint whether the visitor gets it
(`supportsLandingScene()`: WebGL, `overflow: clip`, no reduced motion, no
data-saver) and sets `gl-on` on `<html>`. If the engine fails to start, `gl-on`
is removed and the page falls back to the classic hero.

**The cine layer** — `cine.css` + `cine.js`, loaded after the motion layer
(`cine.js` starts from `motion.js`'s `onload`, because it reuses the `.mo-word`
spans that layer creates). Nothing plays on a timer: `cine.js` eases one scroll
value toward the real scroll position and publishes it as CSS custom
properties, and shares the same value with the canvas through
`window.__osonflowCine`, so DOM and WebGL never drift apart. Scroll itself is
never hijacked.

| Where | What scroll does |
| --- | --- |
| Hero (`gl-on`) | A pinned film in three beats. (1) Headline beside the mark, with a few messages passing through it. (2) The ink opens from the mark, it makes one full turn to centre stage, its two pieces part and the whole queue runs through the channel between them while the claim fills in word by word on either side. (3) The mark lifts away and the widget comes up in its place: a slab the shape of the chat widget with the real case-study recording playing on its face. It tips back as the case-study showcase, showing the same recording, rises over the stage. |
| Case-study band (`gl-on`) | Three planes: the photograph lags the page, the stat card rides with it, the widget runs slightly ahead. |
| `.proof__title`, `.site-end__title` | Scrub-read: ink walks across the words as the line is scrolled through. |
| `.proof__stats` | The first stat as a tally: 100 chips (built from the stat's own `data-count`), indigo answered and lilac handed to a person, filling in reading order. |
| `.bento` tiles | Assemble in depth, each from a different distance, tipping flat as they arrive. |
| `.section--ink` | Arrives as an inset rounded card and opens to full bleed. |
| `.pipeline` (How it works) | Pins under the nav; scrolling advances the four steps and a progress rail. |
| `.wfb`, `.opsboard` | Tip up from 16° to flat as they enter. |
| `.omni__deck` | A line of the five channel names travels sideways behind the phones. |
| Integrations (`gl-on`) | The hub: the photograph gives way to a window onto the scene, where the mark stands closed at the centre and the real integration logos fly in and orbit it as tiles. The logos are read from the marquee, which stays in the page for assistive technology. `gl-nohub` (logos failed to load) brings the photograph and marquee back. |
| `.int-scene img` (no scene) | Drifts inside its frame. |
| `.plans` | The outer plans swing in toward the featured one. |
| Section labels (`.ci-chapter`) | Each linkable section opens on its label set as a chapter word: large, numbered in roman, sized to its own length (`--len`) so it fills the measure in any language, rising out of its baseline as the section arrives. |
| `.ci-rail` | The index: the same chapters as a numbered list docked bottom-left (viewports from 1560px wide). The chapter being read steps forward; the list turns light over dark ground and stays out of the way while the hero's copy holds that corner. |
| `.ci-asks` (live demo) | Four of the demo's own sample questions, set in the serif at four sizes, drifting sideways at different rates above the demo. |
| Finale (`gl-on`) | The last section is transparent, so scrolling past the FAQ uncovers the fixed scene: the mark arrives turned away and apart, faces front and closes, alone, above the final call to action. |

## Smooth scrolling

`landing-smooth-scroll.ts` starts Lenis for the lifetime of the homepage, on
devices with a wheel or trackpad only (touch keeps its own inertia; reduced
motion gets none). The page still scrolls natively, so the scrollbar, keyboard
and find-in-page work. Nested scrollers (the live demo's chat log, menus) keep
the wheel while the pointer is over them, and Lenis pauses while a dialog locks
the page. `cine.js` stops easing its own copy of the scroll position when
`window.__osonflowLenis` exists, and `motion.js` sends anchor links and the
back-to-top button through it.

## The opening

One sequence on load (`cine.css` §22): the nav settles from above, the headline
writes in word by word, the sub-line and buttons follow, and the mark's two
pieces fly together; the first messages set off once it has assembled.

## Ask from the hero

The field under the headline (`[data-hero-ask]` in `landing-page-markup.ts`) is
the live demo's own question box, moved to where the visitor arrives. On submit
`motion.js` §11b dispatches `osonflow:ask`, carries the page to the demo's chat
and submits the question to `#demoAskForm`, so the answer is the product's real
one. With the scene on, the engine first sends the question through the mark as
one larger message (`ASKED_SCALE`, `ASKED_SECONDS`). It reuses the demo's own
label, placeholder and button text, so it needs no translations of its own, and
it works without the scene and under reduced motion.

## The sign-off and re-writing

- `.ci-wordmark`: the name, full width, as the last thing on the page, set like
  the chapter words and sized to the panel it closes (container units).
  `translate="no"`: it is a name.
- A language switch re-writes the page in view: `cine.js` watches `<html lang>`
  and replays the word rise of every headline on screen and the rise of every
  chapter word (`.ci-rewrite`), in the new language.

## Details that make the scene read

- **One moving idea.** The only thing that moves around the mark is a queue
  of messages at evenly spaced places along the channel. Each has two bodies:
  a white question and a coloured answer (indigo, or lilac for one in six,
  handed to a person). At the middle of the channel the card turns over. An
  earlier version surrounded the mark with a ring of bubbles; it was removed
  for crowding the headline. Keep the hero to the mark, its shadow and a few
  messages (`SPARSE`).
- **Messages carry lines.** Two lines of "text": dark lines multiplied onto
  the questions, light lines emitted on the answers.
- **Contact shadow.** A soft pool under the mark while it stands on stone (hero
  and hub); none on ink.
- **The ink is an iris.** `--gl-ink` opens a radial mask on `.gl-ground`
  centred on the mark (`--gl-ix` / `--gl-iy`, written by the engine). Both are
  set on that element only — a custom property on the landing root would
  restyle the whole page every frame. At full ink the mask is dropped
  (`.is-full`): the mark may be far off screen by then, and a circle around it
  would not reach the bottom of the viewport.
- **Pointer.** In the hero, a pointer brought near the mark parts its pieces.
- **Poster.** A flat logo for slow connections only: it fades in on the hero
  anchor if the engine still is not ready 2.6s after load, and `gl-ready` on
  `<html>` removes it. It deliberately never shows on a normal load — a 2D logo
  flashing before the 3D one arrives reads as a bug.
- **Pace.** The engine watches its own frame times and steps the drawing
  buffer's pixel ratio down, to a floor of 1, on machines that cannot keep up.
  While no act is on stage it looks for the next one only every sixth frame.
- **The mark's surface.** A procedural grain (drawn once to a canvas) varies
  the roughness and raises a faint texture, under a soft clearcoat and sheen.
  It is not a scanned or artist-made material.
- **The widget's recording.** The engine reads the `src` and `poster` of the
  showcase's `#caseStudyVideo`, shows the poster until the first frame plays,
  fetches the recording shortly before the widget's beat and plays it only
  while the widget is on stage. It re-checks the showcase a few times a second
  and swaps recordings when the visitor picks another case study.

## How the scene knows where to draw

It does not. The page marks places with `data-gl-anchor` elements (`hero`,
`stage`, `hub`, `finale`) and the engine fits the mark to whichever is live, so
placement is plain CSS (`cine.css` §10–§11) and adapts to phones and to longer
translated headlines on its own. Every section between the film and the finale
is opaque, which is what hides the canvas mid-page — except the integrations
section, which is the hub's window.

## Chapters and the index

Both are built by `cine.js` from the `.eyebrow` label of every `main > section`
that has an `id` (the call-to-action section excepted), so they use text that is
already in the page and already translated. A `MutationObserver` refits each
word when a language switch rewrites its label. Adding a section with an `id`
and an eyebrow adds a chapter; nothing else needs registering.

## Switches on `<html>`

- `gl-on` — the scene is running (film hero + finale).
- `ci-on` — any scrubbed effect; never set under `prefers-reduced-motion`.
- `ci-pin` — the How-it-works panel is pinned (`min-width: 981px`,
  `min-height: 760px`).
- `ci-hero` — the hero's fallback where there is no WebGL: the showcase band
  pins and the chat widget turns in CSS 3D (`min-width: 981px`,
  `min-height: 600px`).

## Tuning

- Length of the film: `--gl-film` in `cine.css` §10 (default `290vh`, `235vh`
  on small screens). The beat table is in a comment in `cine.js` `frame()`. Beat timings are fractions of it: `frame()` in `cine.js`
  for the DOM half, the `filmLive` block in `landing-scene-engine.ts` for the
  mark and bubbles. Keep the two in step.
- Mark material and colour: `markMaterial` in the engine. Queue length, size
  and density: `perSize`, `MESSAGE_SCALE`, `SPARSE` / `FULL` in the engine.
- Glide: `LERP` at the top of `cine.js` (fraction of the remaining distance per
  frame; lower is floatier).
- Length of the pinned steps: the `150vh` spacer in `cine.css` §12.
- Film copy lives in `landing-page-markup.ts` (`.gl-say .ci-line`), the
  fallback stage's copy in `landing-case-study-showcase.tsx`; both use the same
  English strings, translated in `lib/i18n/landing-translations.ts`. `.ci-line`
  is registered in `HEADLINE_SELECTORS` (`language-provider.tsx`) and `SPLIT`
  (`motion.js`) so it is translated and re-split like the headlines.
- `landing-page-markup.ts` was generated from a standalone file that no longer
  exists, so it is now the source and is edited directly. The
  film wrappers (`.gl-film`, `.gl-stage`), the four `data-gl-anchor` elements
  (the `hub` one is an attribute on `.int-scene`)
  and the two `.gl-say` lines live in it; the film needs all of them.
