/**
 * Lives inside a shadow root on somebody else's website, so nothing here can
 * reach their page and nothing of theirs reaches in. Flat on purpose: one
 * colour, the shop's own, with paper and ink.
 */
export const SITE_OFFER_CSS = `
.layer, .layer * { box-sizing: border-box; margin: 0; }
.layer {
  --ink: #14131a;
  --soft: #5f5d6b;
  --line: rgba(20, 19, 26, .13);
  --tint: color-mix(in srgb, var(--o) 11%, #fff);
  color: var(--ink);
  font: 400 15px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  text-align: left;
  -webkit-font-smoothing: antialiased;
}
button, input { font: inherit; color: inherit; }
button { border: 0; background: none; padding: 0; cursor: pointer; -webkit-tap-highlight-color: transparent; }
:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.title { font-weight: 700; letter-spacing: -.022em; line-height: 1.2; text-wrap: balance; overflow-wrap: anywhere; }
.title:focus { outline: none; }
.text { color: var(--soft); text-wrap: pretty; overflow-wrap: anywhere; }
.small { color: var(--soft); font-size: 12.5px; line-height: 1.4; }
.main {
  min-height: 44px; padding: 10px 18px; border-radius: 13px;
  background: var(--o); color: var(--oi);
  font-weight: 650; line-height: 1.2; text-align: center;
  transition: filter .14s ease, transform .14s ease;
}
.main:hover { filter: brightness(.93); }
.main:active { transform: scale(.98); }
.close {
  position: absolute; top: 8px; right: 8px; z-index: 2;
  display: grid; place-items: center; width: 36px; height: 36px;
  border-radius: 50%; color: var(--soft);
}
.close:hover { background: var(--tint); color: var(--ink); }
.close svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.code {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  width: 100%; min-height: 46px; padding: 8px 14px; border-radius: 13px;
  background: var(--tint); text-align: left;
}
.code-value { font-size: 17px; font-weight: 700; letter-spacing: .05em; user-select: all; -webkit-user-select: all; overflow-wrap: anywhere; }
.copy { flex: none; color: var(--soft); font-size: 13px; font-weight: 600; }
.code:hover .copy { color: var(--ink); }

.card-layer { position: fixed; z-index: 999999; bottom: var(--y); right: var(--x); width: min(328px, calc(100vw - 24px)); }
.card-layer[data-side=left] { right: auto; left: var(--x); }
.card {
  position: relative; display: flex; flex-direction: column; gap: 6px;
  max-height: calc(100vh - var(--y) - 16px); overflow: auto;
  padding: 18px; border-radius: 22px; border: 1px solid var(--line); background: #fff;
  opacity: 0; transform: translateY(14px);
  transition: opacity .16s ease, transform .16s ease;
}
.in .card { opacity: 1; transform: none; transition: opacity .3s ease, transform .45s cubic-bezier(.16, 1, .3, 1); }
.card .title { padding-right: 30px; font-size: 18px; }
.card .main { margin-top: 10px; align-self: flex-start; }
.discount { gap: 4px; }
.discount .big { padding-right: 34px; font-size: 46px; font-weight: 750; letter-spacing: -.055em; line-height: 1; font-variant-numeric: tabular-nums; }
.discount .title { padding: 0; font-size: 16px; letter-spacing: -.012em; }
.discount .code { margin: 10px 0 2px; }
.discount .main { align-self: stretch; }
.with-photo { padding: 0 0 0 118px; overflow: hidden; }
.photo { position: absolute; inset: 0 auto 0 0; width: 118px; height: 100%; object-fit: cover; background: var(--tint); }
.side { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.with-photo .side { min-height: 150px; padding: 18px 16px 16px; }
.side .title { font-size: 16px; }
.price { margin-top: auto; padding-top: 4px; font-size: 20px; font-weight: 750; letter-spacing: -.035em; line-height: 1.15; font-variant-numeric: tabular-nums; }
.side .main { align-self: stretch; margin-top: 8px; }

.wheel { position: fixed; inset: 0; z-index: 2147483000; display: grid; place-items: center; padding: 16px; }
.scrim { position: absolute; inset: 0; background: rgba(20, 19, 26, .56); opacity: 0; transition: opacity .2s ease; touch-action: none; }
.in .scrim { opacity: 1; }
.sheet {
  position: relative; display: grid; grid-template-columns: 46fr 54fr; width: min(840px, 100%); min-height: 500px;
  max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px);
  overflow: hidden auto; overscroll-behavior: contain;
  border-radius: 30px; background: #fff; outline: none;
  opacity: 0; transform: translateY(24px) scale(.985);
  transition: opacity .16s ease, transform .16s ease;
}
.in .sheet { opacity: 1; transform: none; transition: opacity .25s ease, transform .5s cubic-bezier(.16, 1, .3, 1); }
.stage { position: relative; overflow: hidden; background: var(--panel); --d: 600px; }
.disc { position: absolute; top: 50%; right: 34px; width: var(--d); height: var(--d); margin-top: calc(var(--d) / -2); overflow: visible; will-change: transform; }
.slice { transition: opacity .5s ease; }
.slice path { fill: #fff; }
.slice[data-tone=tint] path { fill: color-mix(in srgb, var(--panel) 20%, #fff); }
.slice[data-tone=third] path { fill: color-mix(in srgb, var(--panel) 36%, #fff); }
.slice[data-tone=none] path { fill: var(--none); }
.slice text { fill: var(--ink); font-weight: 750; letter-spacing: -.045em; }
.slice[data-tone=none] text { fill: #fff; font-weight: 600; letter-spacing: -.02em; }
.slice[data-lost] { opacity: .28; }
.pin { fill: var(--panel); }
.pointer { position: absolute; top: 50%; right: 14px; width: 46px; height: 34px; margin-top: -17px; transform-origin: 88% 50%; }
.pointer::before, .pointer::after {
  content: ""; position: absolute; inset: 0; background: var(--point);
  clip-path: polygon(0 50%, 74% 0, 90% 0, 100% 14%, 100% 86%, 90% 100%, 74% 100%);
}
.pointer::before { inset: -7px -7px -7px -11px; background: var(--panel); }
.body { display: flex; flex-direction: column; justify-content: center; gap: 24px; min-width: 0; padding: 48px 44px 40px; }
.words { display: grid; gap: 10px; }
.sheet .title { font-size: 34px; letter-spacing: -.04em; line-height: 1.05; }
.sheet .text { font-size: 16px; }
.form { display: flex; flex-direction: column; }
.label { margin-bottom: 7px; font-size: 14px; font-weight: 600; }
.field {
  width: 100%; height: 54px; padding: 0 16px; border: 1.5px solid var(--line); border-radius: 15px; background: #fff;
  font-size: 19px; font-weight: 600; letter-spacing: -.005em; font-variant-numeric: tabular-nums; outline: none; appearance: none;
}
.field:focus { border-color: var(--ink); }
.field[aria-invalid] { border-color: #c8321f; }
.problem { color: #b3261a; font-size: 13.5px; line-height: 1.35; }
.problem:not(:empty) { margin-top: 7px; }
.sheet .main { min-height: 54px; border-radius: 15px; font-size: 17px; }
.form .main, .form .small { margin-top: 12px; }
[data-busy] .main, [data-busy] .field { opacity: .45; cursor: default; }
.result { display: flex; flex-direction: column; gap: 10px; animation: in .45s cubic-bezier(.16, 1, .3, 1) both; }
.result .label { margin: 0; color: var(--soft); }
.big[data-sum] { white-space: nowrap; }
.discount .big[data-sum] { font-size: 32px; letter-spacing: -.045em; }
.sheet .big { margin-bottom: 8px; font-size: 64px; font-weight: 780; letter-spacing: -.06em; line-height: .95; }
.sheet .big[data-sum] { font-size: 46px; }
.sheet .big[data-long], .sheet .big[data-sum][data-long] { font-size: 40px; letter-spacing: -.045em; line-height: 1.02; }
.result .main { margin-top: 12px; }
.sheet .code { min-height: 56px; border-radius: 15px; }
.sheet .code-value { font-size: 21px; }
@keyframes in { from { opacity: 0; transform: translateY(10px); } }

@media (max-width: 680px) {
  .card-layer, .card-layer[data-side=left] { left: 12px; right: 12px; width: auto; max-width: 420px; }
  .card-layer[data-side=right] { margin-left: auto; }
  .wheel { place-items: end center; padding: 10px; }
  .sheet { grid-template-columns: minmax(0, 1fr); min-height: 0; max-height: calc(100vh - 20px); max-height: calc(100dvh - 20px); border-radius: 26px; }
  .stage { height: 232px; --d: 460px; }
  .disc { right: 64px; }
  .pointer { right: 42px; }
  .sheet .close { background: #fff; color: var(--ink); }
  .body { gap: 16px; padding: 22px 20px 20px; }
  .sheet .title { font-size: 27px; }
  .words { gap: 6px; }
  .sheet .text { font-size: 15px; }
  .sheet .big { font-size: 52px; }
  .sheet .big[data-sum] { font-size: 42px; }
  .sheet .big[data-long], .sheet .big[data-sum][data-long] { font-size: 32px; }
}
@media (max-width: 680px) and (max-height: 620px) { .stage { height: 150px; } }
[data-calm] *, [data-calm] { transition: none !important; animation: none !important; }
`
