/**
 * Words customers use for the same thing. A shop writes "Krossovka", a customer
 * asks for "кроссовки", "krasofka" or "sneakers": the endings and the wrong
 * letters are worked out below, and only the words that share no letters have
 * to be listed. Everything here is written the way `normalizeWords` leaves it:
 * small Latin letters, no apostrophes, q as k and w as v.
 */

/** Each line is one thing. A word may stand on several lines. */
const SAME_THING = `
krossovka sneaker kedi kedy trainer
futbolka mayka tshirt
koylak rubashka shirt sorochka
koylak platye plate dress sarafan
kurtka jacket puhovik kamzul vetrovka
palto coat plash
shim bryuki shtani pants trousers
jinsi djinsi jeans
shorti shortik shorts
yubka skirt
sviter kofta jemper jumper sweater pulover
hudi tolstovka hoodie svitshot
kostyum suit
kombinezon jumpsuit
pijama pajamas
paypok noski noska socks
ichkiyim nijneye bele underwear
poyabzal poyafzal obuv shoes oyokkiyim
tufli tuflya heels
etik sapogi sapog botinki botinka boots
shippak tapochki tapki slippers shlepki
sandal sandali bosonojki sandals
sumka bag sumochka
ryukzak backpack portfel
hamyon koshelek kosheleok wallet portmone
soat chasi chasy watch
kozoynak ochki glasses sunglasses
kepka beysbolka cap
shapka telpak hat
doppi tyubeteyka
sharf romol platok scarf
kolkop perchatki gloves
kamar remen belt poyas
soyabon zontik zont umbrella
atir duhi parfyum parfum perfume tualetniyvoda
labboyok pomada lipstick
shampun shampoo
sovun milo soap
krem cream
uzuk kolso ring
zirak sergi earrings
bilakuzuk braslet bracelet
zanjir sepochka chain
kulokchin naushnik earphones headphones airpods
telefon smartfon phone smartphone
gilof chehol case
kuvvatlagich zaryadka zaryadnik charger
kolonka dinamik speaker
muzlatgich holodilnik fridge refrigerator
changyutgich pilesos vacuum
kiryuvishmashinasi stiralka stiralniymashina
dazmol utyug iron
soch kuritgich fen hairdryer
televizor tv
konditsioner kondisioner
choynak chaynik kettle teapot
pichok noj knife
kozon kastryulya skovoroda pan pot
kosa piyola tarelka plate dish posuda idish
choyshab postelnoyebele prostinya bedding
sochik polotense towel
yostik podushka pillow
korpa odeyalo blanket
gilam kovyor kover palas carpet rug
parda shtora shtori curtain
stol table
stul kreslo chair
divan sofa
karavot krovat bed
chirok lampa lamp svetilnik
oyinchok igrushka toy
kogirchok kukla doll
koptok myach ball
aravacha kolyaska stroller
velosiped velik bicycle bike
kitob kniga book
daftar tetrad notebook
sovga podarok gift
guldasta buket gul flowers bouquet
shirinlik sladosti konfet sweets candy
tort cake
asal myod honey
`

/** "Shoes" also means trainers and boots; asking for boots means only boots. */
const KINDS: Record<string, string> = {
  poyabzal: "krossovka tufli etik shippak sandal",
  kiyim:
    "futbolka koylak kurtka palto shim jinsi shorti yubka sviter hudi kostyum kombinezon pijama",
  odejda:
    "futbolka koylak kurtka palto shim jinsi shorti yubka sviter hudi kostyum kombinezon pijama",
}

/** Words that describe, in both languages: they help to choose between two. */
const SAME_LOOK = `
ok beliy belaya white
kora chyorniy cherniy chyornaya black
kizil krasniy krasnaya red
kok siniy sinyaya goluboy blue
yashil zelyoniy green
sarik jyoltiy yellow
kulrang seriy grey gray
jigarrang korichneviy brown
pushti rozoviy pink
charm kojaniy kojaniye koja leather teri
jun sherstyanoy sherst wool
paxta hlopok cotton
kishki zimniy zimnyaya winter
yozgi letniy letnyaya letneye summer
bolalar detskiy detskaya bola detey kids
ayollar jenskiy jenskaya jenskiye women
erkaklar mujskoy mujskaya mujskiye men
sport sportivniy sports
simsiz besprovodniy wireless
`

