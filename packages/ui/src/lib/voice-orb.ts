/**
 * The voice ball: slow paint inside glass, in the business's own colour. It is
 * drawn here without a framework, so the widget, the dashboard's preview and
 * the button on a customer's site all show the same one.
 */

type Color = [number, number, number]

const parse = (hex: string): Color => {
  const text = hex.trim().replace("#", "")
  const full =
    text.length === 3 ? [...text].map((digit) => digit + digit).join("") : text
  const value = /^[\da-f]{6}/i.test(full) ? parseInt(full.slice(0, 6), 16) : 0
  return [
    ((value >> 16) & 255) / 255,
    ((value >> 8) & 255) / 255,
    (value & 255) / 255,
  ]
}

const toHsl = ([r, g, b]: Color): Color => {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const light = (max + min) / 2
  const span = max - min
  if (!span) return [0, 0, light]
  const hue =
    max === r
      ? ((g - b) / span + 6) % 6
      : max === g
        ? (b - r) / span + 2
        : (r - g) / span + 4
  return [hue * 60, span / (1 - Math.abs(2 * light - 1)), light]
}

const fromHsl = (hue: number, saturation: number, light: number): Color => {
  const h = ((hue % 360) + 360) % 360
  const a = saturation * Math.min(light, 1 - light)
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    return light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [channel(0), channel(8), channel(4)]
}

/** Shadow, body, glow and light: four paints mixed from one brand colour. */
export const orbColors = (brand: string): [Color, Color, Color, Color] => {
  const [hue, saturation, light] = toHsl(parse(brand))
  // Black and grey brands stay grey: silver, not a hue nobody chose.
  if (saturation < 0.12)
    return [
      fromHsl(hue, saturation, 0.05),
      fromHsl(hue, saturation, 0.34),
      fromHsl(hue, saturation, 0.72),
      fromHsl(hue, saturation, 0.96),
    ]
  const vivid = Math.max(0.7, saturation)
  // Warm colours glow towards yellow, cool ones towards pink or sky.
  const turn =
    hue < 60 || hue > 330 ? 26 : hue < 190 ? -76 : hue < 235 ? -28 : 72
  return [
    fromHsl(hue - turn * 0.12, vivid, 0.13),
    fromHsl(hue, vivid, Math.min(0.56, Math.max(0.44, light))),
    fromHsl(hue + turn, Math.min(0.95, vivid), 0.76),
    fromHsl(hue + turn * 1.35, 0.9, 0.92),
  ]
}

const css = (color: Color) =>
  `rgb(${color.map((part) => Math.round(part * 255)).join(" ")})`

/** The same paint, still: shown before the ball is drawn or if it cannot be. */
export const orbBackground = (brand: string) => {
  const [shadow, body, glow, light] = orbColors(brand).map(css)
  return [
    `radial-gradient(circle at 66% 46%, ${light}, transparent 34%)`,
    `radial-gradient(circle at 28% 20%, ${glow}, transparent 46%)`,
    `radial-gradient(circle at 24% 66%, ${shadow}, transparent 40%)`,
    `radial-gradient(circle at 80% 92%, ${shadow}, transparent 34%)`,
    body,
  ].join(", ")
}

/** How many moments of speech are on the ball at once, and how far apart. */
const RINGS = 20
const MOMENT = 0.026

