/**
 * Landing scene — the WebGL layer behind the homepage.
 *
 * One object carries the page: the Osonflow mark, extruded from the real logo
 * paths into two interlocking pieces. One thing moves around it: a single
 * queue of messages running through the channel between the pieces, each going
 * in as a white question and turning over mid-channel into a coloured answer.
 * The hero shows a few of them; scroll brings the mark to centre stage and the
 * whole queue with it. In the integrations section the mark stands closed as a
 * hub with the real integration logos in orbit, and at the end of the page it
 * closes alone above the last call to action.
 *
 * The scene never decides where things go on screen. The page marks places
 * with `data-gl-anchor` elements and the mark is fitted to whichever of them
 * is live, so the layout stays a CSS concern (desktop, phone, translations).
 *
 * Scroll progress comes from cine.js (`window.__osonflowCine`), which owns the
 * one smoothed scroll value the DOM choreography also runs on, so the canvas
 * and the page never drift apart.
 */
import {
  ACESFilmicToneMapping,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Fog,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  RepeatWrapping,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  Vector3,
  VideoTexture,
  WebGLRenderer,
} from "three"
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js"
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js"
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js"

declare global {
  interface Window {
    __osonflowCine?: { y: number; f: number; ink: number } | null
  }
}

/* The two pieces of public/landing/assets/logo-mark.svg (viewBox 0 0 70 40). */
const MARK_PATHS = [
  "M37.2551 1.61586C38.1803 0.653384 39.4368 0.112671 40.7452 0.112671C46.6318 0.112671 52.1793 0.112674 57.6424 0.112685C68.6302 0.112708 74.1324 13.9329 66.3629 22.0156L49.4389 39.6217C48.662 40.43 47.3335 39.8575 47.3335 38.7144V23.2076L49.2893 21.1729C50.8432 19.5564 49.7427 16.7923 47.5451 16.7923H22.6667L37.2551 1.61586Z",
  "M32.7449 38.3842C31.8198 39.3467 30.5633 39.8874 29.2549 39.8874C23.3683 39.8874 17.8208 39.8874 12.3577 39.8874C1.36983 39.8873 -4.13236 26.0672 3.63721 17.9844L20.5612 0.378369C21.3381 -0.429908 22.6666 0.142547 22.6666 1.28562L22.6667 16.7923L20.7108 18.8271C19.1569 20.4437 20.2574 23.2077 22.455 23.2077L47.3335 23.2076L32.7449 38.3842Z",
]

const MARK_WIDTH = 2.6 // world units across the mark at scale 1
const MARK_UNIT = MARK_WIDTH / 70 // one SVG unit in world units

const STONE = new Color("rgb(231, 229, 228)") // --linen-100, the page ground
const INK = new Color("rgb(30, 27, 24)") // --panel-ink, the stage ground

/* Message colours: the widget's own palette. A question arrives white; it
   leaves as an answer, indigo when Osonflow gave it and lilac when a person
   stepped in. */
const QUESTION = new Color("rgb(250, 250, 249)")
const ANSWER = new Color("rgb(99, 102, 241)")
const PERSON = new Color("rgb(166, 110, 185)")
const PERSON_EVERY = 6 // roughly the share the page's own stat hands to a person

/* Two true rounded boxes rather than one stretched one, so every message
   keeps the same corner radius whatever its length. */
const MESSAGE_SIZES = [
  { w: 0.52, h: 0.26, d: 0.09 },
  { w: 0.82, h: 0.26, d: 0.09 },
]

/* A message next to the mark: small enough to pass through the channel
   between its two pieces. */
const MESSAGE_SCALE = 0.44

/* How much of the queue is on screen: a few messages in the hero, all of
   them at centre stage. */
const SPARSE = 0.34
const FULL = 1.12

/* The visitor's own question: which message size it borrows, how much larger
   it is than the queue, and how long it takes to pass through the mark. */