/** Written as two words, meant as one. */
const PHRASES: Array<[RegExp, string]> = [
  [/\boyo[kg] kiyim(?=\p{L}*)/gu, "oyokkiyim"],
  [/\bkoz oyna/gu, "kozoyna"],
  [/\bpostelno\p{L}* bel\p{L}*/gu, "postelnoyebele"],
  [/\blab boyo[kg]\p{L}*/gu, "labboyok"],
  [/\b(?:kir yuvish mashina\p{L}*|stiraln\p{L}+ mashin\p{L}*)/gu, "stiralka"],
  [/\bsoch kuritgich/gu, "fen"],
  [/\bich kiyim/gu, "ichkiyim"],
  [/\bbosh kiyim/gu, "shapka"],
  [/\bt shirt/gu, "tshirt"],
  [/\btualetnaya voda/gu, "atir"],
]

/** Said around the thing itself, and never the thing. */
const TALK = new Set(
  `bor bormi bormikan yok kerak kerakmi edi menga manga bizga sizda sizlarda siz sizlar olmokchiman olmokchi izlayapman kidiryapman korsating korsat narhi narxi narh kancha kanaka nechpul necha pul iltimos rang rangi rangli razmer razmeri salom assalomu alaykum va ham bilan uchun yoki shu bu ha yoq qani rahmat hop hopmi
est li yest svet sveta sveti skolko stoit sena seni kakaya kakoy kakiye u vas vam mne nam nujen nujna nujni nujno hochu hotel ishu pokajite pojaluysta i ili na dlya s v so zdravstvuyte privet da net
do you have the a an i need want to looking for how much is are any please some with and or in of my price hello hi yes no`
    .split(/\s+/)
    .filter(Boolean)
)

const UZBEK_ENDINGS =
  "larimizni laringizni larining laridan larning lardan larimi larmi ngizni ngiz ingizni ingiz imizni imiz ining ining larni larga larda lari lar ning niki dan mi ni ga ka da si cha im i"
const RUSSIAN_ENDINGS =
  "yami ami yah ah ogo ego omu ymi imi iye aya yaya oye eye oy ey iy om em ov ev am ku ki ka ok ek u e a y o"
const ENDINGS = Array.from(
  new Set(`${UZBEK_ENDINGS} ${RUSSIAN_ENDINGS}`.split(" "))
).sort((left, right) => right.length - left.length)

/** Enough letters to still be the word it was. */
const MIN_STEM = 4

/**
 * One spelling for the letters people mix up: x and h, ts and s, dj and j, a
 * doubled letter, and the f heard for v before another consonant.
 */
const soften = (word: string) =>
  word
    .replace(/kh|x/g, "h")
    .replace(/zh|dj/g, "j")
    .replace(/ts/g, "s")
    .replace(/yo/g, "o")
    .replace(/iy|yi|y$/g, "i")
    .replace(/v(?=[kstpchfh])/g, "f")
    .replace(/(\D)\1+/g, "$1")

const stemsOf = (word: string) => {
  const stems = new Set([word])

  for (const ending of ENDINGS) {
    for (const stem of [...stems]) {
      if (stem.length - ending.length >= MIN_STEM && stem.endsWith(ending)) {
        stems.add(stem.slice(0, -ending.length))
      }
    }
  }

  // "Ko'ylak" is "ko'ylagi" as soon as it belongs to somebody.
  for (const stem of [...stems]) {
    if (stem !== word && stem.endsWith("g")) {
      stems.add(`${stem.slice(0, -1)}k`)
    }
  }

  return stems
}

const hasDigit = (word: string) => /\d/.test(word)

/** How many letters may be wrong, missing or swapped. None in a short word. */
const slack = (length: number) => (length >= 8 ? 2 : length >= 5 ? 1 : 0)

/** Letters to change, add, drop or swap to turn one word into the other. */
const isWithin = (left: string, right: string, most: number) => {
  if (left[0] !== right[0] || Math.abs(left.length - right.length) > most) {
    return false
  }

  let before: number[] = []
  let above = Array.from({ length: right.length + 1 }, (_, index) => index)

  for (let row = 1; row <= left.length; row += 1) {
    const current = [row]

    for (let column = 1; column <= right.length; column += 1) {
      const isSame = left[row - 1] === right[column - 1]
      let cost = Math.min(
        above[column]! + 1,
        current[column - 1]! + 1,
        above[column - 1]! + (isSame ? 0 : 1)
      )

      if (
        row > 1 &&
        column > 1 &&
        left[row - 1] === right[column - 2] &&
        left[row - 2] === right[column - 1]
      ) {
        cost = Math.min(cost, before[column - 2]! + 1)
      }

      current.push(cost)
    }

    if (Math.min(...current) > most) {
      return false
    }

    before = above
    above = current
  }

  return above[right.length]! <= most
}

