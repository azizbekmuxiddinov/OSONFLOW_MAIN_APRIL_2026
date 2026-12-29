// node --test packages/backend/tests/telegramChannel.test.mjs
// Every post in here is invented; none of it comes from a real channel.
import assert from "node:assert/strict"
import { registerHooks } from "node:module"
import { test } from "node:test"

// The code leaves out ".ts" in its imports, as its bundler wants.
registerHooks({
  resolve: (specifier, context, next) =>
    next(
      /^\.\.?\/.*\/[^./]+$|^\.\/[^./]+$/.test(specifier)
        ? `${specifier}.ts`
        : specifier,
      context
    ),
})

const { channelNameFrom, isTelegramPhoto, parseChannelPage, whyNoPosts } =
  await import("../convex/lib/telegramChannel.ts")
const {
  isSameProduct,
  isSoldPost,
  pricedLines,
  readCaptionPrice,
  readCaptionSizes,
} = await import("../convex/lib/channelCaption.ts")

const PHOTO = "https://cdn4.telesco.pe/file"

const post = (
  id,
  inside,
  { classes = "", date = "2026-12-20T10:00:00+00:00" } = {}
) =>
  `<div class="tgme_widget_message_wrap js-widget_message_wrap"><div class="tgme_widget_message ${classes} js-widget_message" data-post="sinov_dokon/${id}"><div class="tgme_widget_message_bubble">${inside}<span class="tgme_widget_message_meta"><a class="tgme_widget_message_date"><time datetime="${date}" class="time">10:00</time></a></span></div></div></div>`
const photo = (name) =>
  `<a class="tgme_widget_message_photo_wrap grouped_media_wrap js-message_photo" style="width:10px;background-image:url('${PHOTO}/${name}.jpg')" href="#"></a>`
const words = (html) =>
  `<div class="tgme_widget_message_text js-message_text" dir="auto">${html}</div>`
const page = (posts, more = "") =>
  `<html><div class="tgme_channel_info_header_title"><span>Sinov &amp; do&#39;kon</span></div><main data-url="/sinov_dokon"><section class="tgme_channel_history js-message_history">${more}${posts}</section></main></html>`

test("a typed channel in all the ways people write one", () => {
  for (const typed of [
    "@sinov_dokon",
    "sinov_dokon",
    "t.me/sinov_dokon",
    "https://t.me/s/sinov_dokon?before=9",
    "https://t.me/sinov_dokon/12",
    " telegram.me/sinov_dokon ",
    "sinov_dokon.t.me",
  ]) {
    assert.deepEqual(channelNameFrom(typed), { name: "sinov_dokon" }, typed)
  }
  assert.deepEqual(channelNameFrom("https://t.me/+AbCd123"), {
    problem: "private",
  })
  assert.deepEqual(channelNameFrom("t.me/joinchat/AbCd"), {
    problem: "private",
  })
  assert.deepEqual(channelNameFrom("mening do'konim"), { problem: "bad_name" })
  assert.deepEqual(channelNameFrom("https://example.com/sinov"), {
    problem: "bad_name",
  })
})

test("posts, albums, crossed-out words and the next page", () => {
  const read = parseChannelPage(
    page(
      post(
        10,
        photo("a") +
          photo("b") +
          words(
            `Etik<br/>Narxi <s>300 000</s> 250 000 so&#39;m <i class="emoji" style="background-image:url('//telegram.org/img/emoji/40/F0.png')"><b>🔥</b></i>`
          )
      ) +
        post(
          12,
          `<div class="tgme_widget_message_text js-message_reply_text">eski post</div>${words("Javob")}`
        ) +
        post(13, "Channel photo updated", { classes: "service_message" }),
      `<div><a href="/s/sinov_dokon?before=10" class="tme_messages_more js-messages_more" data-before="10"></a></div>`
    )
  )
  assert.equal(read.ok, true)
  assert.equal(read.channel.title, "Sinov & do'kon")
  assert.equal(read.older, 10)
  assert.deepEqual(
    read.posts.map((item) => item.id),
    [12, 10]
  )
  assert.equal(read.posts[0].text, "Javob")
  assert.deepEqual(read.posts[1].photos, [`${PHOTO}/a.jpg`, `${PHOTO}/b.jpg`])
  assert.equal(read.posts[1].isAlbum, true)
  assert.equal(read.posts[1].struck, "300 000")
  assert.equal(read.posts[1].text, "Etik\nNarxi 250 000 so'm 🔥")
})