const ASKED_SIZE = 1
const ASKED_SCALE = 2.6
const ASKED_SECONDS = 1.7

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const lin = (v: number, a: number, b: number) => clamp((v - a) / (b - a))
const ease = (v: number, a: number, b: number) => {
  const t = lin(v, a, b)
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Small seeded generator, so the cloud is the same cloud on every visit. */
function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One message in the queue. It has two bodies at the same place, a white
    question and a coloured answer, and shows whichever side is facing out. */
type Message = {
  question: InstancedMesh
  answer: InstancedMesh
  index: number
  u: number // place along the stream
  rank: number // low ranks are on screen even when the queue is sparse
}

type Anchor = {
  el: HTMLElement
  cx: number
  cy: number
  w: number
  h: number
  size: number
  live: boolean
}

/** One integration: a white slab with the tool's real logo on its face. */
type Tile = { group: Group; angle: number; scatter: Vector3; phase: number; order: number }

export type LandingScene = { destroy: () => void }

export function createLandingScene(
  canvas: HTMLCanvasElement,
  root: HTMLElement
): LandingScene {
  const coarse = window.matchMedia("(pointer: coarse)").matches
  const small = window.matchMedia("(max-width: 720px)").matches

  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  })
  renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1

  const scene = new Scene()
  const fog = new Fog(STONE.clone(), 11.5, 21)
  scene.fog = fog

  const pmrem = new PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const envTarget = pmrem.fromScene(room, 0.04)
  scene.environment = envTarget.texture
  scene.environmentIntensity = 0.95
  room.dispose()
  pmrem.dispose()

  const key = new DirectionalLight(0xffffff, 2.4)
  key.position.set(4, 6, 8)
  scene.add(key)

  const CAMERA_Z = 12
  const camera = new PerspectiveCamera(30, 1, 0.1, 60)
  camera.position.set(0, 0, CAMERA_Z)
  const WORLD_H = 2 * CAMERA_Z * Math.tan((camera.fov * Math.PI) / 360)

  /* ---------- the mark ---------- */
  /* A fine grain, drawn once, gives the surface something for light to catch:
     it varies the roughness and raises the faintest texture, so the mark reads
     as a cast, soft-touch object rather than a flat-shaded shape. Procedural,
     not a scanned material. */
  const grain = document.createElement("canvas")
  grain.width = 256
  grain.height = 256
  const grainPen = grain.getContext("2d")
  if (grainPen) {
    const noise = seeded(7)
    const pixels = grainPen.createImageData(256, 256)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = 150 + Math.floor(noise() * 90)
      pixels.data[i] = v
      pixels.data[i + 1] = v
      pixels.data[i + 2] = v
      pixels.data[i + 3] = 255
    }
    grainPen.putImageData(pixels, 0, 0)
  }
  const grainTexture = new CanvasTexture(grain)
  grainTexture.wrapS = RepeatWrapping
  grainTexture.wrapT = RepeatWrapping
  // extrusion UVs are in logo units (70 across): one tile every 9 of them
  grainTexture.repeat.set(1 / 9, 1 / 9)

  const markMaterial = new MeshPhysicalMaterial({
    color: new Color("rgb(64, 44, 236)"),
    roughness: 0.42,
    roughnessMap: grainTexture,
    bumpMap: grainTexture,
    bumpScale: 0.35,
    metalness: 0.02,
    clearcoat: 0.55,
    clearcoatRoughness: 0.3,
    sheen: 0.6,
    sheenRoughness: 0.5,
    sheenColor: new Color("rgb(190, 180, 255)"),
  })
  const mark = new Group()
  scene.add(mark)

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 70 40">${MARK_PATHS.map(
    (d) => `<path d="${d}"/>`
  ).join("")}</svg>`
  const halves = new SVGLoader().parse(svg).paths.map((path) => {
    const geometry = new ExtrudeGeometry(SVGLoader.createShapes(path), {
      depth: 9,
      bevelEnabled: true,
      bevelThickness: 1.5,
      bevelSize: 1.2,
      bevelOffset: -1.2, // bevel inward: the silhouette stays the logo's
      bevelSegments: 9,
      curveSegments: 30,
    })
    geometry.translate(-35, -20, -4.5)
    const mesh = new Mesh(geometry, markMaterial)
    // SVG y runs downward; the negative scale flips it (three reverses the
    // winding for mirrored objects, so the faces still point outward).
    mesh.scale.set(MARK_UNIT, -MARK_UNIT, MARK_UNIT)
    mark.add(mesh)
    return mesh
  })

  /* The channel between the two pieces, in the mark's own space: in through
     the notch at the top, along the bar, out through the notch at the bottom. */
  const stream = new CatmullRomCurve3(
    [
      new Vector3(-1.5, 5.2, 2.4),
      new Vector3(-0.62, 1.9, 0.5),
      new Vector3(-0.4, 0.62, 0),
      new Vector3(-0.42, 0.03, 0),
      new Vector3(0.42, -0.03, 0),
      new Vector3(0.4, -0.62, 0),
      new Vector3(0.62, -1.9, -0.5),
      new Vector3(1.5, -5.2, -2.4),
    ],
    false,
    "catmullrom",
    0.5
  )

  /* ---------- the bubbles ---------- */
  /* Two lines of "text" on each face, so a bubble reads as a message rather
     than a pill. Dark lines are multiplied onto the light bubbles; on the
     coloured ones the same lines are emitted instead, so they read as white
     type on an indigo bubble, the way the widget draws them. */
  const lines = document.createElement("canvas")
  lines.width = 256
  lines.height = 64
  const pen = lines.getContext("2d")
  const drawLines = (ground: string, ink: string) => {
    if (!pen) return
    pen.fillStyle = ground
    pen.fillRect(0, 0, 256, 64)
    pen.fillStyle = ink
    for (const [y, length] of [
      [19, 0.66],
      [38, 0.4],
    ] as const) {
      pen.beginPath()
      pen.roundRect(30, y, 196 * length, 8, 4)
      pen.fill()
    }
  }
  const bubbleTextures: CanvasTexture[] = []
  const lineTexture = (ground: string, ink: string) => {
    drawLines(ground, ink)
    const copy = document.createElement("canvas")
    copy.width = 256
    copy.height = 64
    copy.getContext("2d")?.drawImage(lines, 0, 0)
    const texture = new CanvasTexture(copy)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    bubbleTextures.push(texture)
    return texture
  }
  const bubbleSide = new MeshStandardMaterial({ roughness: 0.46, metalness: 0 })
  const bubbleFaceLight = new MeshStandardMaterial({
    roughness: 0.46,
    metalness: 0,
    map: lineTexture("#ffffff", "#bfc3cf"),
  })
  const bubbleFaceDark = new MeshStandardMaterial({
    roughness: 0.46,
    metalness: 0,
    emissive: new Color(0xffffff),
    emissiveIntensity: 0.5,
    emissiveMap: lineTexture("#000000", "#ffffff"),
  })
  // box faces in order: +x, -x, +y, -y, front, back
  const lightBubble = [bubbleSide, bubbleSide, bubbleSide, bubbleSide, bubbleFaceLight, bubbleFaceLight]
  const darkBubble = [bubbleSide, bubbleSide, bubbleSide, bubbleSide, bubbleFaceDark, bubbleFaceDark]

  /* The whole scene has one moving idea: a single queue of messages passing
     through the mark. Each goes in as a question and, at the middle of the
     channel, turns over and comes out as an answer. Places along the queue are
     evenly spaced, so it reads as a line of messages and never as a crowd. */
  const perSize = small ? 8 : coarse ? 11 : 15
  const rand = seeded(20261111)
  const messages: Message[] = []
  const bubbleMeshes: InstancedMesh[] = []
  const sized = MESSAGE_SIZES.map((size, i) => {
    const geometry = new RoundedBoxGeometry(size.w, size.h, size.d, 4, 0.085)
    // the longer size carries one more body: the visitor's own question
    const capacity = perSize + (i === ASKED_SIZE ? 1 : 0)
    const question = new InstancedMesh(geometry, lightBubble, capacity)
    const answer = new InstancedMesh(geometry, darkBubble, capacity)
    for (const mesh of [question, answer]) {
      mesh.frustumCulled = false
      scene.add(mesh)
      bubbleMeshes.push(mesh)
    }
    return { question, answer }
  })
  const total = perSize * sized.length
  for (let k = 0; k < total; k += 1) {
    const { question, answer } = sized[k % sized.length]!
    const index = Math.floor(k / sized.length)
    question.setColorAt(index, QUESTION)
    answer.setColorAt(index, k % PERSON_EVERY === PERSON_EVERY - 2 ? PERSON : ANSWER)
    messages.push({
      question,
      answer,
      index,
      u: (k + (rand() - 0.5) * 0.3) / total,
      // every third message belongs to the sparse queue the hero shows
      rank: k % 3 === 0 ? rand() * 0.2 : 0.4 + rand() * 0.6,
    })
  }
  sized[ASKED_SIZE]!.question.setColorAt(perSize, QUESTION)
  sized[ASKED_SIZE]!.answer.setColorAt(perSize, ANSWER)
  for (const mesh of bubbleMeshes) {
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  /* When the visitor asks something in the hero (motion.js sends
     `osonflow:ask`), their question sets off through the mark: one message,
     larger than the rest, in as a question and out as an answer, while the
     page gets ready to carry them to the demo that really answers it. */
  let askedAt = -1
  const onAsk = () => {
    askedAt = performance.now()
  }
  window.addEventListener("osonflow:ask", onAsk)

  /* ---------- contact shadow ---------- */
  /* A soft pool under the mark while it stands on the stone ground. Without
     it the mark is a sticker on the page; with it, it is in a place. */
  const shade = document.createElement("canvas")
  shade.width = 256
  shade.height = 256
  const shadePen = shade.getContext("2d")
  if (shadePen) {
    const pool = shadePen.createRadialGradient(128, 128, 0, 128, 128, 128)
    pool.addColorStop(0, "rgba(30, 27, 24, 0.9)")
    pool.addColorStop(0.45, "rgba(30, 27, 24, 0.34)")
    pool.addColorStop(1, "rgba(30, 27, 24, 0)")
    shadePen.fillStyle = pool
    shadePen.fillRect(0, 0, 256, 256)
  }
  const shadowTexture = new CanvasTexture(shade)
  const shadowMaterial = new MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    fog: false,
    opacity: 0,
  })
  const shadow = new Mesh(new PlaneGeometry(1, 1), shadowMaterial)
  shadow.renderOrder = -1
  scene.add(shadow)

  /* ---------- anchors ---------- */
  const anchor = (name: string): Anchor | null => {
    const el = root.querySelector<HTMLElement>(`[data-gl-anchor="${name}"]`)
    return el ? { el, cx: 0, cy: 0, w: 0, h: 0, size: 0, live: false } : null
  }
  const aHero = anchor("hero")
  const aStage = anchor("stage")
  const aHub = anchor("hub")
  const aFinale = anchor("finale")
  const film = root.querySelector<HTMLElement>(".gl-film")
  // the ink ground opens as an iris from wherever the mark is (cine.css §9)
  const ground = root.querySelector<HTMLElement>(".gl-ground")
  let irisX = -1
  let irisY = -1

  /* ---------- the hub: the tools Osonflow plugs into ---------- */
  /* Built the first time the integrations section comes within reach, from
     the logos the page itself lists, so the two can never disagree and the
     images are not fetched by visitors who never scroll that far. */
  const tiles: Tile[] = []
  const tileGeometry = new RoundedBoxGeometry(0.62, 0.62, 0.09, 4, 0.14)
  const tileMaterial = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0 })
  const logoGeometry = new PlaneGeometry(0.4, 0.4)
  const hubAssets: { dispose: () => void }[] = []
  let hubRequested = false
  let hubReady = false

  function buildHub() {
    hubRequested = true
    const sources = Array.from(
      new Set(
        Array.from(root.querySelectorAll<HTMLImageElement>(".int-marquee__group img"))
          .map((img) => img.getAttribute("src") ?? "")
          .filter(Boolean)
      )
    ).slice(0, 12)
    const html = document.documentElement
    if (sources.length < 4) {
      html.classList.add("gl-nohub")
      return
    }

    let pending = sources.length
    let loaded = 0
    const settle = () => {
      pending -= 1
      if (pending > 0) return
      // a ring of blank slabs says nothing: without logos, keep the classic section
      if (loaded >= sources.length - 2) hubReady = true
      else html.classList.add("gl-nohub")
    }

    sources.forEach((src, i) => {
      const group = new Group()
      group.visible = false
      group.add(new Mesh(tileGeometry, tileMaterial))
      scene.add(group)
      tiles.push({
        group,
        angle: (i / sources.length) * Math.PI * 2,
        scatter: new Vector3((rand() - 0.5) * 11, (rand() - 0.5) * 6, -1.5 - rand() * 3.5),
        phase: rand() * Math.PI * 2,
        order: i / sources.length,
      })

      const image = new Image()
      image.decoding = "async"
      image.onload = () => {
        const edge = 256
        const paper = document.createElement("canvas")
        paper.width = edge
        paper.height = edge
        const ctx = paper.getContext("2d")
        if (ctx) {
          const w = image.naturalWidth || edge
          const h = image.naturalHeight || edge
          const fit = Math.min(edge / w, edge / h)
          ctx.drawImage(image, (edge - w * fit) / 2, (edge - h * fit) / 2, w * fit, h * fit)
          const texture = new CanvasTexture(paper)
          texture.colorSpace = SRGBColorSpace
          texture.anisotropy = 4
          // unlit and outside tone mapping: a brand colour must stay its colour
          const material = new MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false })
          const face = new Mesh(logoGeometry, material)
          face.position.z = 0.047
          group.add(face)
          hubAssets.push(texture, material)
          loaded += 1
        }
        settle()
      }
      image.onerror = settle
      image.src = src
    })
  }

  /* ---------- the widget ---------- */
  /* The product itself gets the last beat of the film: a slab the shape of the
     chat widget, with the real case-study recording playing on its face. It
     uses whichever recording the showcase below is showing, so the 3D widget
     and the real one the page lands on are the same conversation. */
  const WIDGET_ASPECT = 1448 / 1678 // the recordings' frame
  const roundedRect = (w: number, h: number, r: number) => {
    const shape = new Shape()
    const x = -w / 2
    const y = -h / 2
    shape.moveTo(x + r, y)
    shape.lineTo(x + w - r, y)
    shape.quadraticCurveTo(x + w, y, x + w, y + r)
    shape.lineTo(x + w, y + h - r)
    shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
    shape.lineTo(x + r, y + h)
    shape.quadraticCurveTo(x, y + h, x, y + h - r)
    shape.lineTo(x, y + r)
    shape.quadraticCurveTo(x, y, x + r, y)
    return shape
  }
  // one unit tall; scaled to the stage each frame
  const widgetBodyGeometry = new ExtrudeGeometry(roundedRect(WIDGET_ASPECT, 1, 0.075), {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 18,
  })
  widgetBodyGeometry.translate(0, 0, -0.048) // front face at z = 0
  const screenW = WIDGET_ASPECT - 0.022
  const screenH = 1 - 0.022
  const widgetScreenGeometry = new ShapeGeometry(roundedRect(screenW, screenH, 0.066), 18)
  {
    // shape geometry carries shape coordinates as UVs: map them onto the frame
    const uv = widgetScreenGeometry.attributes.uv!
    const at = widgetScreenGeometry.attributes.position!
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, at.getX(i) / screenW + 0.5, at.getY(i) / screenH + 0.5)
    }
    uv.needsUpdate = true
  }
  const widgetBodyMaterial = new MeshPhysicalMaterial({
    color: new Color("rgb(245, 245, 244)"),
    roughness: 0.32,
    metalness: 0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
  })
  // unlit and outside tone mapping and fog: a recording must look like itself
  const widgetScreenMaterial = new MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
    fog: false,
  })
  const widget = new Group()
  widget.visible = false
  widget.add(new Mesh(widgetBodyGeometry, widgetBodyMaterial))
  const widgetScreen = new Mesh(widgetScreenGeometry, widgetScreenMaterial)
  widgetScreen.position.z = 0.002
  widget.add(widgetScreen)
  scene.add(widget)

  let widgetVideo: HTMLVideoElement | null = null
  let widgetPoster: Texture | null = null
  let widgetFilm: VideoTexture | null = null
  let widgetSrc = "" // the recording the screen is showing (or loading)
  let widgetLook = 0 // frames since the showcase was last checked

  function dropRecording() {
    if (widgetVideo) {
      widgetVideo.pause()
      widgetVideo.removeAttribute("src")
      widgetVideo.load()
      widgetVideo = null
    }
    widgetFilm?.dispose()
    widgetFilm = null
    widgetPoster?.dispose()
    widgetPoster = null
    widgetScreenMaterial.map = null
    widgetScreenMaterial.needsUpdate = true
  }

  /**
   * Keeps the widget's screen on the case study the showcase is showing.
   * Called a little before the widget's beat and then a few times a second,
   * so picking another case study below and scrolling back up shows that one.
   */
  function syncWidget() {
    const shown = root.querySelector<HTMLVideoElement>("#caseStudyVideo")
    const src = shown?.getAttribute("src") ?? ""
    if (!src || src === widgetSrc) return
    dropRecording()
    widgetSrc = src

    // the poster stands in until the first frame has played
    const poster = shown?.getAttribute("poster")
    if (poster) {
      new TextureLoader().load(poster, (texture) => {
        texture.colorSpace = SRGBColorSpace
        // the visitor may have picked yet another case study meanwhile
        if (widgetSrc !== src || widgetFilm) {
          texture.dispose()
          return
        }
        widgetPoster = texture
        widgetScreenMaterial.map = texture
        widgetScreenMaterial.needsUpdate = true
      })
    }

    const video = document.createElement("video")
    video.muted = true
    video.loop = true
    video.playsInline = true
    video.preload = "auto"
    video.addEventListener(
      "playing",
      () => {
        if (widgetVideo !== video) return
        widgetFilm = new VideoTexture(video)
        widgetFilm.colorSpace = SRGBColorSpace
        widgetScreenMaterial.map = widgetFilm
        widgetScreenMaterial.needsUpdate = true
      },
      { once: true }
    )
    video.src = src
    widgetVideo = video
  }

  let width = 1
  let height = 1
  function readAnchor(a: Anchor | null) {
    if (!a) return
    const r = a.el.getBoundingClientRect()
    a.live = r.width > 0 && r.height > 0
    a.w = r.width
    a.h = r.height
    a.cx = r.left + r.width / 2
    a.cy = r.top + r.height / 2
    // the mark is 7:4, so a box holds it at min(width, height × 1.75)
    a.size = Math.min(r.width, r.height * 1.75)
  }

  /* Sharpness is the first thing to give up on a machine that cannot keep
     pace: the drawing buffer steps down until the scene holds its frame rate. */
  const maxRatio = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2)
  let ratio = maxRatio
  let slowFrames = 0
  let timedFrames = 0

  function resize(force = false) {
    const w = canvas.clientWidth || window.innerWidth
    const h = canvas.clientHeight || window.innerHeight
    if (!force && w === width && h === height) return
    width = w
    height = h
    renderer.setPixelRatio(ratio)
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }

  function watchPace(dt: number) {
    if (ratio <= 1) return
    timedFrames += 1
    if (dt > 0.028) slowFrames += 1
    if (timedFrames < 50) return
    // more than a third of the last fifty frames ran under ~36fps
    if (slowFrames > 17) {
      ratio = Math.max(1, ratio - 0.25)
      resize(true)
    }
    timedFrames = 0
    slowFrames = 0
  }

  /* ---------- pointer: the scene leans toward the visitor ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, px: -1e4, py: -1e4, near: 0 }
  const onPointer = (event: PointerEvent) => {
    pointer.tx = (event.clientX / window.innerWidth - 0.5) * 2
    pointer.ty = (event.clientY / window.innerHeight - 0.5) * 2
    pointer.px = event.clientX
    pointer.py = event.clientY
  }
  if (!coarse) window.addEventListener("pointermove", onPointer, { passive: true })

  /* ---------- the loop ---------- */
  const started = performance.now()
  let last = started
  let clock = 0 // scene time in seconds; stops while the canvas is hidden
  let raf = 0
  let shown = false
  let idle = 0 // frames skipped since the last look, while the canvas is hidden

  const position = new Vector3()
  const quaternion = new Quaternion()
  const scale = new Vector3()
  const matrix = new Matrix4()
  const orbitPos = new Vector3()
  const streamPos = new Vector3()
  const tangent = new Vector3()
  const streamQuat = new Quaternion()
  const localQuat = new Quaternion()
  const flipQuat = new Quaternion()
  const AXIS_X = new Vector3(1, 0, 0)
  const AXIS_Z = new Vector3(0, 0, 1)
  const groundColor = new Color()
  let travelled = 0 // how far the queue has moved along the stream, 0–1
  /* Where along the stream a message appears and disappears. On a phone the
     copy sits directly above and below the mark, so the queue keeps to the
     stretch next to it instead of running behind the text. */
  const ENTER = small ? 0.27 : 0
  const LEAVE = small ? 0.65 : 0.92

  function filmProgress() {
    const shared = window.__osonflowCine
    if (shared) return shared.f
    if (!film) return 0
    const travel = Math.max(1, film.offsetHeight - 2 * window.innerHeight)
    return clamp(-film.getBoundingClientRect().top / travel)
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (document.hidden) return

    /* Off stage (most of the page), look for the next act only every sixth
       frame: measuring four anchors sixty times a second while the canvas is
       hidden is work the rest of the page should have. */
    idle = shown ? 0 : (idle + 1) % 6
    if (idle !== 0) return

    resize()
    readAnchor(aHero)
    readAnchor(aStage)
    readAnchor(aHub)
    readAnchor(aFinale)

    if (!hubRequested && aHub?.live && aHub.cy < height * 3) buildHub()

    /* Which act is on stage: the film while any of it is on screen, the hub
       while the integrations window is, the finale once its anchor comes
       within reach. Otherwise the page above the canvas is opaque and there
       is nothing to draw. */
    const filmRect = film ? film.getBoundingClientRect() : null
    const filmLive = !!filmRect && filmRect.bottom > 0 && !!aHero?.live
    const hubLive =
      !filmLive &&
      hubReady &&
      !!aHub?.live &&
      aHub.cy + aHub.h / 2 > -height * 0.15 &&
      aHub.cy - aHub.h / 2 < height * 1.15
    const finaleLive = !!aFinale?.live && aFinale.cy < height * 1.9 && !filmLive && !hubLive
    const visible = filmLive || hubLive || finaleLive
    if (visible !== shown) {
      shown = visible
      canvas.style.visibility = visible ? "visible" : "hidden"
    }
    if (!visible) return

    clock += dt
    watchPace(dt)
    const t = clock
    const intro = ease((now - started) / 1000, 0.1, 1.6)

    pointer.x += (pointer.tx - pointer.x) * 0.06
    pointer.y += (pointer.ty - pointer.y) * 0.06

    /* ---- where the mark is, how it is turned, how far it is open ---- */
    let cx = width / 2
    let cy = height / 2
    let size = Math.min(width, height) * 0.5
    let rotX = 0
    let rotY = 0
    let rotZ = 0
    let open = 0
    let queue = 0 // how much of the message queue is on screen (0 … FULL)
    let pace = 0.03 // how fast the queue moves, in stream lengths per second
    let ink = 0
    let docked = 0 // hub: 0 = tools scattered, 1 = in orbit around the mark
    let grounded = 0 // how much contact shadow the mark casts
    let reach = 0 // how much the mark answers a pointer coming close
    let handed = 0 // film: 0 = the mark holds the stage, 1 = the widget does
    let tipped = 0 // film: the widget tipping back as the showcase rises

    if (filmLive && aHero) {
      /* Beats, as fractions of the film's travel (keep in step with cine.js):
         0.09–0.28 the mark turns to centre stage · 0.27–0.39 the queue fills
         0.62–0.78 the mark lifts away, the widget comes up · 0.90–1 it tips back */
      const f = filmProgress()
      const toStage = aStage?.live ? ease(f, 0.09, 0.28) : 0
      handed = ease(f, 0.62, 0.78)
      tipped = ease(f, 0.9, 1)
      cx = mix(aHero.cx, aStage?.live ? aStage.cx : aHero.cx, toStage)
      // handing over, the mark rises out through the top of the stage
      cy = mix(aHero.cy, aStage?.live ? aStage.cy : aHero.cy, toStage) - handed * height * 0.92
      size = mix(aHero.size, aStage?.live ? aStage.size : aHero.size, toStage) * (1 - handed * 0.35)
      // one full turn on the way to centre stage, then a slow sway
      rotY =
        -0.58 +
        toStage * (Math.PI * 2 + 0.4) +
        Math.sin(t * 0.42) * 0.11 +
        lin(f, 0.28, 0.62) * 0.3 +
        handed * 1.1
      rotX = 0.24 - toStage * 0.1 - handed * 0.5
      rotZ = 0.06 * (1 - toStage)
      // In the hero the pieces stand a little apart and a few messages pass
      // through. The queue steps out for the turn (it lives in the mark's own
      // space and would whip round with it), returns in full at centre stage,
      // and thins out again as the mark hands the stage to the widget.
      const staged = ease(f, 0.265, 0.385)
      open = mix(0.25, 1, ease(f, 0.2, 0.33))
      queue =
        f < 0.2
          ? SPARSE * (1 - ease(f, 0.033, 0.105))
          : FULL * staged * (1 - ease(f, 0.58, 0.68))
      pace = mix(0.03, 0.046, staged)
      ink = window.__osonflowCine ? window.__osonflowCine.ink : ease(f, 0.105, 0.265)
      // on the stone ground it stands on something and notices the pointer;
      // both go as it lifts off toward centre stage
      grounded = 1 - ease(f, 0.026, 0.13)
      reach = grounded
      if (f > 0.3) {
        widgetLook = (widgetLook + 1) % 20
        if (widgetLook === 1 || !widgetSrc) syncWidget()
      }
    } else if (hubLive && aHub) {
      // closed and facing front, on stone: the still centre the tools turn around
      // fully docked by the time the window reaches the middle of the screen
      docked = ease(height - aHub.cy, height * 0.04, height * 0.5)
      cx = aHub.cx
      cy = aHub.cy
      size = (Math.min(aHub.w * 0.38, aHub.h * 0.8) / 0.9) * mix(0.72, 1, docked)
      rotY = (1 - docked) * 1.5 + Math.sin(t * 0.4) * 0.2
      rotX = 0.14
      grounded = docked
    } else if (aFinale) {
      // arrives turned away and apart; faces front and closes as it lands
      const arrive = ease(height - aFinale.cy, height * 0.02, height * 0.62)
      cx = aFinale.cx
      cy = aFinale.cy
      size = aFinale.size * mix(0.74, 1, arrive)
      rotY = (1 - arrive) * -2.1 + Math.sin(t * 0.38) * 0.14
      rotX = (1 - arrive) * 0.75 + 0.12
      rotZ = (1 - arrive) * -0.12
      // nothing else on stage: the page ends on the mark closing
      open = 1 - ease(arrive, 0.5, 0.96)
      ink = 1
    }

    rotY += pointer.x * 0.26
    rotX += pointer.y * 0.16

    // A pointer brought close to the mark parts its two pieces a little: the
    // one place the page answers the visitor directly rather than their scroll.
    const away = Math.hypot(pointer.px - cx, pointer.py - cy) / Math.max(1, size * 0.62)
    pointer.near += ((1 - clamp(away)) * reach - pointer.near) * 0.08
    open += pointer.near * 0.32

    // the visitor's question in flight: 0 → 1, or -1 when there is none
    let flight = -1
    if (askedAt >= 0) {
      flight = (now - askedAt) / 1000 / ASKED_SECONDS
      if (flight >= 1 || !filmLive) {
        flight = -1
        askedAt = -1
      }
    }
    // the mark parts wide to let it through
    if (flight >= 0) open = Math.max(open, ease(flight, 0, 0.16) * (1 - ease(flight, 0.82, 1)))

    const unit = WORLD_H / height // world units per CSS pixel at z = 0
    const markScale = ((size * 0.9 * unit) / MARK_WIDTH) * mix(0.55, 1, intro)
    mark.position.set(
      (cx - width / 2) * unit,
      -(cy - height / 2) * unit + Math.sin(t * 0.8) * 0.035,
      0
    )
    mark.rotation.set(rotX, rotY, rotZ)
    mark.scale.setScalar(markScale)

    // the two pieces: flown in at load, parted for the stream
    const apart = open + (1 - intro) * 7
    halves[0]?.position.set(apart * 0.17, apart * 0.2, 0)
    halves[1]?.position.set(-apart * 0.17, -apart * 0.2, 0)
    if (halves[0]) halves[0].rotation.z = (1 - intro) * 0.7
    if (halves[1]) halves[1].rotation.z = (1 - intro) * 0.7
    mark.updateMatrixWorld()

    groundColor.copy(STONE).lerp(INK, ink)
    fog.color.copy(groundColor)

    if (ground && (Math.abs(cx - irisX) > 1 || Math.abs(cy - irisY) > 1)) {
      irisX = cx
      irisY = cy
      ground.style.setProperty("--gl-ix", `${cx.toFixed(0)}px`)
      ground.style.setProperty("--gl-iy", `${cy.toFixed(0)}px`)
    }

    // the shadow lies under the mark, wide and shallow, and only on stone
    shadowMaterial.opacity = 0.3 * grounded * (1 - ink) * intro
    shadow.visible = shadowMaterial.opacity > 0.004
    if (shadow.visible) {
      shadow.position.set(mark.position.x, mark.position.y - 1.08 * markScale, -1.2)
      shadow.scale.set(3.5 * markScale, 0.62 * markScale, 1)
    }

    /* ---- the queue ---- */
    travelled = (travelled + dt * pace) % 1
    // the first messages set off once the mark has finished assembling
    const underway = ease((now - started) / 1000, 1.2, 2.3)
    for (const message of messages) {
      const present = ease(queue - message.rank, 0, 0.12) * underway
      let size = 0
      let turn = 0
      if (present > 0) {
        const u = (message.u + travelled) % 1
        // along the channel, in the mark's own space
        stream.getPointAt(u, streamPos)
        stream.getTangentAt(u, tangent)
        streamPos.applyMatrix4(mark.matrixWorld)
        localQuat.setFromAxisAngle(AXIS_Z, Math.atan2(tangent.y, tangent.x))
        streamQuat.copy(mark.quaternion).multiply(localQuat)
        // at the middle of the channel the message turns over
        turn = ease(u, 0.455, 0.545)
        // grows in at the top of the stream and away again at the bottom
        size =
          markScale *
          MESSAGE_SCALE *
          present *
          ease(u, ENTER, ENTER + 0.08) *
          (1 - ease(u, LEAVE, LEAVE + 0.08))
      }
      // the question side faces out until the card is edge-on …
      flipQuat.setFromAxisAngle(AXIS_X, turn * Math.PI)
      quaternion.copy(streamQuat).multiply(flipQuat)
      scale.setScalar(turn < 0.5 ? size : 0)
      matrix.compose(streamPos, quaternion, scale)
      message.question.setMatrixAt(message.index, matrix)
      // … and the answer side from there on
      flipQuat.setFromAxisAngle(AXIS_X, (turn - 1) * Math.PI)
      quaternion.copy(streamQuat).multiply(flipQuat)
      scale.setScalar(turn >= 0.5 ? size : 0)
      matrix.compose(streamPos, quaternion, scale)
      message.answer.setMatrixAt(message.index, matrix)
    }
    {
      // the asked message rides the same stream, start to finish, once
      const { question, answer } = sized[ASKED_SIZE]!
      let size = 0
      let turn = 0
      if (flight >= 0) {
        const glide = flight * flight * (3 - 2 * flight)
        const u = mix(small ? 0.3 : 0.2, small ? 0.7 : 0.84, glide)
        stream.getPointAt(u, streamPos)
        stream.getTangentAt(u, tangent)
        streamPos.applyMatrix4(mark.matrixWorld)
        localQuat.setFromAxisAngle(AXIS_Z, Math.atan2(tangent.y, tangent.x))
        streamQuat.copy(mark.quaternion).multiply(localQuat)
        turn = ease(u, 0.455, 0.545)
        size =
          markScale * MESSAGE_SCALE * ASKED_SCALE * ease(flight, 0, 0.1) * (1 - ease(flight, 0.9, 1))
      }
      flipQuat.setFromAxisAngle(AXIS_X, turn * Math.PI)
      quaternion.copy(streamQuat).multiply(flipQuat)
      scale.setScalar(turn < 0.5 ? size : 0)
      matrix.compose(streamPos, quaternion, scale)
      question.setMatrixAt(perSize, matrix)
      flipQuat.setFromAxisAngle(AXIS_X, (turn - 1) * Math.PI)
      quaternion.copy(streamQuat).multiply(flipQuat)
      scale.setScalar(turn >= 0.5 ? size : 0)
      matrix.compose(streamPos, quaternion, scale)
      answer.setMatrixAt(perSize, matrix)
    }
    for (const mesh of bubbleMeshes) mesh.instanceMatrix.needsUpdate = true

    /* ---- hub tiles ---- */
    for (const tile of tiles) {
      tile.group.visible = hubLive
      if (!hubLive) continue
      // each tool comes in from where it was scattered, one after another
      const settle = ease(docked * 1.5 - tile.order * 0.5, 0, 1)
      const angle = tile.angle + t * 0.15
      const swing = Math.sin(angle)
      // an orbit tipped toward the camera: in front passes below the mark,
      // behind passes above it, so the mark is never covered
      orbitPos.set(
        Math.cos(angle) * 3,
        -swing * 0.95 + Math.sin(t * 0.7 + tile.phase) * 0.05,
        swing * 1.5
      )
      position.copy(tile.scatter).lerp(orbitPos, settle).multiplyScalar(markScale).add(mark.position)
      tile.group.position.copy(position)
      tile.group.scale.setScalar(markScale * mix(0.45, 1.2, settle))
      // tiles keep facing the visitor so the logos stay readable
      tile.group.rotation.set(
        pointer.y * 0.14,
        pointer.x * 0.28 + Math.sin(t * 0.5 + tile.phase) * 0.14,
        (1 - settle) * 0.7
      )
    }

    /* ---- the widget ---- */
    const widgetOn = filmLive && handed > 0.001 && !!aStage?.live
    widget.visible = widgetOn
    if (widgetOn && aStage) {
      // as tall as the stage allows between the two lines of the claim
      const tall = small
        ? Math.min(height * 0.44, (width * 0.76) / WIDGET_ASPECT)
        : Math.min(height * 0.64, (width * 0.3) / WIDGET_ASPECT)
      widget.scale.setScalar(tall * unit * mix(0.82, 1, handed))
      // comes up from below the stage, settles at its centre, tips back at the end
      widget.position.set(
        (aStage.cx - width / 2) * unit,
        -(aStage.cy + (1 - handed) * height * 0.9 + tipped * height * 0.1 - height / 2) * unit +
          Math.sin(t * 0.7) * 0.03,
        0.4
      )
      widget.rotation.set(
        mix(0.42, 0.03, handed) + tipped * 0.55 + pointer.y * 0.1,
        mix(-0.95, -0.14, handed) + Math.sin(t * 0.45) * 0.05 + pointer.x * 0.2,
        mix(0.14, 0, handed)
      )
    }
    // the recording only runs while its screen is on stage
    if (widgetVideo) {
      if (widgetOn && widgetVideo.paused) void widgetVideo.play().catch(() => {})
      else if (!widgetOn && !widgetVideo.paused) widgetVideo.pause()
    }

    renderer.render(scene, camera)
  }

  const onContextLost = (event: Event) => event.preventDefault()
  canvas.addEventListener("webglcontextlost", onContextLost)

  canvas.style.visibility = "hidden"
  resize()
  raf = requestAnimationFrame(frame)

  return {
    destroy() {
      cancelAnimationFrame(raf)
      window.removeEventListener("pointermove", onPointer)
      window.removeEventListener("osonflow:ask", onAsk)
      canvas.removeEventListener("webglcontextlost", onContextLost)
      for (const mesh of bubbleMeshes) {
        scene.remove(mesh)
        mesh.geometry.dispose()
        mesh.dispose()
      }
      for (const half of halves) half.geometry.dispose()
      for (const tile of tiles) scene.remove(tile.group)
      for (const asset of hubAssets) asset.dispose()
      tileGeometry.dispose()
      tileMaterial.dispose()
      logoGeometry.dispose()
      scene.remove(widget)
      widgetBodyGeometry.dispose()
      widgetScreenGeometry.dispose()
      widgetBodyMaterial.dispose()
      widgetScreenMaterial.dispose()
      dropRecording()
      grainTexture.dispose()
      document.documentElement.classList.remove("gl-nohub")
      for (const texture of bubbleTextures) texture.dispose()
      bubbleSide.dispose()
      bubbleFaceLight.dispose()
      bubbleFaceDark.dispose()
      scene.remove(shadow)
      shadow.geometry.dispose()
      shadowTexture.dispose()
      shadowMaterial.dispose()
      markMaterial.dispose()
      envTarget.dispose()
      renderer.dispose()
    },
  }
}
