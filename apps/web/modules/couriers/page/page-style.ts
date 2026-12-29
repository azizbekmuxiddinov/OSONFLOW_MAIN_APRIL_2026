/**
 * The courier's page is read outdoors on a cheap phone: black on white in any
 * theme, the phone's own font, nothing to download. Pink is the customer's own
 * words, yellow is something still waiting, as everywhere in Osonflow.
 */
export const COURIER_PAGE_STYLE = `
:root{color-scheme:light;--ink:#15122b;--soft:#5b5870;--page:#f3f1f7;--line:#e3e0ec;--brand:#3300ff;--ask:#ff9fd6;--wait:#f8d34c}
*{box-sizing:border-box;margin:0}
html{-webkit-text-size-adjust:100%}
body{background:var(--page);color:var(--ink);font:400 17px/1.4 system-ui,-apple-system,Roboto,"Noto Sans",sans-serif;font-variant-numeric:tabular-nums;overflow-wrap:break-word}
main{max-width:32rem;margin:0 auto;padding:16px 12px 120px}
header{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:2px 12px;padding:0 6px 14px}
.day{grid-column:1/-1}
h1{font-size:24px;line-height:1.15;letter-spacing:-.02em}
h2{font-size:18px;line-height:1.3}
.soft{color:var(--soft)}
button,a.b{display:flex;align-items:center;justify-content:center;min-height:56px;width:100%;border:0;border-radius:14px;padding:10px 14px;background:var(--page);color:var(--ink);font-family:inherit;font-size:18px;font-weight:600;line-height:1.2;text-align:center;text-decoration:none;text-wrap:balance;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
button:active,a.b:active{background:var(--line)}
:focus-visible{outline:3px solid var(--brand);outline-offset:2px}
button.go{min-height:68px;background:var(--brand);color:#fff;font-size:20px;font-weight:700}
button.go:active{background:#2600c4}
button.plain{background:none;color:var(--soft);font-weight:500}
.langs{display:flex;flex-shrink:0}
.langs button{min-height:44px;width:44px;padding:0;background:none;color:var(--soft);font-size:15px}
.langs [aria-pressed=true]{color:var(--ink);text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:5px}
.sheet{border-radius:20px;background:#fff;margin-bottom:10px;overflow:hidden}
.stop{padding:18px 16px 14px}
.head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px}
.move{display:flex;gap:6px}
.move button{width:48px;min-height:44px;padding:0}
.move button:disabled{opacity:.3}
.move svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.address{margin-top:6px;font-size:23px;font-weight:700;line-height:1.22;letter-spacing:-.015em}
.who{margin-top:4px;font-size:18px}
.note{width:fit-content;max-width:100%;margin-top:10px;border-radius:16px 16px 16px 5px;padding:8px 13px;background:var(--ask)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
.link{display:inline-block;padding:11px 0;color:var(--soft);font-size:16px;text-underline-offset:3px}
ul{list-style:none;padding:0}
.goods{border-top:1px solid var(--line);margin-top:4px;padding-top:12px}
.goods li{padding:2px 0;font-size:18px}
.cash{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:14px 0 12px;border-top:1px solid var(--line);padding-top:12px}
.sum{font-size:32px;font-weight:800;letter-spacing:-.03em;line-height:1.1}
.ask{font-size:23px;font-weight:700;line-height:1.2;margin:16px 0 12px;border-top:1px solid var(--line);padding-top:16px}
.stack{display:grid;gap:8px}
.wait{border-radius:14px;padding:11px 14px;background:var(--wait);margin-top:12px}
.wait button{background:none;min-height:44px;width:auto;padding:0;text-decoration:underline;text-underline-offset:3px;font-size:16px}
.row{border-top:1px solid var(--line)}
.sheet>.row:first-child{border-top:0}
button.row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;border-radius:0;padding:14px 16px;background:none;text-align:left;font-weight:400;border-top:1px solid var(--line)}
button.row b:first-child{grid-column:1/-1}
button.row b{font-size:18px;line-height:1.25}
button.row .soft{font-size:16px}
.title{padding:22px 6px 8px}
.held{display:flex;align-items:baseline;justify-content:space-between;gap:4px 12px;flex-wrap:wrap;padding:16px}
.done{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:2px 12px;padding:12px 16px}
.done button{width:auto;min-height:44px;padding:0 14px;font-size:16px}
.bar{position:fixed;left:0;right:0;bottom:0;padding:12px 16px calc(12px + env(safe-area-inset-bottom));background:var(--wait);font-weight:600;text-align:center}
.made{padding-top:24px;text-align:center}
.nothing{padding:48px 20px;text-align:center}
.nothing h1{margin-bottom:8px}
`
