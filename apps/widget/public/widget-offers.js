(function(){var e=(e,t)=>`${String(Math.round(e)).replace(/\B(?=(\d{3})+$)/g,`\xA0`)}\u00a0${t===`ru`?`сум`:`so'm`}`,t=`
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
`,n={uz:`yanvar fevral mart aprel may iyun iyul avgust sentabr oktabr noyabr dekabr`.split(` `),ru:`января февраля марта апреля мая июня июля августа сентября октября ноября декабря`.split(` `),en:`January February March April May June July August September October November December`.split(` `)},r=(e,t)=>{let r=new Date(e-1+300*60*1e3),i=n[t][r.getUTCMonth()];return t===`uz`?`${r.getUTCDate()}-${i}`:`${r.getUTCDate()} ${i}`},i={uz:{close:`Yopish`,copy:`Nusxalash`,copied:`Nusxalandi`,useInChat:`Chatda ishlatish`,openChat:`Chatni ochish`,orderInChat:`Chatda buyurtma berish`,look:`Mahsulotni ko'rish`,message:`Savolingiz bormi?`,discount:`Buyurtmangizga chegirma`,wheel:`G'ildirakni aylantiring`,wheelText:`Telefon raqamingizni yozing va bir marta aylantiring.`,phone:`Telefon raqamingiz`,spin:`Aylantirish`,consent:`Raqamingiz do'konda qoladi. Sovg'a yoki buyurtma bo'yicha sizga qo'ng'iroq qilishlari mumkin.`,prize:`Sizga chiqdi`,ready:`Sovg'angiz saqlab qo'yildi`,noLuck:`Omad kelmadi`,noLuckText:`Bu safar sovg'a chiqmadi. Aylantirganingiz uchun rahmat.`,backToShop:`Do'konga qaytish`,gift:(e,t)=>`${e} raqamiga yozib qo'ydik. ${t}gacha buyurtma berganda shu raqamni ayting.`,once:`bir marta ishlaydi`,until:e=>`${e}gacha`,from:e=>`${e}dan boshlab`,problem:{phone:`Raqamni tekshiring: +998 90 123 45 67.`,already:`Bu taklifda bir marta aylantirish mumkin, siz aylantirgansiz.`,over:`Sovg'alar tugadi. Bu taklif yopildi.`,busy:`Hozir juda ko'p odam aylantiryapti. Birozdan keyin urinib ko'ring.`,failed:`Aloqa uzildi. Yana bir marta bosing, sovg'a yo'qolmaydi.`},codeMessage:e=>`Menda ${e} promokodi bor. Shu kod bilan buyurtma bermoqchiman.`},ru:{close:`Закрыть`,copy:`Скопировать`,copied:`Скопировано`,useInChat:`Применить в чате`,openChat:`Открыть чат`,orderInChat:`Заказать в чате`,look:`Посмотреть товар`,message:`Есть вопрос?`,discount:`Скидка на ваш заказ`,wheel:`Крутите колесо`,wheelText:`Оставьте номер телефона и крутите один раз.`,phone:`Ваш номер телефона`,spin:`Крутить`,consent:`Номер останется у магазина. Вам могут позвонить по поводу приза или заказа.`,prize:`Вам выпало`,ready:`Ваш приз сохранён`,noLuck:`Не повезло`,noLuckText:`В этот раз приз не выпал. Спасибо, что попробовали.`,backToShop:`Вернуться в магазин`,gift:(e,t)=>`Записали приз на номер ${e}. Назовите его при заказе до ${t}.`,once:`действует один раз`,until:e=>`до ${e}`,from:e=>`от ${e}`,problem:{phone:`Проверьте номер: +998 90 123 45 67.`,already:`Крутить можно один раз, и вы уже пробовали.`,over:`Призы закончились. Предложение закрыто.`,busy:`Сейчас слишком много желающих. Попробуйте чуть позже.`,failed:`Связь прервалась. Нажмите ещё раз, приз не пропадёт.`},codeMessage:e=>`У меня есть промокод ${e}. Хочу сделать заказ с ним.`},en:{close:`Close`,copy:`Copy`,copied:`Copied`,useInChat:`Use it in the chat`,openChat:`Open the chat`,orderInChat:`Order in chat`,look:`See the product`,message:`Do you have a question?`,discount:`A discount on your order`,wheel:`Spin the wheel`,wheelText:`Leave your phone number and spin once.`,phone:`Your phone number`,spin:`Spin`,consent:`The shop keeps your number. They may call you about your prize or your order.`,prize:`You got`,ready:`Your prize is saved`,noLuck:`No luck`,noLuckText:`No prize this time. Thank you for trying.`,backToShop:`Back to the shop`,gift:(e,t)=>`We wrote it down for ${e}. Say this number when you order, until ${t}.`,once:`works once`,until:e=>`until ${e}`,from:e=>`on orders from ${e}`,problem:{phone:`Check the number: +998 90 123 45 67.`,already:`One spin each, and you have already had yours.`,over:`The prizes have run out. This offer is closed.`,busy:`Too many people are spinning right now. Try again a little later.`,failed:`The connection dropped. Press again, your prize is safe.`},codeMessage:e=>`I have the promo code ${e}. I'd like to order with it.`}},a=(t,n)=>t.kind===`percent`?`−${t.value}%`:t.kind===`fixed`?`−${e(t.value??0,n)}`:t.kind===`gift`?t.text??``:i[n].noLuck,o=(t,n,a=!1)=>{let o=i[n];return[t.minOrder?o.from(e(t.minOrder,n)):null,t.endsAt?o.until(r(t.endsAt,n)):null,a?o.once:null].filter(Boolean).join(` · `)},s=(e,t,n)=>i[n].gift(e,r(t,n)),c=e=>{let t=e.replace(/\D/g,``);if(t.startsWith(`998998`)&&(t=t.slice(3)),!t.startsWith(`998`))return e.trim().startsWith(`+`)?`+${t.slice(0,15)}`:t.length<=9&&t?c(`998${t}`):t.slice(0,15);let n=t.slice(3,12);return[`+998`,n.slice(0,2),n.slice(2,5),n.slice(5,7),n.slice(7,9)].filter(Boolean).join(` `)},l=`http://www.w3.org/2000/svg`,u=98,d=86,f=54,p=5600,m=280,h=9,g=5,_=4,v=45,y=e=>e.length>=3?e:e.length===2?[...e,...e]:Array.from({length:4},()=>e[0]),b=e=>{let t=/^(−[\d\u00a0]+)\u00a0(\D+)$/.exec(e);if(t)return[t[1],t[2]];let n=[],r=Math.max(9,Math.ceil(e.length/3));for(let t of e.split(/\s+/)){let e=n[n.length-1];e!==void 0&&`${e} ${t}`.length<=r?n[n.length-1]=`${e} ${t}`:n.push(t)}return n.length>3?[...n.slice(0,2),`${n[2]}…`]:n},x=(e,t)=>{let n=e*Math.PI/180;return[(Math.cos(n)*t).toFixed(2),(Math.sin(n)*t).toFixed(2)]},S=e=>{let t=_*Math.exp(-4);return(1-Math.exp(-4*e)-t*e)/(1-Math.exp(-4)-t)},C=(e,t,{language:n,calm:r,onTick:i})=>{let o=y(t),s=360/o.length,c=(t,n)=>{let r=e.createElementNS(l,t);for(let[e,t]of Object.entries(n))r.setAttribute(e,t);return r},_=c(`svg`,{viewBox:`-100 -100 200 200`,class:`disc`,"aria-hidden":`true`}),C=0,w=(e,t)=>e.kind===`none`?`none`:o.length%2==1&&t===o.length-1?`third`:(C+=1,C%2?`paper`:`tint`),T=o.map((e,t)=>{let r=t*s,i=c(`g`,{class:`slice`,"data-tone":w(e,t)}),o=b(a(e,n)),l=e.kind===`fixed`,p=o.map((e,t)=>l&&t?.55:1),m=Math.max(...o.map((e,t)=>e.length*p[t])),h=Math.min(f/(m*.58),Math.tan(Math.min(s,100)*Math.PI/360)*66/o.length,19),g=c(`text`,{transform:`rotate(${r})`,"text-anchor":`end`}),v=-h*p.reduce((e,t)=>e+t,0)/2;return o.forEach((e,t)=>{let n=h*p[t];v+=n;let r=c(`tspan`,{x:String(d),y:(v-n*.18).toFixed(2),"font-size":n.toFixed(2)});r.textContent=e,g.append(r)}),i.append(c(`path`,{d:`M0 0L${x(r-s/2,u).join(` `)}A${u} ${u} 0 0 1 ${x(r+s/2,u).join(` `)}Z`}),g),_.append(i),i});o.forEach((e,t)=>{let[n,r]=x((t+.5)*s,93);_.append(c(`circle`,{class:`pin`,r:`1.5`,cx:n,cy:r}))}),_.append(c(`circle`,{class:`pin`,r:`9`}));let E=0,D=0,O=e=>{E=e,_.style.transform=`rotate(${e}deg)`};O(s*.32);let k=e.defaultView??window;return{element:_,spinTo:e=>{let t=o.flatMap((t,n)=>t.id===e?[n]:[]),n=t[Math.floor(Math.random()*t.length)]??0,a=-n*s+(Math.random()-.5)*s*.66,c=()=>T.forEach((e,t)=>e.toggleAttribute(`data-lost`,t!==n));if(t.length===0)return Promise.resolve();if(r)return O(a),c(),Promise.resolve();let l=E,u=l-h,d=((a-u)%360+360)%360+g*360,f=k.performance.now(),_=Math.floor((u+s/2)/s),y=0,b=u;return new Promise(e=>{let t=n=>{let r=Math.max(0,n-f);if(r<m){O(l-h*Math.sin(r/m*Math.PI/2)),D=k.requestAnimationFrame(t);return}let a=Math.min(1,(r-m)/p);O(u+d*S(a));let o=Math.floor((E+s/2)/s);o!==_&&(_=o,n-y>v&&(y=n,i(Math.min(1,(E-b)/14)))),b=E,a<1?D=k.requestAnimationFrame(t):(c(),e())};D=k.requestAnimationFrame(t)})},destroy:()=>k.cancelAnimationFrame(D)}},w=`#14131a`,T=`http://www.w3.org/2000/svg`,E=e=>{let t=/^#[\da-f]{6}$/i.test(e)?e:`#3b3a45`,[n,r,i]=[1,3,5].map(e=>parseInt(t.slice(e,e+2),16));return(.299*n+.587*r+.114*i)/255},D=(n,r,l)=>{let u=n.ownerDocument,d=u.defaultView??window,{language:f}=l,p=i[f],m=d.matchMedia?.(`(prefers-reduced-motion: reduce)`).matches??!1,h=E(l.color),g=(e,t,n=[])=>{let r=u.createElement(e);return r.className=t,r.append(...n.filter(e=>e!==null)),r},_=(e,t,n)=>{let r=g(`button`,e,[t]);return r.type=`button`,r.addEventListener(`click`,n),r},v=u.createElement(`style`);v.textContent=t;let y=r.kind===`wheel`&&!l.win,b=g(`div`,y?`layer wheel`:`layer card-layer`);b.lang=f,b.dataset.side=l.side,b.toggleAttribute(`data-calm`,m);for(let[e,t]of Object.entries({"--o":l.color,"--oi":h>.6?w:`#fff`,"--panel":h>.88?`#dcdce4`:l.color,"--none":h<.22?`color-mix(in srgb, var(--panel) 66%, #fff)`:`color-mix(in srgb, var(--panel) 34%, #000)`,"--point":h<.35?`#fff`:w,"--x":`${l.offsetX}px`,"--y":`${l.offsetY}px`}))b.style.setProperty(e,t);let x=null,S=l.win,D=!1,O=[],k=()=>{D||(D=!0,x?.destroy(),b.remove(),v.remove(),O.forEach(e=>e()))},A=()=>{if(m){k();return}b.classList.remove(`in`),b.inert=!0,d.setTimeout(k,180)},j=()=>{A(),l.onClose(S)},M=e=>{A(),l.onAct(e,S)},N=()=>{let e=_(`close`,``,j);e.setAttribute(`aria-label`,p.close);let t=u.createElementNS(T,`svg`);t.setAttribute(`viewBox`,`0 0 20 20`),t.setAttribute(`aria-hidden`,`true`);let n=u.createElementNS(T,`path`);return n.setAttribute(`d`,`M5 5l10 10M15 5L5 15`),t.append(n),e.append(t),e},P=(e,t)=>{let n=g(`h2`,e,[t]);return n.id=`offer-title`,n},F=(e,t)=>{let n=g(`section`,e,[...t,N()]);return n.setAttribute(`role`,`dialog`),n.setAttribute(`aria-labelledby`,`offer-title`),n.addEventListener(`keydown`,e=>{e.key===`Escape`&&(e.stopPropagation(),j())}),n},I=e=>{let t=g(`span`,`code-value`,[e]),n=g(`span`,`copy`,[p.copy]);n.setAttribute(`aria-live`,`polite`);let r=_(`code`,``,()=>{let r=()=>{n.textContent=p.copied,l.onCopy?.()},i=()=>d.getSelection()?.selectAllChildren(t);d.navigator.clipboard?d.navigator.clipboard.writeText(e).then(r,i):i()});return r.append(t,n),r},L=()=>{let t=S??r.code,n=!S&&r.text?g(`p`,`text`,[r.text]):null,i=(e,t)=>_(`main`,!S&&r.button||e,()=>M(t));if(t?.code){let e=o(t,f,!!S),s=g(`p`,`big`,[a(t,f)]);return s.toggleAttribute(`data-sum`,t.kind===`fixed`),F(`card discount`,[s,P(`title`,S?p.ready:r.title||p.discount),n,I(t.code),e?g(`p`,`small`,[e]):null,i(p.useInChat,`code`)])}if(r.kind===`product`&&r.product){let{product:t}=r,a=t.imageUrl?g(`img`,`photo`):null;return a&&(a.src=t.imageUrl,a.alt=``),F(`card product${a?` with-photo`:``}`,[a,g(`div`,`side`,[P(`title`,r.title||t.name),r.title?g(`p`,`text`,[t.name]):null,n,g(`p`,`price`,[e(t.price,f)]),i(p.orderInChat,`product`)])])}return F(`card message`,[P(`title`,r.title||p.message),n,i(r.product?p.look:p.openChat,r.product?`product`:r.question?`chat`:`open`)])},R=()=>{let e=g(`span`,`pointer`),t=null,n=0,r=0,i=()=>{n*=.8,e.style.transform=`rotate(${n.toFixed(2)}deg)`,r=n>.2?d.requestAnimationFrame(i):0};return O.push(()=>{d.cancelAnimationFrame(r),t?.close().catch(()=>{})}),{element:e,wake:()=>{let e=d.AudioContext;l.sound&&!m&&e&&(t??=new e)},tick:e=>{if(n=12+e*14,r||=d.requestAnimationFrame(i),t?.state===`running`){let e=t.currentTime,n=t.createOscillator(),r=t.createGain();n.type=`triangle`,n.frequency.setValueAtTime(1500,e),n.frequency.exponentialRampToValueAtTime(420,e+.03),r.gain.setValueAtTime(.035,e),r.gain.exponentialRampToValueAtTime(1e-4,e+.04),n.connect(r).connect(t.destination),n.start(e),n.stop(e+.045)}}}},z=(e,t)=>{let n=P(`title big`,a(e,f));return n.tabIndex=-1,n.toggleAttribute(`data-sum`,e.kind===`fixed`),n.toggleAttribute(`data-long`,n.textContent.length>12),{result:n,element:g(`div`,`result`,e.kind===`none`?[n,g(`p`,`text`,[p.noLuckText]),_(`main`,p.backToShop,j)]:e.code?[g(`p`,`label`,[p.prize]),n,I(e.code),g(`p`,`small`,[o(e,f,!0)]),_(`main`,p.useInChat,()=>M(`code`))]:[g(`p`,`label`,[p.prize]),n,g(`p`,`text`,[s(t,e.endsAt,f)]),_(`main`,p.openChat,()=>M(`open`))])}},B=()=>{let e=R(),t=C(u,r.slices??[],{language:f,calm:m,onTick:e.tick});x=t;let n=g(`input`,`field`);n.type=`tel`,n.name=`tel`,n.autocomplete=`tel`,n.inputMode=`tel`,n.value=`+998 `,n.id=`offer-phone`,n.setAttribute(`aria-describedby`,`offer-problem offer-consent`);let i=g(`label`,`label`,[p.phone]);i.htmlFor=n.id;let a=g(`p`,`problem`);a.id=`offer-problem`,a.setAttribute(`role`,`alert`);let o=g(`p`,`small`,[p.consent]);o.id=`offer-consent`;let s=g(`button`,`main`,[r.button||p.spin]);s.type=`submit`;let h=g(`form`,`form`,[i,n,a,s,o]);h.noValidate=!0;let _=e=>{a.textContent=p.problem[e],e===`phone`&&(n.setAttribute(`aria-invalid`,`true`),n.focus())};n.addEventListener(`input`,()=>{a.textContent=``,n.removeAttribute(`aria-invalid`),n.selectionStart===n.value.length&&(n.value=c(n.value))});let v=g(`div`,`body`,[g(`div`,`words`,[P(`title`,r.title||p.wheel),g(`p`,`text`,[r.text||p.wheelText])]),h]);h.addEventListener(`submit`,r=>{if(r.preventDefault(),h.hasAttribute(`data-busy`))return;let i=c(n.value),a=i.replace(/\D/g,``);if(a.startsWith(`998`)?a.length!==12:a.length<10){_(`phone`);return}let o=e=>{h.toggleAttribute(`data-busy`,e),s.setAttribute(`aria-disabled`,String(e)),n.readOnly=e};e.wake(),n.value=i,o(!0),l.onSpin(i).catch(()=>({status:`failed`})).then(async e=>{if(!D){if(e.status!==`won`){o(!1),_(e.status);return}if(S=e.win,await t.spinTo(e.win.prizeId),!D){let{result:t,element:n}=z(e.win,i);v.replaceChildren(n),t.focus({preventScroll:!0})}}})});let y=F(`sheet`,[g(`div`,`stage`,[t.element,e.element]),v]);if(y.setAttribute(`aria-modal`,`true`),y.tabIndex=-1,y.addEventListener(`keydown`,e=>{if(e.key!==`Tab`)return;let t=Array.from(y.querySelectorAll(`button, input`)),n=y.getRootNode().activeElement,[r,i]=[t[0],t[t.length-1]];(n===(e.shiftKey?r:i)||!t.includes(n))&&(e.preventDefault(),(e.shiftKey?i:r)?.focus())}),l.isInstant)return y;let b=u.activeElement;return O.push(()=>b?.focus?.({preventScroll:!0})),d.requestAnimationFrame(()=>{d.matchMedia?.(`(hover: hover)`).matches?(n.focus({preventScroll:!0}),n.setSelectionRange(n.value.length,n.value.length)):y.focus({preventScroll:!0})}),y};if(y){let e=g(`div`,`scrim`);e.addEventListener(`click`,j),b.append(e,B())}else b.append(L());return l.isInstant&&b.classList.add(`in`),n.append(v,b),d.requestAnimationFrame(()=>d.requestAnimationFrame(()=>b.classList.add(`in`))),{leave:A,destroy:k}},O=1440*60*1e3,k=1800*1e3,A=500,j=30,M=365,N=1500,P=3e3,F=3e3,I=8e3,L=1.4,R=.7,z=4e3,B=2e4;document.currentScript?.onOffersReady?.(e=>{let t=[],n=`en`,r=null,i=null,a=0,o=location.href,s=0,c=0,l=null,u=new Map,d=(()=>{let t={visits:0,at:0,shown:0,quiet:{}};try{return{...t,...JSON.parse(localStorage.getItem(e.storageKey)??`{}`)}}catch{return t}})(),f=t=>{d={...d,...t,at:Date.now()};try{localStorage.setItem(e.storageKey,JSON.stringify(d))}catch{}},p=(e,t)=>f({quiet:{...d.quiet,[e]:Math.max(d.quiet[e]??0,Date.now()+t*O)}});f(Date.now()-d.at>k?{visits:d.visits+1}:{});let m=()=>{clearTimeout(c),l&&=(e.post(`offer-note`,l),null)},h=(e,t)=>{l?.offerId!==e&&(m(),l={offerId:e}),l[t]=!0,clearTimeout(c),c=window.setTimeout(m,t===`seen`?z:0)},g=()=>{r=null,e.setVisible(!1);let t=i;i=null,setTimeout(()=>t?.remove(),250)},_=(t,a)=>{let o=!1,s=()=>{!o&&!a&&(o=!0,h(t.id,`taken`))};i=document.createElement(`div`),i.style.all=`initial`,document.body.appendChild(i),e.setVisible(!0),a||(f({shown:d.visits}),h(t.id,`seen`)),r=D(i.attachShadow({mode:`open`}),t,{...e.place(),language:n,win:a,onAct:(n,r)=>{s(),r?f({win:void 0}):p(t.id,j),g(),e.post(`offer-open`,{offerId:t.id,action:n}),e.openChat()},onCopy:()=>{s(),!a&&t.kind!==`wheel`&&p(t.id,j)},onClose:e=>{if(g(),a){f({win:void 0});return}!e&&!o&&(h(t.id,`closed`),p(t.id,t.quietDays))},onSpin:n=>new Promise(r=>{let i=`${Date.now()}-${u.size}`,a=e=>{clearTimeout(o),u.delete(i),e.status===`won`?(s(),p(t.id,M),e.win.code&&f({win:{...e.win,offerId:t.id}})):e.status===`already`&&p(t.id,M),r(e)},o=setTimeout(()=>a({status:`failed`}),B);u.set(i,a),e.post(`offer-spin`,{offerId:t.id,phone:n,requestId:i})})})},v=e=>{let t=e.toLowerCase(),n=location.href.toLowerCase();try{return n.includes(t)||decodeURI(n).includes(t)}catch{return n.includes(t)}},y=(e,t)=>{switch(e.when){case`seconds`:return a>=(e.seconds??10)*1e3;case`scroll`:return s>=R;case`leaving`:return t;case`return`:return d.visits>1&&a>=P}},b=(n=!1)=>{if(r||document.hidden||e.isChatInUse())return;let i=Date.now(),{win:o}=d;if(o){!o.code||(o.endsAt??0)<=i?f({win:void 0}):a>=N&&_({id:o.offerId,kind:`wheel`},o);return}if(d.shown===d.visits)return;let s=t.find(e=>(d.quiet[e.id]??0)<=i&&(e.startsAt??0)<=i&&i<(e.endsAt??1/0)&&(!e.newOnly||d.visits===1)&&(!e.page||v(e.page))&&y(e,n));s&&_(s)},x=()=>{location.href!==o&&(o=location.href,a=0,s=0),document.hidden||(a+=A,Date.now()-d.at>6e4&&f({}),b())},S=e=>{!e.relatedTarget&&e.clientY<=0&&a>=F&&b(!0)},C={y:scrollY,at:0,last:scrollY},w=()=>{let e=scrollY,t=Date.now(),n=document.documentElement.scrollHeight-innerHeight;if(n>innerHeight/2&&(s=Math.max(s,e/n)),e>=C.last||t-C.at>1200){C={y:e,at:t,last:e};return}C.last=e;let r=C.y-e;a>=I&&r>innerHeight*.45&&r/Math.max(1,t-C.at)>L&&!matchMedia(`(hover: hover)`).matches&&b(!0)},T=window.setInterval(x,A);return document.addEventListener(`mouseout`,S),addEventListener(`scroll`,w,{passive:!0}),addEventListener(`pagehide`,m),{receive:(e,r)=>{if(e===`site-offers`){let e=r;t=e.offers,n=e.language}else if(e===`offer-spin-result`){let e=r;u.get(e.requestId)?.(e.result)}},chatOpened:()=>{if(r){let{leave:e}=r;g(),e()}},destroy:()=>{clearInterval(T),document.removeEventListener(`mouseout`,S),removeEventListener(`scroll`,w),removeEventListener(`pagehide`,m),m(),r?.destroy(),i?.remove()}}})})();