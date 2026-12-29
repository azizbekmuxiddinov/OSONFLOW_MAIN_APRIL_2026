(function(){var e=e=>{let t=e.trim().replace(`#`,``),n=t.length===3?[...t].map(e=>e+e).join(``):t,r=/^[\da-f]{6}/i.test(n)?parseInt(n.slice(0,6),16):0;return[(r>>16&255)/255,(r>>8&255)/255,(r&255)/255]},t=([e,t,n])=>{let r=Math.max(e,t,n),i=Math.min(e,t,n),a=(r+i)/2,o=r-i;return o?[(r===e?((t-n)/o+6)%6:r===t?(n-e)/o+2:(e-t)/o+4)*60,o/(1-Math.abs(2*a-1)),a]:[0,0,a]},n=(e,t,n)=>{let r=(e%360+360)%360,i=t*Math.min(n,1-n),a=e=>{let t=(e+r/30)%12;return n-i*Math.max(-1,Math.min(t-3,9-t,1))};return[a(0),a(8),a(4)]},r=r=>{let[i,a,o]=t(e(r));if(a<.12)return[n(i,a,.05),n(i,a,.34),n(i,a,.72),n(i,a,.96)];let s=Math.max(.7,a),c=i<60||i>330?26:i<190?-76:i<235?-28:72;return[n(i-c*.12,s,.13),n(i,s,Math.min(.56,Math.max(.44,o))),n(i+c,Math.min(.95,s),.76),n(i+c*1.35,.9,.92)]},i=e=>`rgb(${e.map(e=>Math.round(e*255)).join(` `)})`,a=e=>{let[t,n,a,o]=r(e).map(i);return[`radial-gradient(circle at 66% 46%, ${o}, transparent 34%)`,`radial-gradient(circle at 28% 20%, ${a}, transparent 46%)`,`radial-gradient(circle at 24% 66%, ${t}, transparent 40%)`,`radial-gradient(circle at 80% 92%, ${t}, transparent 34%)`,n].join(`, `)},o=20,s=.026,c=`attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`,l=`
#define RINGS ${o}
precision highp float;
uniform vec2 size;
uniform float time, level, tone, air, slip, grain;
uniform float said[RINGS];
uniform vec3 shadow, body, glow, light;

float hash(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
float fold(vec2 p){
  return noise(p)*.66+noise(p*1.9+7.3)*.26+noise(p*3.6-2.1)*.08;
}
void main(){
  vec2 p=(gl_FragCoord.xy*2.-size)/min(size.x,size.y);
  float r=length(p);
  float rim=smoothstep(.76,1.,r);
  // Glass: the middle is magnified and the edge drags what lies behind it.
  vec2 dir=p/max(r,.001);
  vec2 q=p*(.6+.16*r*r)+dir*rim*rim*.5+vec2(-dir.y,dir.x)*rim*rim*.22;
  // What was just said, travelling through the paint: each word is a swell
  // that starts at a wandering point and reaches the glass a moment later. Its
  // front is bent, or it would look like a target.
  vec2 mouth=vec2(cos(time*.5),sin(time*.37))*.3;
  vec2 from=p-mouth;
  vec2 bend=vec2(fold(p*1.5+time*.3),fold(p*1.5+4.7-time*.26))-.5;
  from+=bend*.95;
  float far=length(from);
  float swell=0.,ahead=0.,at=min(far*.8,1.)*float(RINGS-6)+slip;
  for(int i=0;i<RINGS;i++){
    float away=float(i);
    swell+=said[i]*max(0.,1.-abs(at-away)*.3)*.3;
    ahead+=said[i]*max(0.,1.-abs(at+3.-away)*.3)*.3;
  }
  float reach=smoothstep(0.,.4,far)*(1.-rim);
  q-=from/max(far,.001)*(swell-ahead)*.62*reach;
  q+=bend*swell*.5;
  q*=1.-level*.14;
  q+=(vec2(noise(q*7.+time*1.7),noise(q*7.+9.-time*1.5))-.5)*air*level*.2;
  float t=time;
  vec2 a=vec2(fold(q*.95+vec2(0.,t*.22)),fold(q*.95+vec2(5.2,1.3-t*.19)));
  vec2 b=vec2(fold(q*.9+a*(1.35+level*.5)+vec2(1.7-t*.13,9.2)),
              fold(q*.9+a*(1.35+level*.5)+vec2(8.3,2.8+t*.16)));
  float f=fold(q*.9+b*(1.5+level*.6)+t*.05);
  // From dark to light always by way of the brand colour, or they make mud.
  float mood=tone*level;
  float dark=smoothstep(.42,.86,b.y*.95+(1.-f)*.24-mood*.2);
  float pale=smoothstep(.3,.98,f+(b.x-.5)*.6+swell*.1+mood*.14);
  float lit=smoothstep(.42,.92,b.x*.7+a.y*.42+swell*.12+mood*.2);
  vec3 c=mix(body,shadow,dark*.95);
  c=mix(c,body,smoothstep(0.,.45,max(pale,lit)));
  c=mix(c,glow,smoothstep(.18,.92,max(pale,lit)));
  c=mix(c,light,smoothstep(.3,.95,lit)*.95);
  // The rim: a dark streak on one side, a caught light on the other.
  float turn=fold(dir*1.15+vec2(t*.12,3.1));
  float thin=rim*rim*rim;
  float shade=thin*smoothstep(.44,.7,turn);
  c=mix(c,body,min(1.,shade*2.));
  c=mix(c,shadow,shade*.85);
  c=mix(c,light,thin*smoothstep(.5,.3,turn)*.5);
  c+=(hash(gl_FragCoord.xy+17.)-.5)*grain;
  float px=2./min(size.x,size.y);
  float alpha=1.-smoothstep(1.-px*1.5,1.,r);
  gl_FragColor=vec4(clamp(c,0.,1.)*alpha,alpha);
}`,u=(e,t,n)=>{let i=e.getContext(`webgl`,{antialias:!1,depth:!1});if(!i)return null;let a=i.createProgram();for(let[e,t]of[[i.VERTEX_SHADER,c],[i.FRAGMENT_SHADER,l]]){let n=i.createShader(e);if(!n)return null;i.shaderSource(n,t),i.compileShader(n),i.attachShader(a,n)}if(i.linkProgram(a),!i.getProgramParameter(a,i.LINK_STATUS))return null;i.useProgram(a),i.bindBuffer(i.ARRAY_BUFFER,i.createBuffer()),i.bufferData(i.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),i.STATIC_DRAW);let u=i.getAttribLocation(a,`a`);i.enableVertexAttribArray(u),i.vertexAttribPointer(u,2,i.FLOAT,!1,0,0);let d=e=>i.getUniformLocation(a,e),f=matchMedia(`(prefers-reduced-motion: reduce)`),ee=2.4,p=0,te=0,ne=0,m=0,h=null,g=new Float32Array(o),_=0,v=0,y=!0,b=()=>{i.uniform1f(d(`time`),ee),i.uniform1f(d(`level`),p),i.uniform1f(d(`tone`),te),i.uniform1f(d(`air`),ne),i.uniform1f(d(`slip`),m),i.uniform1fv(d(`said`),g),i.drawArrays(i.TRIANGLES,0,3)},re=e=>{let t=Math.min(.05,(e-_)/1e3);_=e;let r=h?.(),i=(e,n,r)=>e+(n-e)*Math.min(1,t*r),a=r?.level??0;for(p=i(p,a,a>p?19:8),te=i(te,r?.tone??0,10),ne=i(ne,r?.air??0,14),m-=t/s;m<0;)g.copyWithin(1,0),g[0]=p,m+=1;g[0]=p,ee+=t*(.45+p*2.4),n?.(p),b(),v=requestAnimationFrame(re)},x=()=>{cancelAnimationFrame(v),v=0,f.matches?b():y&&(_=performance.now(),v=requestAnimationFrame(re))},ie=e=>{let[t,n,a,o]=r(e);i.uniform3fv(d(`shadow`),t),i.uniform3fv(d(`body`),n),i.uniform3fv(d(`glow`),a),i.uniform3fv(d(`light`),o),v||b()},S=()=>{let t=Math.max(1,Math.round(e.clientWidth*Math.min(2,devicePixelRatio||1)));e.width!==t&&(e.width=e.height=t),i.viewport(0,0,t,t),i.uniform2f(d(`size`),t,t),i.uniform1f(d(`grain`),t<160?.05:.12),v||b()};ie(t),S();let C=new ResizeObserver(S);C.observe(e);let ae=new IntersectionObserver(([e])=>{y=e?.isIntersecting??!0,x()});ae.observe(e),f.addEventListener(`change`,x);let w=()=>{cancelAnimationFrame(v),e.style.visibility=`hidden`};return e.addEventListener(`webglcontextlost`,w),x(),{listen:e=>{h=e},setBrand:ie,destroy:()=>{cancelAnimationFrame(v),C.disconnect(),ae.disconnect(),f.removeEventListener(`change`,x),e.removeEventListener(`webglcontextlost`,w)}}},d={WIDGET_URL:`https://widget.osonflow.uz`,DEFAULT_ORG_ID:`org_3Dhb76QSczUyE7dErBZuY9k65wC`,DEFAULT_POSITION:`bottom-right`},f=`<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
</svg>`,ee=`<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"></path>
  <path d="M5 3v4"></path>
  <path d="M3 5h4"></path>
</svg>`,p=`<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="10"></circle>
  <path d="M9.09 9a3 3 0 1 1 5.83 1c0 2-3 3-3 3"></path>
  <path d="M12 17h.01"></path>
</svg>`,te=`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round">
  <path d="m6 9 6 6 6-6"></path>
</svg>`,ne=`<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <line x1="18" y1="6" x2="6" y2="18"></line>
  <line x1="6" y1="6" x2="18" y2="18"></line>
</svg>`,m=(e,t,n)=>{let r=document.createElement(`script`);r.src=e,r.async=!0,t&&(r.nonce=t),r.onOffersReady=n,r.onload=r.onerror=()=>r.remove(),document.head.appendChild(r)},h=20,g=48,_=40,v=76,y=160,b=300,re=`echo-widget-auto-opened`,x=8,ie=18,S=180,C=34,ae=18,w=8,oe=4,se=296,ce=900,le=`echo-widget-teaser-dismissed`,ue=3,de=40,fe=[`none`,`pulse`,`bounce`,`wiggle`,`glow`],pe=380,me=640,he={min:340,max:560},ge={min:520,max:880},_e=470,ve=`translate3d(0, 26px, 0) scale(0.975)`,ye=`translate3d(0, 0, 0) scale(1)`,be=360,xe=220,Se=`cubic-bezier(0.16, 1, 0.3, 1)`,Ce=`cubic-bezier(0.4, 0, 1, 1)`,we=`blur(10px)`,Te=`blur(0px)`,Ee=`30px`,De=`echo-widget-launcher-styles`,Oe=`(prefers-reduced-motion: reduce)`,ke=`Talk with us`,Ae=`/sounds/notification.mp3`,je=`/widget-offers.js`;(function(){let e=null,t=null,n=null,r=null,i=null,o=null,s=!1,c=null,l=null,T=null,E=!1,D=!1,O=!1,Me=null,k=!1,Ne=!1,A=null,j=0,M=!1,N=null,P=!1,Pe=``,Fe=``,F=null,I=!1,L=!1,Ie=null,Le,R={launcherColor:`#6366f1`,launcherLabel:`Chat with us`,voiceLauncherLabel:ke,launcherIcon:`chat`,launcherIconUrl:``,launcherPromptEnabled:!1,launcherPromptText:`Need help? Talk with us`,launcherPromptDelaySeconds:5,launcherQuickReplies:[],launcherAttention:`none`,launcherBadgeEnabled:!1,animation:`slide-up`},z={"slide-up":{closedTransform:`translate3d(0, 18px, 0) scale(0.98)`,openTransform:`translate3d(0, 0, 0) scale(1)`,duration:260,easing:`cubic-bezier(0.16, 1, 0.3, 1)`},scale:{closedTransform:`translate3d(0, 8px, 0) scale(0.92)`,openTransform:`translate3d(0, 0, 0) scale(1)`,duration:240,easing:`cubic-bezier(0.2, 0.8, 0.2, 1)`},fade:{closedTransform:`translate3d(0, 0, 0) scale(1)`,openTransform:`translate3d(0, 0, 0) scale(1)`,duration:200,easing:`ease`},pop:{closedTransform:`translate3d(0, 20px, 0) scale(0.86)`,openTransform:`translate3d(0, 0, 0) scale(1)`,duration:320,easing:`cubic-bezier(0.18, 1.35, 0.32, 1)`}},B=null,V=null,H=d.DEFAULT_POSITION,U=h,W=h,G=g,Re=pe,ze=me,Be=!1,Ve=0,He=`session`,K=null,Ue=!1,We=!0,q=(e,t,n)=>Math.round(Math.max(t,Math.min(n,e))),Ge=()=>W*2,Ke=()=>W+G+x,qe=()=>W+Ke(),Je=()=>{let e=H===`bottom-right`?`right`:`left`,n=H===`bottom-right`?`left`:`right`;r&&(r.style[e]=`${U}px`,r.style[n]=``,r.style.bottom=`${W}px`),t&&(t.style[e]=`${U}px`,t.style[n]=``,t.style.transformOrigin=H===`bottom-right`?`bottom right`:`bottom left`),T&&(T.style[e]=`${U}px`,T.style[n]=``,T.style.bottom=`${W+G+w}px`,T.style.textAlign=H===`bottom-right`?`right`:`left`),Yt(),Y()},Ye=()=>{if(He===`always`)return null;try{return He===`visitor`?window.localStorage:window.sessionStorage}catch{return null}},Xe=()=>`${re}:${B??`default`}`,Ze=()=>{let e=Ye();if(!e)return!1;try{return e.getItem(Xe())===`1`}catch{return!1}},Qe=()=>{let e=Ye();if(e)try{e.setItem(Xe(),`1`)}catch{}},$e=()=>{K!==null&&(window.clearTimeout(K),K=null)},et=()=>{!Be||Ue||s||Ze()||(Ue=!0,K=window.setTimeout(()=>{K=null,!(s||L)&&(Qe(),$())},Ve*1e3))},tt=e=>{switch(e){case`sparkles`:return ee;case`question`:return p;default:return f}},nt=e=>e===`sparkles`||e===`question`||e===`chat`?e:`chat`,rt=e=>e===`slide-up`||e===`scale`||e===`fade`||e===`pop`?e:`slide-up`,it=e=>{if(!/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(e))return null;if(e.length===4){let[t,n,r,i]=e;return`${t}${n}${n}${r}${r}${i}${i}`}return e},at=e=>{let t=e.trim();if(!t||/[()"'\\\s;<>]/.test(t))return``;if(/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(t))return t;try{let e=new URL(t,window.location.href).protocol;return e===`http:`||e===`https:`?t:``}catch{return``}},ot=e=>{let t=it(e);if(!t)return`#ffffff`;let n=parseInt(t.slice(1,3),16),r=parseInt(t.slice(3,5),16),i=parseInt(t.slice(5,7),16);return(.299*n+.587*r+.114*i)/255>.6?`#111111`:`#ffffff`},st=e=>{let t=it(e);return t?`rgba(${parseInt(t.slice(1,3),16)}, ${parseInt(t.slice(3,5),16)}, ${parseInt(t.slice(5,7),16)}, 0.35)`:`rgba(99, 102, 241, 0.35)`},ct=e=>e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`).replace(/'/g,`&#039;`),lt=e=>Number.isNaN(e)?5:Math.max(0,Math.min(120,e)),ut=()=>{l!==null&&(window.clearTimeout(l),l=null),N!==null&&(window.clearTimeout(N),N=null)},dt=e=>fe.includes(e)?e:`none`,ft=e=>{if(!Array.isArray(e))return[];let t=e.filter(e=>typeof e==`string`).map(e=>e.trim().slice(0,de)).filter(Boolean);return[...new Set(t)].slice(0,ue)},pt=()=>`${le}:${B??`default`}`,mt=()=>{try{return window.sessionStorage.getItem(pt())===`1`}catch{return!1}},ht=()=>{try{window.sessionStorage.setItem(pt(),`1`)}catch{}},gt=()=>{T&&(T.style.cssText=`
      position: fixed;
      ${H===`bottom-right`?`right: ${U}px;`:`left: ${U}px;`}
      bottom: ${W+G+w+oe}px;
      width: min(${se}px, calc(100vw - ${U*2}px));
      z-index: 999999;
      --echo-accent: ${R.launcherColor};
      --echo-accent-ink: ${ot(R.launcherColor)};
      transform-origin: ${H===`bottom-right`?`bottom right`:`bottom left`};
      display: ${M?`block`:`none`};
    `,T.dataset.side=H===`bottom-right`?`right`:`left`)},_t=()=>{E=!0,ht(),bt()},vt=t=>{$(),e?.contentWindow?.postMessage({type:`start-chat`,payload:{message:t}},new URL(d.WIDGET_URL).origin)},yt=e=>{if(!T)return;let t=document.createElement(`div`);t.className=`echo-teaser`,e&&t.classList.add(`is-typing`);let n=document.createElement(`button`);n.type=`button`,n.className=`echo-teaser__close`,n.setAttribute(`aria-label`,`Dismiss`),n.innerHTML=ne,n.addEventListener(`click`,e=>{e.stopPropagation(),_t()});let r=document.createElement(`div`);r.className=`echo-teaser__header`;let i=document.createElement(`span`);i.className=`echo-teaser__avatar`;let a=at(Fe);if(a){let e=document.createElement(`img`);e.src=a,e.alt=``,i.appendChild(e)}else i.textContent=(Pe.trim()[0]??``).toUpperCase();let o=document.createElement(`span`);o.className=`echo-teaser__name`,o.textContent=Pe.trim();let s=document.createElement(`span`);s.className=`echo-teaser__status`,s.setAttribute(`aria-hidden`,`true`),r.append(i,o,s);let c=document.createElement(`button`);c.type=`button`,c.className=`echo-teaser__message`,c.addEventListener(`click`,()=>$());let l=document.createElement(`span`);l.className=`echo-teaser__typing`,l.setAttribute(`aria-hidden`,`true`),l.append(document.createElement(`i`),document.createElement(`i`),document.createElement(`i`));let u=document.createElement(`span`);if(u.className=`echo-teaser__text`,u.textContent=R.launcherPromptText.trim(),c.append(l,u),t.append(n,r,c),R.launcherQuickReplies.length>0){let e=document.createElement(`div`);e.className=`echo-teaser__replies`,R.launcherQuickReplies.forEach((t,n)=>{let r=document.createElement(`button`);r.type=`button`,r.className=`echo-teaser__chip`,r.style.setProperty(`--echo-chip-index`,String(n)),r.textContent=t,r.addEventListener(`click`,()=>vt(t)),e.appendChild(r)}),t.appendChild(e)}T.replaceChildren(t)},bt=()=>{ut(),M=!1,J(),T&&(T.classList.remove(`is-visible`),T.style.display=`none`)},xt=()=>{if(!T||!R.launcherPromptText.trim())return;let e=!Wt();M=!0,yt(e),gt(),J(),window.requestAnimationFrame(()=>{T?.classList.add(`is-visible`)}),e&&(N=window.setTimeout(()=>{N=null,T?.querySelector(`.echo-teaser`)?.classList.remove(`is-typing`)},ce))},St=()=>{let e=!s||!O;return R.launcherPromptEnabled&&!E&&!L&&!s&&!O&&D&&!!r&&e},Ct=()=>{if(!St()){bt();return}if(M){yt(!1),gt();return}if(l!==null)return;let e=lt(R.launcherPromptDelaySeconds)*1e3;l=window.setTimeout(()=>{l=null,St()&&xt()},e)};function J(){if(!r)return;let e=j>0;if(!(!s&&!O&&(e||R.launcherBadgeEnabled&&M))){A?.remove();return}A||(A=document.createElement(`span`),A.className=`echo-widget-badge`,A.setAttribute(`aria-hidden`,`true`));let t=e?j>9?`9+`:String(j):`1`;A.textContent!==t&&(A.textContent=t,A.style.animation=`none`,A.offsetWidth,A.style.animation=``);let n=G*(1-Math.SQRT1_2)*.5;A.style.top=`${Math.round(n-9)}px`,A.style.right=`${Math.round(n-9)}px`,A.parentElement!==r&&r.appendChild(A)}function wt(){e?.contentWindow?.postMessage({type:`host-visibility`,payload:{open:s}},new URL(d.WIDGET_URL).origin)}function Tt(){if(!r)return;for(let e of fe)r.classList.remove(`echo-widget-attn--${e}`);let e=R.launcherAttention;e===`none`||s||O||P||(r.style.setProperty(`--echo-launcher-glow`,st(R.launcherColor)),r.classList.add(`echo-widget-attn--${e}`))}let Et=e=>`<img src="${ct(e)}" alt="Launcher" style="width: ${G}px; height: ${G}px; border-radius: 50%; object-fit: cover; display: block;" />`,Dt=()=>`<span class="echo-widget-voice-orb" aria-hidden="true"></span>`,Ot=()=>{let e=r?.querySelector(`.echo-widget-voice-orb`);if(!e)return;let t=R.launcherColor;if(e.style.background=a(t),!o){o=document.createElement(`canvas`),e.appendChild(o),i=u(o,t);return}e.appendChild(o),i?.setBrand(t)},kt=()=>{if(document.getElementById(De))return;let e=document.createElement(`style`);e.id=De,e.textContent=`
      #echo-widget-button.echo-widget-button--voice {
        isolation: isolate;
        overflow: hidden;
        contain: paint;
      }

      #echo-widget-button.echo-widget-button--voice > * {
        position: relative;
        z-index: 1;
      }

      .echo-widget-voice-label {
        position: relative;
        display: inline-flex;
        align-items: center;
        white-space: nowrap;
        line-height: 1;
        letter-spacing: -0.01em;
      }

      .echo-widget-voice-orb {
        display: block;
        width: ${C}px;
        height: ${C}px;
        flex: 0 0 ${C}px;
        overflow: hidden;
        border-radius: 50%;
        transition: transform 300ms cubic-bezier(0.22, 1, 0.36, 1);
      }

      .echo-widget-voice-orb canvas {
        display: block;
        width: 100%;
        height: 100%;
      }

      #echo-widget-button.echo-widget-button--voice:hover .echo-widget-voice-orb {
        transform: scale(1.06);
      }

      /* ── attention motions ───────────────────────────────────────────────
         Each plays in the first part of a long cycle and then rests, so the
         launcher catches the eye without fidgeting. Bounce and wiggle use the
         standalone translate/rotate properties, which compose with the
         transform the hover scale writes instead of fighting it. */

      @keyframes echo-widget-attn-pulse {
        0% { box-shadow: 0 0 0 0 var(--echo-launcher-glow); opacity: 1; }
        38%, 100% { box-shadow: 0 0 0 16px transparent; opacity: 0; }
      }

      @keyframes echo-widget-attn-bounce {
        0%, 20%, 100% { translate: 0 0; }
        6% { translate: 0 -10px; }
        11% { translate: 0 0; }
        15% { translate: 0 -4px; }
      }

      @keyframes echo-widget-attn-wiggle {
        0%, 18%, 100% { rotate: 0deg; }
        3% { rotate: -14deg; }
        6% { rotate: 12deg; }
        9% { rotate: -8deg; }
        12% { rotate: 5deg; }
        15% { rotate: -2deg; }
      }

      @keyframes echo-widget-attn-glow {
        0%, 100% { filter: drop-shadow(0 0 0 transparent); }
        20% { filter: drop-shadow(0 0 14px var(--echo-launcher-glow)) brightness(1.08); }
        40% { filter: drop-shadow(0 0 0 transparent); }
      }

      #echo-widget-button.echo-widget-attn--pulse::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
        animation: echo-widget-attn-pulse 2.6s cubic-bezier(0.16, 1, 0.3, 1) infinite;
      }

      #echo-widget-button.echo-widget-attn--bounce {
        animation: echo-widget-attn-bounce 5s cubic-bezier(0.3, 0, 0.3, 1) 1.2s infinite;
      }

      #echo-widget-button.echo-widget-attn--wiggle {
        animation: echo-widget-attn-wiggle 6s ease-in-out 1.2s infinite;
      }

      #echo-widget-button.echo-widget-attn--glow {
        animation: echo-widget-attn-glow 3.2s ease-in-out infinite;
      }

      /* ── unread badge ──────────────────────────────────────────────────── */

      @keyframes echo-widget-badge-in {
        0% { transform: scale(0); }
        60% { transform: scale(1.18); }
        100% { transform: scale(1); }
      }

      #echo-widget-button .echo-widget-badge {
        position: absolute;
        z-index: 2;
        display: grid;
        place-items: center;
        min-width: 18px;
        height: 18px;
        padding: 0 5px;
        box-sizing: border-box;
        border-radius: 999px;
        background: #ef4444;
        color: #fff;
        font: 700 11px/1 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        box-shadow: 0 0 0 2px #fff, 0 4px 10px rgba(239, 68, 68, 0.45);
        pointer-events: none;
        animation: echo-widget-badge-in 420ms cubic-bezier(0.18, 1.35, 0.32, 1) both;
      }

      /* ── invitation card ───────────────────────────────────────────────── */

      #echo-widget-launcher-prompt button {
        all: unset;
        box-sizing: border-box;
        cursor: pointer;
      }

      #echo-widget-launcher-prompt {
        opacity: 0;
        transform: translate3d(0, 12px, 0) scale(0.92);
        transition:
          opacity 260ms cubic-bezier(0.16, 1, 0.3, 1),
          transform 420ms cubic-bezier(0.18, 1.25, 0.32, 1);
      }

      #echo-widget-launcher-prompt.is-visible {
        opacity: 1;
        transform: none;
      }

      #echo-widget-launcher-prompt .echo-teaser {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 12px 14px 14px;
        border-radius: 18px;
        background: rgba(255, 255, 255, 0.97);
        color: #0f172a;
        box-shadow:
          0 0 0 1px rgba(15, 23, 42, 0.06),
          0 24px 48px -24px rgba(15, 23, 42, 0.45),
          0 8px 18px -12px rgba(15, 23, 42, 0.25);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      #echo-widget-launcher-prompt[data-side="right"] .echo-teaser {
        border-bottom-right-radius: 6px;
      }

      #echo-widget-launcher-prompt[data-side="left"] .echo-teaser {
        border-bottom-left-radius: 6px;
      }

      #echo-widget-launcher-prompt .echo-teaser__close {
        position: absolute;
        top: -9px;
        right: -9px;
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        border-radius: 999px;
        background: #fff;
        color: #475569;
        box-shadow: 0 0 0 1px rgba(15, 23, 42, 0.08), 0 6px 14px -6px rgba(15, 23, 42, 0.4);
        opacity: 0;
        transform: scale(0.8);
        transition: opacity 160ms ease, transform 160ms ease, color 160ms ease;
      }

      #echo-widget-launcher-prompt[data-side="left"] .echo-teaser__close {
        right: auto;
        left: -9px;
      }

      #echo-widget-launcher-prompt .echo-teaser__close svg {
        width: 12px;
        height: 12px;
      }

      #echo-widget-launcher-prompt .echo-teaser:hover .echo-teaser__close,
      #echo-widget-launcher-prompt .echo-teaser__close:focus-visible {
        opacity: 1;
        transform: scale(1);
      }

      #echo-widget-launcher-prompt .echo-teaser__close:hover {
        color: #0f172a;
      }

      /* Touch screens have no hover, so the dismiss control is always there. */
      @media (hover: none) {
        #echo-widget-launcher-prompt .echo-teaser__close {
          opacity: 1;
          transform: scale(1);
        }
      }

      #echo-widget-launcher-prompt .echo-teaser__header {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }

      #echo-widget-launcher-prompt .echo-teaser__avatar {
        position: relative;
        display: grid;
        place-items: center;
        flex: 0 0 26px;
        width: 26px;
        height: 26px;
        overflow: hidden;
        border-radius: 999px;
        background: var(--echo-accent);
        color: var(--echo-accent-ink);
        font-size: 12px;
        font-weight: 700;
      }

      #echo-widget-launcher-prompt .echo-teaser__avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        background: #fff;
      }

      #echo-widget-launcher-prompt .echo-teaser__name {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: 12.5px;
        font-weight: 650;
        letter-spacing: -0.01em;
      }

      @keyframes echo-teaser-online {
        0%, 100% { box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.5); }
        60% { box-shadow: 0 0 0 5px rgba(34, 197, 94, 0); }
      }

      #echo-widget-launcher-prompt .echo-teaser__status {
        flex: 0 0 7px;
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: #22c55e;
        animation: echo-teaser-online 2.4s ease-out infinite;
      }

      #echo-widget-launcher-prompt .echo-teaser__message {
        display: block;
        font-size: 14px;
        font-weight: 500;
        line-height: 1.45;
        letter-spacing: -0.006em;
        overflow-wrap: anywhere;
      }

      @keyframes echo-teaser-dot {
        0%, 60%, 100% { transform: translateY(0); opacity: 0.35; }
        30% { transform: translateY(-3px); opacity: 1; }
      }

      #echo-widget-launcher-prompt .echo-teaser__typing {
        display: none;
        gap: 4px;
        padding: 6px 0;
      }

      #echo-widget-launcher-prompt .echo-teaser__typing i {
        width: 6px;
        height: 6px;
        border-radius: 999px;
        background: #64748b;
        animation: echo-teaser-dot 1s ease-in-out infinite;
      }

      #echo-widget-launcher-prompt .echo-teaser__typing i:nth-child(2) { animation-delay: 0.14s; }
      #echo-widget-launcher-prompt .echo-teaser__typing i:nth-child(3) { animation-delay: 0.28s; }

      #echo-widget-launcher-prompt .echo-teaser.is-typing .echo-teaser__typing {
        display: inline-flex;
      }

      @keyframes echo-teaser-reveal {
        from { opacity: 0; transform: translate3d(0, 6px, 0); }
        to { opacity: 1; transform: none; }
      }

      #echo-widget-launcher-prompt .echo-teaser__text {
        display: block;
        animation: echo-teaser-reveal 320ms cubic-bezier(0.16, 1, 0.3, 1) both;
      }

      #echo-widget-launcher-prompt .echo-teaser.is-typing .echo-teaser__text,
      #echo-widget-launcher-prompt .echo-teaser.is-typing .echo-teaser__replies {
        display: none;
      }

      #echo-widget-launcher-prompt .echo-teaser__replies {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      #echo-widget-launcher-prompt .echo-teaser__chip {
        max-width: 100%;
        padding: 7px 12px;
        border-radius: 999px;
        border: 1px solid color-mix(in srgb, var(--echo-accent) 38%, #e2e8f0);
        background: color-mix(in srgb, var(--echo-accent) 7%, #fff);
        color: #0f172a;
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.2;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        animation: echo-teaser-reveal 360ms cubic-bezier(0.16, 1, 0.3, 1) both;
        animation-delay: calc(80ms + var(--echo-chip-index, 0) * 70ms);
        transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease, transform 160ms ease;
      }

      #echo-widget-launcher-prompt .echo-teaser__chip:hover,
      #echo-widget-launcher-prompt .echo-teaser__chip:focus-visible {
        background: var(--echo-accent);
        border-color: var(--echo-accent);
        color: var(--echo-accent-ink);
        transform: translateY(-1px);
      }

      #echo-widget-launcher-prompt .echo-teaser__message:focus-visible,
      #echo-widget-launcher-prompt .echo-teaser__chip:focus-visible,
      #echo-widget-launcher-prompt .echo-teaser__close:focus-visible {
        outline: 2px solid var(--echo-accent);
        outline-offset: 2px;
      }

      @media (prefers-reduced-motion: reduce) {
        #echo-widget-button[class*="echo-widget-attn--"],
        #echo-widget-button[class*="echo-widget-attn--"]::after,
        #echo-widget-launcher-prompt,
        #echo-widget-launcher-prompt * {
          animation: none !important;
          transition: none !important;
        }
      }
    `,document.head.appendChild(e)},Y=()=>{if(!r)return;if(r.style.transition=`all 0.2s ease`,s){r.classList.remove(`echo-widget-button--voice`),O||(r.style.width=`${G}px`,r.style.minWidth=`${G}px`,r.style.height=`${G}px`,r.style.padding=`0`,r.style.borderRadius=`50%`,r.style.justifyContent=`center`,r.style.background=R.launcherColor,r.style.color=ot(R.launcherColor),r.style.boxShadow=`0 18px 40px ${st(R.launcherColor)}`,r.style.animation=`none`,r.setAttribute(`aria-label`,`Close chat widget`),r.innerHTML=te),Tt(),J(),X();return}let e=O,t=e&&!s,n=t?R.voiceLauncherLabel.trim()||ke:R.launcherLabel.trim(),i=!t&&!s&&R.launcherIconUrl.trim().length>0,a=!s&&(t||!i&&n.length>0),o=i?Et(R.launcherIconUrl):t?Dt():tt(R.launcherIcon);r.classList.toggle(`echo-widget-button--voice`,t),r.style.width=a?`auto`:`${G}px`,r.style.minWidth=`${G}px`,r.style.height=`${G}px`,r.style.padding=t?`0 22px 0 7px`:a?`0 ${ae}px 0 8px`:`0`,r.style.borderRadius=a?`9999px`:`50%`,r.style.justifyContent=a?`flex-start`:`center`,r.style.background=e?`#ffffff`:R.launcherColor,r.style.color=e?`#0f172a`:ot(R.launcherColor),r.style.boxShadow=e?`0 16px 36px rgba(15, 23, 42, 0.16), 0 0 0 1px rgba(15, 23, 42, 0.08)`:`0 4px 24px ${st(R.launcherColor)}`,r.style.animation=``,r.setAttribute(`aria-label`,s?e?`Close voice widget`:`Close chat widget`:a?n:`Open chat widget`),a?r.innerHTML=`${o}<span class="echo-widget-voice-label">${ct(n)}</span>`:r.innerHTML=o,Ot(),Tt(),J(),X()},At=()=>{r&&(Y(),r.style.transition=`none`,r.style.visibility=`visible`,r.style.display=`flex`,r.style.opacity=`0`,r.style.pointerEvents=`none`,r.style.transform=`translate3d(${ie}px, 0, 0) scale(0.94)`,window.requestAnimationFrame(()=>{r&&(r.style.transition=`opacity ${S}ms cubic-bezier(0.16, 1, 0.3, 1), transform ${S}ms cubic-bezier(0.16, 1, 0.3, 1)`,r.style.opacity=`1`,r.style.pointerEvents=`auto`,r.style.transform=`scale(1)`)}))},jt=e=>{if(typeof e.launcherColor==`string`){let t=it(e.launcherColor.trim());t&&(R.launcherColor=t)}typeof e.launcherLabel==`string`&&(R.launcherLabel=e.launcherLabel),typeof e.voiceLauncherLabel==`string`&&(R.voiceLauncherLabel=e.voiceLauncherLabel),typeof e.launcherIcon==`string`&&(R.launcherIcon=nt(e.launcherIcon)),typeof e.launcherIconUrl==`string`&&(R.launcherIconUrl=at(e.launcherIconUrl)),typeof e.animation==`string`&&(R.animation=rt(e.animation),Q(s?`open`:`closed`)),typeof e.launcherPromptEnabled==`boolean`&&(R.launcherPromptEnabled=e.launcherPromptEnabled),typeof e.launcherPromptText==`string`&&(R.launcherPromptText=e.launcherPromptText),typeof e.launcherPromptDelaySeconds==`number`&&(R.launcherPromptDelaySeconds=lt(e.launcherPromptDelaySeconds)),e.launcherQuickReplies!==void 0&&(R.launcherQuickReplies=ft(e.launcherQuickReplies)),e.launcherAttention!==void 0&&(R.launcherAttention=dt(e.launcherAttention)),typeof e.launcherBadgeEnabled==`boolean`&&(R.launcherBadgeEnabled=e.launcherBadgeEnabled),(e.launcherPosition===`bottom-right`||e.launcherPosition===`bottom-left`)&&(H=e.launcherPosition),typeof e.launcherOffsetX==`number`&&(U=q(e.launcherOffsetX,0,y)),typeof e.launcherOffsetY==`number`&&(W=q(e.launcherOffsetY,0,y)),typeof e.launcherSize==`number`&&(G=q(e.launcherSize,_,v)),typeof e.widgetWidth==`number`&&(Re=q(e.widgetWidth,he.min,he.max)),typeof e.widgetHeight==`number`&&(ze=q(e.widgetHeight,ge.min,ge.max)),typeof e.notificationSoundEnabled==`boolean`&&(We=e.notificationSoundEnabled),typeof e.autoOpenEnabled==`boolean`&&(Be=e.autoOpenEnabled),typeof e.autoOpenDelaySeconds==`number`&&(Ve=q(e.autoOpenDelaySeconds,0,b)),(e.autoOpenFrequency===`session`||e.autoOpenFrequency===`visitor`||e.autoOpenFrequency===`always`)&&(He=e.autoOpenFrequency),Je(),Nt(),et()},Mt=t=>{if(Ie=t,F){F.receive(`site-offers`,t);return}I||!t?.offers?.length||(I=!0,m(`${d.WIDGET_URL}${je}`,Le,t=>{I&&(F=t({storageKey:`osonflow-offers:${B}`,post:(t,n)=>e?.contentWindow?.postMessage({type:t,payload:n},new URL(d.WIDGET_URL).origin),openChat:$,isChatInUse:()=>s||P,place:()=>({side:H===`bottom-right`?`right`:`left`,offsetX:U,offsetY:W+G+w+oe,color:R.launcherColor,sound:We}),setVisible:e=>{L=e,e&&_t()}}),F.receive(`site-offers`,Ie))}))},Nt=()=>{!r||D||(D=!0,X(),Ct())},X=()=>{if(!r||!D)return;let e=!s||!O;r.style.visibility=e?`visible`:`hidden`,r.style.display=e?`flex`:`none`,r.style.opacity=e?`1`:`0`,r.style.pointerEvents=e?`auto`:`none`,r.style.transform=`scale(1)`,Ct()},Z=document.currentScript;if(Le=Z?.nonce||void 0,Z)B=Z.getAttribute(`data-organization-id`),V=Z.getAttribute(`data-agent-id`),H=Z.getAttribute(`data-position`)||d.DEFAULT_POSITION,R.animation=rt(Z.getAttribute(`data-animation`));else{let e=document.querySelectorAll(`script[src*="embed"]`),t=Array.from(e).find(e=>e.hasAttribute(`data-organization-id`));t&&(B=t.getAttribute(`data-organization-id`),V=t.getAttribute(`data-agent-id`),H=t.getAttribute(`data-position`)||d.DEFAULT_POSITION,R.animation=rt(t.getAttribute(`data-animation`)))}if(!B){console.error(`Echo Widget: data-organization-id attribute is required`);return}function Pt(){document.readyState===`loading`?document.addEventListener(`DOMContentLoaded`,Ft):Ft()}function Ft(){kt(),r=document.createElement(`button`),r.id=`echo-widget-button`,r.style.cssText=`
      position: fixed;
      ${H===`bottom-right`?`right: ${U}px;`:`left: ${U}px;`}
      bottom: ${W}px;
      width: auto;
      min-width: ${G}px;
      height: ${G}px;
      border-radius: 9999px;
      color: white;
      border: none;
      cursor: pointer;
      z-index: 999999;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 15px;
      font-weight: 600;
      line-height: 1;
      transition: all 0.2s ease;
      visibility: hidden;
      opacity: 0;
      pointer-events: none;
    `,Y(),r.addEventListener(`click`,Ut),r.addEventListener(`mouseenter`,()=>{r&&(r.style.transform=`scale(1.05)`)}),r.addEventListener(`mouseleave`,()=>{r&&(r.style.transform=`scale(1)`)}),document.body.appendChild(r),T=document.createElement(`div`),T.id=`echo-widget-launcher-prompt`,T.setAttribute(`role`,`status`),E=mt(),gt(),document.body.appendChild(T),t=document.createElement(`div`),t.id=`echo-widget-container`,t.style.cssText=`
      position: fixed;
      ${H===`bottom-right`?`right: ${U}px;`:`left: ${U}px;`}
      bottom: ${W}px;
      width: ${Re}px;
      height: ${ze}px;
      max-width: calc(100vw - 40px);
      max-height: calc(100vh - ${Ge()}px);
      z-index: 999998;
      border-radius: ${Ee};
      overflow: hidden;
      isolation: isolate;
      background: transparent;
      box-shadow: 0 4px 24px rgba(0, 0, 0, 0.15);
      display: none;
      opacity: 0;
      filter: ${Te};
      transform: ${z[R.animation].closedTransform};
      transform-origin: ${H===`bottom-right`?`bottom right`:`bottom left`};
      transition:
        opacity ${z[R.animation].duration}ms ${z[R.animation].easing},
        transform ${z[R.animation].duration}ms ${z[R.animation].easing},
        filter ${z[R.animation].duration}ms ${z[R.animation].easing},
        border-radius ${z[R.animation].duration}ms ${z[R.animation].easing};
      will-change: opacity, transform, filter, border-radius;
    `,n=document.createElement(`div`),n.setAttribute(`aria-hidden`,`true`),n.style.cssText=`
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
      opacity: 0;
      background:
        linear-gradient(180deg, rgba(255,255,255,0.86) 0%, rgba(255,255,255,0) 22%),
        linear-gradient(0deg, rgba(255,255,255,0.84) 0%, rgba(255,255,255,0) 24%);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      mask-image: linear-gradient(180deg, black 0%, transparent 26%, transparent 74%, black 100%);
      -webkit-mask-image: linear-gradient(180deg, black 0%, transparent 26%, transparent 74%, black 100%);
      transform: translate3d(0, 8px, 0);
      transition: none;
      will-change: opacity, transform;
    `,e=document.createElement(`iframe`),e.src=Vt(),e.style.cssText=`
      position: relative;
      z-index: 2;
      width: 100%;
      height: 100%;
      border: none;
      opacity: 1;
      transform: translate3d(0, 0, 0);
      transform-origin: center;
      will-change: opacity, transform;
    `,e.allow=`microphone; clipboard-read; clipboard-write; autoplay`,t.appendChild(n),t.appendChild(e),document.body.appendChild(t),window.addEventListener(`message`,Ht),It()}function It(){if(Ne)return;Ne=!0;let e=()=>{Rt(),k&&(window.removeEventListener(`pointerdown`,e),window.removeEventListener(`touchstart`,e),window.removeEventListener(`keydown`,e))};window.addEventListener(`pointerdown`,e,{passive:!0}),window.addEventListener(`touchstart`,e,{passive:!0}),window.addEventListener(`keydown`,e)}function Lt(){return Me||(Me=new Audio(`${d.WIDGET_URL}${Ae}`),Me.preload=`auto`),Me}function Rt(){if(!k)try{let e=Lt();e.muted=!0,e.currentTime=0;let t=e.play();if(!(t instanceof Promise))return;t.then(()=>{e.pause(),e.currentTime=0,e.muted=!1,k=!0,Bt()}).catch(()=>{e.muted=!1})}catch{}}function zt(){try{let e=Lt();e.muted=!1,e.currentTime=0,e.play().catch(()=>{})}catch{}}function Bt(){e?.contentWindow&&e.contentWindow.postMessage({type:`host-audio-ready`},new URL(d.WIDGET_URL).origin)}function Vt(){let e=new URLSearchParams;e.append(`organizationId`,B);let t=V?.trim();return t&&e.append(`agentId`,t),`${d.WIDGET_URL}?${e.toString()}`}function Ht(e){if(e.origin!==new URL(d.WIDGET_URL).origin)return;let{type:t,payload:n}=e.data;switch(t){case`widget-ready`:wt(),k&&Bt();break;case`notification-sound`:We&&zt();break;case`close`:Qt();break;case`unread-count`:{let e=Number(n?.count);j=Number.isFinite(e)&&e>0?Math.floor(e):0,J();break}case`site-offers`:Mt(n);break;case`offer-spin-result`:F?.receive(t,n);break;case`widget-settings`:if(n){let e=n;e.teaser&&(typeof e.teaser.name==`string`&&(Pe=e.teaser.name.slice(0,60)),typeof e.teaser.avatarUrl==`string`&&(Fe=e.teaser.avatarUrl)),typeof e.liveVoiceEnabled==`boolean`&&(O=e.liveVoiceEnabled,Q(s?`open`:`closed`)),e.appearance?jt(e.appearance):Y()}break}}function Ut(){$e(),s?Qt():$()}function Wt(){return window.matchMedia?.(Oe).matches??!1}function Gt(e){return Wt()?0:O?e===`open`?be:xe:z[R.animation].duration}function Kt(e){return O?e===`open`?Se:Ce:z[R.animation].easing}function qt(e){if(O)return e===`open`?ye:ve;let t=z[R.animation];return e===`open`?t.openTransform:t.closedTransform}function Jt(){!t||!r||(t.style.transformOrigin=H===`bottom-right`?`bottom right`:`bottom left`)}function Yt(){if(!t)return;let e=s&&!O;t.style.width=`${Re}px`,t.style.bottom=`${e?Ke():W}px`,t.style.maxHeight=`calc(100vh - ${e?qe():Ge()}px)`,t.style.height=`${O?_e:ze}px`}function Xt(t,n=!1){if(!e)return;if(!O||n||Wt()){e.style.opacity=`1`,e.style.transition=`none`,e.style.transform=`translate3d(0, 0, 0)`,e.style.filter=`blur(0px)`,O&&t===`closed`&&(e.style.opacity=`0`,e.style.transform=`translate3d(0, 10px, 0)`,e.style.filter=`blur(8px)`);return}let r=t===`open`?260:120,i=t===`open`?72:0,a=t===`open`?Se:Ce;e.style.transition=`opacity ${r}ms ${a} ${i}ms, transform ${r}ms ${a} ${i}ms, filter ${r}ms ${a} ${i}ms`,e.style.opacity=t===`open`?`1`:`0`,e.style.transform=t===`open`?`translate3d(0, 0, 0)`:`translate3d(0, 10px, 0)`,e.style.filter=t===`open`?`blur(0px)`:`blur(8px)`}function Zt(e,t=!1){if(!n)return;if(!O||t||Wt()){n.style.opacity=`0`,n.style.transition=`none`,n.style.transform=`translate3d(0, 8px, 0)`;return}let r=e===`open`?220:120,i=e===`open`?42:0,a=e===`open`?Se:Ce;n.style.transition=`opacity ${r}ms ${a} ${i}ms, transform ${r}ms ${a} ${i}ms`,n.style.opacity=e===`open`?`0`:`1`,n.style.transform=e===`open`?`translate3d(0, -4px, 0)`:`translate3d(0, 8px, 0)`}function Q(e,n={}){if(!t)return;let r=Gt(e),i=Kt(e),a=n.immediate||r===0,o=qt(e),s=O&&e===`open`?`0 24px 70px rgba(15, 23, 42, 0.18), 0 0 0 1px rgba(15, 23, 42, 0.06)`:`0 4px 24px rgba(0, 0, 0, 0.15)`,c=O&&e===`closed`?we:Te;Yt(),t.style.transition=a?`none`:`opacity ${r}ms ${i}, transform ${r}ms ${i}, filter ${r}ms ${i}, border-radius ${r}ms ${i}, box-shadow ${r}ms ${i}`,t.style.opacity=O||e===`open`?`1`:`0`,t.style.background=`transparent`,t.style.transform=o,t.style.filter=c,t.style.borderRadius=Ee,t.style.boxShadow=s,Zt(e,a),Xt(e,a)}function $(){t&&r&&(c!==null&&(window.clearTimeout(c),c=null),E||(E=!0,ht()),P=!0,bt(),F?.chatOpened(),t.style.display=`block`,Jt(),s=!0,wt(),Q(`closed`,{immediate:!0}),X(),window.requestAnimationFrame(()=>{window.requestAnimationFrame(()=>Q(`open`))}),Y())}function Qt(){if(t&&r){c!==null&&(window.clearTimeout(c),c=null);let e=!O;s=!1,wt();let n=O;n||At(),Jt(),O&&r&&(r.style.visibility=`hidden`,r.style.opacity=`0`,r.style.pointerEvents=`none`),Q(`closed`),c=window.setTimeout(()=>{t&&!s&&(t.style.display=`none`),n?X():e&&r&&(r.style.pointerEvents=`auto`),c=null},Gt(`closed`))}}function $t(){window.removeEventListener(`message`,Ht),F?.destroy(),F=null,I=!1,L=!1,t&&(t.remove(),t=null,e=null,n=null),T&&=(T.remove(),null),r&&=(r.remove(),null),i?.destroy(),i=null,o=null,A=null,j=0,M=!1,P=!1,c!==null&&(window.clearTimeout(c),c=null),ut(),$e(),Ue=!1,s=!1,D=!1,O=!1,E=!1}function en(e){$t(),e.organizationId&&(B=e.organizationId),e.agentId!==void 0&&(V=e.agentId),e.position&&(H=e.position),e.animation&&(R.animation=rt(e.animation)),Pt()}window.EchoWidget={init:en,show:$,hide:Qt,destroy:$t,setAppearance:jt},Pt()})()})();