export type SearchWord = {
  word: string
  /** Read once: with its endings off. */
  stems: Set<string>
  /** The things and looks it names. */
  meanings: Set<string>
  /** Wider words only: what else they cover. */
  covers: Set<string>
}

const MEANINGS = new Map<string, Set<string>>()

for (const [index, line] of `${SAME_THING}\n${SAME_LOOK}`
  .split("\n")
  .entries()) {
  for (const word of line.split(" ").filter(Boolean)) {
    for (const stem of stemsOf(soften(word))) {
      MEANINGS.set(stem, (MEANINGS.get(stem) ?? new Set()).add(String(index)))
    }
  }
}

const MEANING_KEYS = Array.from(MEANINGS.keys()).filter(
  (key) => key.length >= 5
)

const meaningsOf = (stems: Set<string>) => {
  for (const stem of stems) {
    const found = MEANINGS.get(stem)

    if (found) {
      return found
    }
  }

  const [word] = stems
  const near =
    word && word.length >= 6
      ? MEANING_KEYS.find((key) => isWithin(word, key, slack(key.length)))
      : undefined

  return (near && MEANINGS.get(near)) || new Set<string>()
}

const COVERS = new Map(
  Object.entries(KINDS).flatMap(([word, kinds]) => {
    const covered = new Set(
      kinds.split(" ").flatMap((kind) => [...meaningsOf(stemsOf(soften(kind)))])
    )

    return [...meaningsOf(stemsOf(soften(word))), word].map(
      (key) => [key, covered] as const
    )
  })
)

const NOTHING = new Set<string>()

/** The same few hundred words come back on every search of a shop. */
const known = new Map<string, SearchWord>()
const MOST_KNOWN = 5000

const read = (word: string): SearchWord => {
  const found = known.get(word)

  if (found) {
    return found
  }

  const soft = soften(word)
  const isNumber = hasDigit(word)
  const stems = isNumber ? new Set([soft]) : stemsOf(soft)
  const meanings = isNumber ? NOTHING : meaningsOf(stems)
  const result = {
    word: soft,
    stems,
    meanings,
    covers:
      [...meanings, word]
        .map((key) => COVERS.get(key))
        .find((covered) => covered !== undefined) ?? NOTHING,
  }

  if (known.size >= MOST_KNOWN) {
    known.clear()
  }

  known.set(word, result)

  return result
}

/** Text already through `normalizeWords`, ready to be compared. */
export const readWords = (normalized: string): SearchWord[] =>
  PHRASES.reduce((text, [from, to]) => text.replace(from, to), normalized)
    .split(" ")
    .filter(Boolean)
    .map(read)

/** The words that say what is wanted, without "do you have" around them. */
export const readQuery = (normalized: string) => {
  const all = normalized.split(" ").filter(Boolean)
  const wanted = all.filter((word) => !TALK.has(word))

  return readWords((wanted.length ? wanted : all).join(" "))
}

const share = (left: Set<string>, right: Set<string>) => {
  for (const item of left) {
    if (right.has(item)) {
      return true
    }
  }

  return false
}

/**
 * How sure it is that both words mean the same thing: 1 is the same word, 0 is
 * not at all. The same word always beats a guess, and a guess is only made
 * where there are letters enough to tell.
 */
export const likeness = (
  wanted: SearchWord,
  word: SearchWord,
  { withTypos = true }: { withTypos?: boolean } = {}
) => {
  if (wanted.word === word.word) {
    return 1
  }

  // Numbers are sizes and models: 42 is not 420.
  if (hasDigit(wanted.word) || hasDigit(word.word)) {
    return 0
  }

  if (share(wanted.stems, word.stems)) {
    return 0.9
  }

  if (
    wanted.word.length >= 3 &&
    word.word.startsWith(wanted.word) &&
    (wanted.word.length >= 4 || word.word.length <= 4)
  ) {
    return 0.8
  }

  if (share(wanted.meanings, word.meanings)) {
    return 0.7
  }

  if (withTypos) {
    const most = slack(Math.min(wanted.word.length, word.word.length))

    if (most > 0) {
      for (const left of wanted.stems) {
        for (const right of word.stems) {
          if (
            Math.min(left.length, right.length) >= 5 &&
            isWithin(
              left,
              right,
              Math.min(most, slack(Math.min(left.length, right.length)))
            )
          ) {
            return 0.6
          }
        }
      }
    }
  }

  return share(wanted.covers, word.meanings) ? 0.5 : 0
}