test("a page we do not understand is never read as products", () => {
  const posts = [1, 2, 3]
    .map((id) => post(id, photo("a") + words("Etik 250 000 so'm")))
    .join("")
  assert.equal(parseChannelPage(page(posts)).ok, true)
  assert.deepEqual(parseChannelPage("<html>hello</html>"), {
    ok: false,
    problem: "changed",
  })
  assert.deepEqual(parseChannelPage(page("")), { ok: false, problem: "empty" })
  assert.deepEqual(
    parseChannelPage(
      page(
        posts
          .replaceAll("js-message_text", "x-text")
          .replaceAll("photo_wrap", "x-photo")
      )
    ),
    { ok: false, problem: "changed" }
  )
  assert.deepEqual(
    parseChannelPage(page(posts.replaceAll("datetime=", "data-when="))),
    { ok: false, problem: "changed" }
  )
  assert.equal(
    whyNoPosts(
      `<div class="tgme_page"><div class="tgme_page_extra">798 subscribers</div></div>`
    ),
    "no_preview"
  )
  assert.equal(
    whyNoPosts(
      `<div class="tgme_page"><div class="tgme_page_extra">52 members, 3 online</div></div>`
    ),
    "not_channel"
  )
  assert.equal(
    whyNoPosts(
      `<div class="tgme_page"><div class="tgme_page_icon"></div></div>`
    ),
    "not_found"
  )
})

test("photos come only from Telegram", () => {
  assert.equal(isTelegramPhoto(`${PHOTO}/a.jpg`), true)
  for (const url of [
    "http://cdn4.telesco.pe/a.jpg",
    "https://telesco.pe.example.com/a",
    "https://x@evil.com/telesco.pe",
    "https://127.0.0.1/a",
    "file:///etc/passwd",
    "https://cdn4.telesco.pe:8080/a",
  ]) {
    assert.equal(isTelegramPhoto(url), false, url)
  }
})

test("one plain price, or none", () => {
  const cases = [
    ["Narxi 189 000 so'm", 189_000],
    ["Ko'ylak\n189.000", 189_000],
    ["цена 1,2 млн", 1_200_000],
    ["Narxi: 2mln 200", 2_200_000],
    ["Цена 700 000\nЦЕНА СО СКИДКОЙ 550 000", 550_000],
    ["Eski narxi 250 000 so'm\nYangi narxi 199 000 so'm", 199_000],
    ["1 dona narxi: 23.000\nKarobkaga 20.000", 23_000],
    ["Narxi 189ming\nTel 901234567", 189_000],
    ["Krossovka 450 000 so'm\nOyiga 57 000 so'm", 450_000],
    ["1️⃣8️⃣9️⃣.0️⃣0️⃣0️⃣ so'm", 189_000],
    ["Narxi:\n320 000", 320_000],
    ["1 250 000 so'm yetkazib berish bepul", 1_250_000],
    ["Narxi: 295$", undefined],
    ["Narxi 189", undefined],
    ["Shampun\nTel: 90 123 45 67\n+998 (91) 234-56-78", undefined],
    ["Yostiq 205.000-275.000 сум", undefined],
    ["Narxi 99 000 so'mdan", undefined],
    ["от 99 000 сум", undefined],
    ["S 120 000 so'm\nXL 140 000 so'm", undefined],
    ["Narxi 250 000 / 400 000", undefined],
    ["Telefon 5000 mAh, 256 GB", undefined],
    ["Oylik maosh 5 000 000 so'm", undefined],
  ]
  for (const [caption, price] of cases) {
    assert.equal(readCaptionPrice(caption).price, price, caption)
  }
  assert.equal(readCaptionPrice("Narxi: 295$").note, "Narxi: 295$")
})

test("sizes only where they are called sizes", () => {
  const cases = [
    ["Размер 36_37_38_39", "36,37,38,39"],
    ["Размеры: от 40 до 43", "40,41,42,43"],
    ["razmer 40-44", "40,41,42,43,44"],
    ["Размеры: 48-56", "48,50,52,54,56"],
    ["O'lchamlari: S-XXL", "S,M,L,XL,XXL"],
    ["Razmer:\n38 39", "38,39"],
    ["Bolalar razmer 98-104", "98-104"],
    ["размер в размер", ""],
    ["Каблук 6 см, 45 дней", ""],
  ]
  for (const [caption, sizes] of cases) {
    assert.equal(readCaptionSizes(caption).join(","), sizes, caption)
  }
})

test("sold, several, and the same thing again", () => {
  const sold = (text, struck = "") => isSoldPost({ text, struck })
  assert.equal(sold("❌ SOTILDI ❌"), true)
  assert.equal(sold("Продано"), true)
  assert.equal(sold("Размер 38", "Цена 400 000"), true)
  assert.equal(sold("iPhone sotiladi"), false)
  assert.equal(sold("Shu oy 5000 dona sotildi"), false)
  assert.equal(sold("Narxi 250 000", "300 000"), false)
  assert.equal(pricedLines("Shampun narxi 20 000\nSovun narxi 10 000"), 2)

  const shoes = {
    name: "Krossovka",
    isExact: false,
    caption: "Yangi krossovka razmer 40-45 narxi 450 000",
  }
  const again = {
    ...shoes,
    caption: "Yangi krossovka razmer 40-45 narxi 390 000",
  }
  assert.equal(isSameProduct(shoes, again, false), false)
  assert.equal(isSameProduct(shoes, again, true), true)
  const phone = (name) => ({ name, isExact: true, caption: "" })
  assert.equal(
    isSameProduct(phone("iPhone 15"), phone("IPhone 15"), false),
    true
  )
  assert.equal(
    isSameProduct(phone("iPhone 15"), phone("iPhone 13"), false),
    false
  )
})