const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`

const FRAGMENT = `
#define RINGS ${RINGS}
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
}`

/** How a voice sounds at one moment. */
export type VoiceSound = {
  /** Loudness, 0 to 1. */
  level: number
  /** -1 for a falling voice, 1 for a rising one. */
  tone: number
  /** 0 for an open vowel, 1 for a hiss. */
  air: number
}

export type VoiceOrb = {
  /** Asked on every frame; the paint moves with what it answers. */
  listen: (sound: () => VoiceSound) => void
  setBrand: (brand: string) => void
  destroy: () => void
}

/**
 * Draws the ball into a square canvas until it is destroyed. Returns null when
 * the browser cannot, and then `orbBackground` behind the canvas is the ball.
 */
export const mountVoiceOrb = (
  canvas: HTMLCanvasElement,
  brand: string,
  onLevel?: (level: number) => void
): VoiceOrb | null => {
  const gl = canvas.getContext("webgl", { antialias: false, depth: false })
  if (!gl) return null

  const program = gl.createProgram()
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  )
  const corner = gl.getAttribLocation(program, "a")
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

  const at = (name: string) => gl.getUniformLocation(program, name)
  const still = matchMedia("(prefers-reduced-motion: reduce)")

  let phase = 2.4
  let level = 0
  let tone = 0
  let air = 0
  let slip = 0
  let hear: (() => VoiceSound) | null = null
  const said = new Float32Array(RINGS)
  let before = 0
  let frame = 0
  let seen = true

  const paint = () => {
    gl.uniform1f(at("time"), phase)
    gl.uniform1f(at("level"), level)
    gl.uniform1f(at("tone"), tone)
    gl.uniform1f(at("air"), air)
    gl.uniform1f(at("slip"), slip)
    gl.uniform1fv(at("said"), said)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  const tick = (now: number) => {
    const passed = Math.min(0.05, (now - before) / 1000)
    before = now
    const sound = hear?.()
    const ease = (from: number, to: number, speed: number) =>
      from + (to - from) * Math.min(1, passed * speed)
    // Up with the first sound of a word, down before the next one.
    const loud = sound?.level ?? 0
    level = ease(level, loud, loud > level ? 19 : 8)
    tone = ease(tone, sound?.tone ?? 0, 10)
    air = ease(air, sound?.air ?? 0, 14)
    slip -= passed / MOMENT
    while (slip < 0) {
      said.copyWithin(1, 0)
      said[0] = level
      slip += 1
    }
    said[0] = level
    phase += passed * (0.45 + level * 2.4)
    onLevel?.(level)
    paint()
    frame = requestAnimationFrame(tick)
  }
  const wake = () => {
    cancelAnimationFrame(frame)
    frame = 0
    if (still.matches) paint()
    else if (seen) {
      before = performance.now()
      frame = requestAnimationFrame(tick)
    }
  }
  const setBrand = (next: string) => {
    const [shadow, body, glow, light] = orbColors(next)
    gl.uniform3fv(at("shadow"), shadow)
    gl.uniform3fv(at("body"), body)
    gl.uniform3fv(at("glow"), glow)
    gl.uniform3fv(at("light"), light)
    if (!frame) paint()
  }
  const fit = () => {
    const side = Math.max(
      1,
      Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1))
    )
    if (canvas.width !== side) canvas.width = canvas.height = side
    gl.viewport(0, 0, side, side)
    gl.uniform2f(at("size"), side, side)
    // On a small ball the grain would be louder than the paint.
    gl.uniform1f(at("grain"), side < 160 ? 0.05 : 0.12)
    if (!frame) paint()
  }

  setBrand(brand)
  fit()
  const sized = new ResizeObserver(fit)
  sized.observe(canvas)
  const watched = new IntersectionObserver(([entry]) => {
    seen = entry?.isIntersecting ?? true
    wake()
  })
  watched.observe(canvas)
  still.addEventListener("change", wake)
  // The browser took the picture away: show the still paint behind it.
  const lost = () => {
    cancelAnimationFrame(frame)
    canvas.style.visibility = "hidden"
  }
  canvas.addEventListener("webglcontextlost", lost)
  wake()

  return {
    listen: (sound) => {
      hear = sound
    },
    setBrand,
    destroy: () => {
      cancelAnimationFrame(frame)
      sized.disconnect()
      watched.disconnect()
      still.removeEventListener("change", wake)
      canvas.removeEventListener("webglcontextlost", lost)
    },
  }
}
