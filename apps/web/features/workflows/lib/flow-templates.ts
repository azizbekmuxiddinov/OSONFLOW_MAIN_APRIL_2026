import { groupDigits, isAvailable } from "@workspace/backend/lib/shop"
import type { OrderUpdateLanguage } from "@workspace/backend/lib/orderUpdates"

import { arrangeFlow } from "./flow-drawing"
import { newOrder, newProducts, newWait } from "./shop-steps"
import {
  WORKFLOW_SCHEMA_VERSION,
  type BlockStep,
  type NodeType,
  type ProductsNodeData,
  type WorkflowDefinition,
} from "./types"

/**
 * Ready-made flows. Each one is an ordinary workflow: it is written once here
 * in three languages, created in the language of the owner's dashboard, and
 * from then on it is theirs to change.
 */

export type FlowDefinition = WorkflowDefinition

export type FlowNeed = "products" | "promo"

type Words = Record<OrderUpdateLanguage, string>

export type FlowShop = {
  products: Array<{
    _id: string
    price: number
    isActive: boolean
    stock?: number
    options?: Array<{ name: string; stock?: number }>
  }>
  /** A code that works right now, if there is one. */
  promoCode?: string
}

type Writer = {
  say: (words: Words) => string
  shop: FlowShop
  card: (id: string, ...steps: BlockStep[]) => string
  /** `from` is a card, or "card:exit" for one of its exits. */
  wire: (from: string, to: string) => void
}

export type FlowTemplate = {
  id: string
  name: Words
  /** What it does for the shop, in one sentence. */
  about: Words
  needs: FlowNeed[]
  draw: (writer: Writer) => void
}

/* ── steps ────────────────────────────────────────────────────────────── */

const step = (type: NodeType, data: BlockStep["data"]): BlockStep => ({
  id: "",
  type,
  data,
})

const message = (text: string) =>
  step("message", { label: "Message", text, mode: "scripted", variants: [] })

const ask = (variableKey: string, prompt: string, expects?: "phone") =>
  step("capture", {
    label: "Capture",
    variableKey,
    prompt,
    ...(expects ? { expects } : {}),
  })

const choice = (
  variableKey: string,
  prompt: string,
  choices: Record<string, string>
) =>
  step("choice", {
    label: "Choice",
    variableKey,
    prompt,
    choices: Object.entries(choices).map(([id, label]) => ({ id, label })),
  })

const buttons = (labels: Record<string, string>) =>
  step("buttons", {
    label: "Buttons",
    buttons: Object.entries(labels).map(([id, label]) => ({ id, label })),
  })

const products = (data: Partial<ProductsNodeData>) =>
  step("products", newProducts(data))

const order = (promoCode = "") => step("order", newOrder({ promoCode }))

const handOver = (description: string) =>
  step("callForward", { label: "Call forward", description })

const end = (text: string) => step("end", { label: "End", message: text })

/* ── words used by more than one flow ─────────────────────────────────── */

const THANKS: Words = {
  uz: "Xaridingiz uchun rahmat!",
  ru: "Спасибо за покупку!",
  en: "Thank you for your order!",
}
const GOODBYE: Words = {
  uz: "Murojaatingiz uchun rahmat!",
  ru: "Спасибо, что написали нам!",
  en: "Thank you for writing to us!",
}
const NEWEST: Words = {
  uz: "Mana, yangi kelgan mahsulotlar:",
  ru: "Вот наши новинки:",
  en: "Here is what is new:",
}
const JUST_SOLD_OUT: Words = {
  uz: "Afsuski, bu mahsulot tugab qoldi.",
  ru: "К сожалению, этот товар закончился.",
  en: "Sorry, that one has sold out.",
}
const PERSON_FINDS_IT: Words = {
  uz: "Nima kerakligini shu yerga yozing, xodimimiz topib beradi.",
  ru: "Напишите здесь, что вам нужно, и наш сотрудник поможет найти.",
  en: "Write here what you need, and a person from our team will find it.",
}
const YES: Words = { uz: "Ha", ru: "Да", en: "Yes" }
const NO: Words = { uz: "Yo'q", ru: "Нет", en: "No" }

/** Two round sums that part this shop's own prices into cheap, middle, dear. */
const budgetsOf = ({ products: items }: FlowShop) => {
  const prices = items
    .filter((item) => item.isActive)
    .map((item) => item.price)
    .sort((left, right) => left - right)
  const roundUp = (price: number) => {
    const unit = 10 ** Math.max(3, Math.floor(Math.log10(price)))
    const half = unit / 2
    return Math.ceil(price / half) * half
  }
  const low = roundUp(prices[Math.floor(prices.length / 3)] ?? 100_000)
  const high = roundUp(prices[Math.floor((prices.length * 2) / 3)] ?? 300_000)

  return [low, high > low ? high : low * 2] as const
}

/* ── the flows ────────────────────────────────────────────────────────── */

export const FLOW_TEMPLATES: FlowTemplate[] = [
  {
    id: "find-product",
    name: {
      uz: "Mos mahsulotni topish",
      ru: "Подобрать товар",
      en: "Find the right product",
    },
    about: {
      uz: "Nima kerakligini va narxini so'raydi, mos mahsulotlarni ko'rsatadi va buyurtmani oladi.",
      ru: "Спрашивает, что нужно и на какую сумму, показывает подходящее и принимает заказ.",
      en: "Asks what they want and for how much, shows what fits and takes the order.",
    },
    needs: ["products"],
    draw: ({ say, shop, card, wire }) => {
      const [low, high] = budgetsOf(shop)
      const upTo = (sum: number) =>
        say({
          uz: `${groupDigits(sum)} so'mgacha`,
          ru: `До ${groupDigits(sum)} сум`,
          en: `Up to ${groupDigits(sum)} so'm`,
        })

      card(
        "hello",
        message(
          say({
            uz: "Assalomu alaykum! Sizga mos mahsulotni birga topamiz.",
            ru: "Здравствуйте! Поможем подобрать подходящий товар.",
            en: "Hello! Let's find the right product for you.",
          })
        ),
        ask(
          "wish",
          say({
            uz: "Nima qidiryapsiz? Bir-ikki so'z bilan yozing.",
            ru: "Что вы ищете? Напишите одним-двумя словами.",
            en: "What are you looking for? A word or two is enough.",
          })
        )
      )
      card(
        "budget",
        choice(
          "budget",
          say({
            uz: "Qancha atrofida bo'lsin?",
            ru: "На какую сумму смотрим?",
            en: "How much would you like to spend?",
          }),
          {
            low: upTo(low),
            high: upTo(high),
            any: say({
              uz: "Farqi yo'q",
              ru: "Не важно",
              en: "Any price",
            }),
          }
        )
      )
      card(
        "matches",
        products({
          source: "search",
          query: "{{wish}}",
          maxPrice: "{{budget}}",
          text: say({
            uz: "Mana, sizga mos keladiganlari:",
            ru: "Вот что вам подойдёт:",
            en: "Here is what fits:",
          }),
        })
      )
      card(
        "nothing",
        message(
          say({
            uz: "Aynan shunaqasi topilmadi.",
            ru: "Точно такого не нашлось.",
            en: "We could not find exactly that.",
          })
        )
      )
      card("newest", products({ source: "newest", text: say(NEWEST) }))
      card("order", order())
      card("sold-out", message(say(JUST_SOLD_OUT)))
      card("thanks", end(say(THANKS)))
      card("goodbye", end(say(GOODBYE)))
      card("team", handOver(say(PERSON_FINDS_IT)))

      wire("start", "hello")
      wire("hello", "budget")
      wire("budget:low", "matches")
      wire("budget:high", "matches")
      wire("budget:any", "matches")
      wire("matches:chosen", "order")
      wire("matches:none", "nothing")
      wire("nothing", "newest")
      wire("newest:chosen", "order")
      wire("newest:none", "team")
      wire("order:ordered", "thanks")
      wire("order:declined", "goodbye")
      wire("order:soldOut", "sold-out")
      wire("sold-out", "newest")
    },
  },
  {
    id: "week-offers",
    name: {
      uz: "Hafta takliflari",
      ru: "Предложения недели",
      en: "Offers of the week",
    },
    about: {
      uz: "Har bir mijozga siz tanlagan bir nechta mahsulotni ko'rsatadi va shu yerning o'zida sotadi.",
      ru: "Показывает каждому клиенту несколько выбранных вами товаров и сразу их продаёт.",
      en: "Shows every customer the few products you picked and sells them right there.",
    },
    needs: ["products"],
    draw: ({ say, shop, card, wire }) => {
      const picks = shop.products
        .filter((item) =>
          isAvailable({ ...item, name: "", options: item.options })
        )
        .filter((item) => item.isActive)
        .slice(0, 3)
        .map((item) => item._id)

      card(
        "offers",
        products({
          ...(picks.length > 0
            ? { source: "chosen", productIds: picks }
            : { source: "newest", limit: 3 }),
          text: say({
            uz: "Assalomu alaykum! Shu hafta uchun tanlaganlarimiz:",
            ru: "Здравствуйте! Мы выбрали для вас на этой неделе:",
            en: "Hello! Our picks for this week:",
          }),
        })
      )
      card(
        "other",
        message(
          say({
            uz: "Qanday yordam bera olamiz?",
            ru: "Чем вам помочь?",
            en: "How can we help you?",
          })
        ),
        buttons({
          all: say({
            uz: "Boshqa mahsulotlar",
            ru: "Другие товары",
            en: "Other products",
          }),
          question: say({
            uz: "Savolim bor",
            ru: "У меня вопрос",
            en: "I have a question",
          }),
        })
      )
      card("newest", products({ source: "newest", text: say(NEWEST) }))
      card("order", order())
      card("sold-out", message(say(JUST_SOLD_OUT)))
      card("thanks", end(say(THANKS)))
      card("goodbye", end(say(GOODBYE)))
      card(
        "team",
        handOver(
          say({
            uz: "Savolingizni yozing, xodimimiz shu yerda javob beradi.",
            ru: "Напишите ваш вопрос, наш сотрудник ответит здесь.",
            en: "Write your question, and a person from our team will answer here.",
          })
        )
      )

      wire("start", "offers")
      wire("offers:chosen", "order")
      wire("offers:none", "other")
      wire("other:all", "newest")
      wire("other:question", "team")
      wire("newest:chosen", "order")
      wire("newest:none", "team")
      wire("order:ordered", "thanks")
      wire("order:declined", "goodbye")
      wire("order:soldOut", "sold-out")
      wire("sold-out", "newest")
    },
  },
  {
    id: "first-discount",
    name: {
      uz: "Birinchi xaridga chegirma",
      ru: "Скидка на первый заказ",
      en: "First-order discount",
    },
    about: {
      uz: "Promo kodingizni aytadi va buyurtmaga o'zi qo'shadi, mijoz hech narsa termaydi.",
      ru: "Называет ваш промокод и сам добавляет его к заказу, клиенту ничего не нужно вводить.",
      en: "Tells them your promo code and adds it to the order, so they type nothing.",
    },
    needs: ["products", "promo"],
    draw: ({ say, shop, card, wire }) => {
      const code = shop.promoCode ?? ""

      card(
        "gift",
        message(
          say({
            uz: `Assalomu alaykum! Birinchi xaridingiz uchun chegirma: ${code} kodi. Uni buyurtmaga o'zimiz qo'shamiz.`,
            ru: `Здравствуйте! Дарим скидку на первую покупку: промокод ${code}. Мы сами добавим его к заказу.`,
            en: `Hello! Here is a discount on your first purchase: the code ${code}. We add it to your order ourselves.`,
          })
        ),
        products({ source: "newest", text: say(NEWEST) })
      )
      card("order", order(code))
      card(
        "sold-out",
        message(say(JUST_SOLD_OUT)),
        products({ source: "newest", text: say(NEWEST) })
      )
      card("thanks", end(say(THANKS)))
      card(
        "later",
        end(
          say({
            uz: `Mayli. ${code} kodi keyingi safar ham yordam beradi.`,
            ru: `Хорошо. Промокод ${code} пригодится и в следующий раз.`,
            en: `All right. The code ${code} will be useful next time.`,
          })
        )
      )
      card("team", handOver(say(PERSON_FINDS_IT)))

      wire("start", "gift")
      wire("gift:chosen", "order")
      wire("gift:none", "team")
      wire("order:ordered", "thanks")
      wire("order:declined", "later")
      wire("order:soldOut", "sold-out")
      wire("sold-out:chosen", "order")
      wire("sold-out:none", "team")
    },
  },
  {
    id: "which-sells",
    name: {
      uz: "Qaysi so'z ko'proq sotadi",
      ru: "Какие слова продают лучше",
      en: "Which one sells better",
    },
    about: {
      uz: "Mijozlarning yarmiga bir xil, yarmiga boshqacha salom beradi va qaysi biri ko'proq sotganini ko'rsatadi.",
      ru: "Приветствует половину клиентов одними словами, половину другими, и показывает, что продаёт лучше.",
      en: "Greets half the customers one way and half another, and shows you which sells more.",
    },
    needs: ["products"],
    draw: ({ say, card, wire }) => {
      card(
        "halves",
        step("split", {
          label: "Split",
          paths: [
            {
              id: "short",
              name: say({
                uz: "Qisqa salom",
                ru: "Короткое приветствие",
                en: "Short greeting",
              }),
              percent: 50,
            },
            {
              id: "long",
              name: say({
                uz: "Batafsil salom",
                ru: "Подробное приветствие",
                en: "Full greeting",
              }),
              percent: 50,
            },
          ],
        })
      )
      card(
        "short-hello",
        message(
          say({
            uz: "Assalomu alaykum! Sizga nima yoqadi?",
            ru: "Здравствуйте! Что вам нравится?",
            en: "Hello! What do you like?",
          })
        )
      )
      card(
        "long-hello",
        message(
          say({
            uz: "Assalomu alaykum! Yoqqanini tanlang, buyurtmani shu yerning o'zida olamiz. To'lov naqd, yetkazib berilganda.",
            ru: "Здравствуйте! Выберите, что нравится, и мы оформим заказ прямо здесь. Оплата наличными при получении.",
            en: "Hello! Choose what you like and we take the order right here. You pay in cash on delivery.",
          })
        )
      )
      card("newest", products({ source: "newest", text: say(NEWEST) }))
      card("order", order())
      card("sold-out", message(say(JUST_SOLD_OUT)))
      card("thanks", end(say(THANKS)))
      card("goodbye", end(say(GOODBYE)))
      card("team", handOver(say(PERSON_FINDS_IT)))

      wire("start", "halves")
      wire("halves:short", "short-hello")
      wire("halves:long", "long-hello")
      wire("short-hello", "newest")
      wire("long-hello", "newest")
      wire("newest:chosen", "order")
      wire("newest:none", "team")
      wire("order:ordered", "thanks")
      wire("order:declined", "goodbye")
      wire("order:soldOut", "sold-out")
      wire("sold-out", "newest")
    },
  },
  {
    id: "remind-later",
    name: {
      uz: "Keyinroq eslatish",
      ru: "Напомнить позже",
      en: "Remind me later",
    },
    about: {
      uz: "Hozir xarid qilmaydigan mijozga ertasi kuni o'sha mahsulotni eslatadi.",
      ru: "Тому, кто не готов купить сейчас, напоминает о том же товаре на следующий день.",
      en: "Reminds a customer who is not ready to buy about the same product a day later.",
    },
    needs: ["products"],
    draw: ({ say, card, wire }) => {
      card(
        "newest",
        products({
          source: "newest",
          text: say({
            uz: "Assalomu alaykum! Yangi mahsulotlarimizni ko'ring:",
            ru: "Здравствуйте! Посмотрите наши новинки:",
            en: "Hello! Have a look at what is new:",
          }),
        })
      )
      card(
        "when",
        message(
          say({
            uz: "{{product}}, narxi {{price}}. Qanday qilamiz?",
            ru: "{{product}}, цена {{price}}. Как поступим?",
            en: "{{product}}, {{price}}. What shall we do?",
          })
        ),
        buttons({
          now: say({
            uz: "Hozir buyurtma beraman",
            ru: "Заказать сейчас",
            en: "Order now",
          }),
          later: say({
            uz: "Ertaga eslating",
            ru: "Напомните завтра",
            en: "Remind me tomorrow",
          }),
        })
      )
      card(
        "pause",
        message(
          say({
            uz: "Xo'p, ertaga shu yerga yozamiz.",
            ru: "Хорошо, завтра напишем вам здесь.",
            en: "All right, we will write to you here tomorrow.",
          })
        ),
        step("wait", newWait({ amount: 1, unit: "days" }))
      )
      card(
        "reminder",
        message(
          say({
            uz: "Assalomu alaykum! {{product}} haqida eslatishimizni so'ragan edingiz. Buyurtma berasizmi?",
            ru: "Здравствуйте! Вы просили напомнить про {{product}}. Оформим заказ?",
            en: "Hello! You asked us to remind you about {{product}}. Shall we order it?",
          })
        ),
        buttons({ yes: say(YES), no: say(NO) })
      )
      card(
        "back",
        message(
          say({
            uz: "{{product}} ni hozir buyurtma berasizmi?",
            ru: "Оформим {{product}} сейчас?",
            en: "Shall we order {{product}} now?",
          })
        ),
        buttons({ yes: say(YES), no: say(NO) })
      )
      card("order", order())
      card("thanks", end(say(THANKS)))
      card("goodbye", end(say(GOODBYE)))
      card("team", handOver(say(PERSON_FINDS_IT)))

      wire("start", "newest")
      wire("newest:chosen", "when")
      wire("newest:none", "team")
      wire("when:now", "order")
      wire("when:later", "pause")
      wire("pause:time", "reminder")
      wire("pause:wrote", "back")
      wire("reminder:yes", "order")
      wire("reminder:no", "goodbye")
      wire("back:yes", "order")
      wire("back:no", "goodbye")
      wire("order:ordered", "thanks")
      wire("order:declined", "goodbye")
      wire("order:soldOut", "team")
    },
  },
  {
    id: "before-delivery",
    name: {
      uz: "Yetkazishdan oldin so'rash",
      ru: "Уточнить перед доставкой",
      en: "Ask before a delivery",
    },
    about: {
      uz: "Buyurtma raqami, qulay vaqt va mo'ljalni so'raydi, kuryer adashmaydi va kutib qolmaydi.",
      ru: "Спрашивает номер заказа, удобное время и ориентир, чтобы курьер не искал и не ждал.",
      en: "Asks the order number, a good time and a landmark, so the courier never searches or waits.",
    },
    needs: [],
    draw: ({ say, card, wire }) => {
      card(
        "which",
        message(
          say({
            uz: "Assalomu alaykum! Yetkazib berish uchun uchta savolimiz bor.",
            ru: "Здравствуйте! Чтобы доставить заказ, уточним три вещи.",
            en: "Hello! We have three questions about your delivery.",
          })
        ),
        ask(
          "deliveryOrder",
          say({
            uz: "Buyurtma raqamingizni yozing.",
            ru: "Напишите номер заказа.",
            en: "What is your order number?",
          })
        )
      )
      card(
        "time",
        choice(
          "deliveryTime",
          say({
            uz: "Qaysi vaqt qulay?",
            ru: "Какое время вам удобно?",
            en: "What time suits you?",
          }),
          {
            morning: say({
              uz: "Tushgacha",
              ru: "До обеда",
              en: "Before noon",
            }),
            afternoon: say({
              uz: "Tushdan keyin",
              ru: "После обеда",
              en: "In the afternoon",
            }),
            evening: say({
              uz: "Kechqurun",
              ru: "Вечером",
              en: "In the evening",
            }),
          }
        )
      )
      card(
        "landmark",
        ask(
          "landmark",
          say({
            uz: "Uyingizni qanday topamiz? Mo'ljal yozing, masalan: maktab yonida.",
            ru: "Как вас найти? Напишите ориентир, например: рядом со школой.",
            en: "How do we find you? Write a landmark, for example: next to the school.",
          })
        ),
        handOver(
          say({
            uz: "Yozib oldik: {{deliveryOrder}}-buyurtma, {{deliveryTime}}, mo'ljal: {{landmark}}. Xodimimiz shu yerda tasdiqlaydi.",
            ru: "Записали: заказ {{deliveryOrder}}, {{deliveryTime}}, ориентир: {{landmark}}. Наш сотрудник подтвердит здесь.",
            en: "Noted: order {{deliveryOrder}}, {{deliveryTime}}, landmark: {{landmark}}. A person from our team will confirm here.",
          })
        )
      )

      wire("start", "which")
      wire("which", "time")
      wire("time:morning", "landmark")
      wire("time:afternoon", "landmark")
      wire("time:evening", "landmark")
    },
  },
  {
    id: "call-back",
    name: {
      uz: "Raqam qoldiring, qo'ng'iroq qilamiz",
      ru: "Оставьте номер, мы позвоним",
      en: "Leave your number and we call",
    },
    about: {
      uz: "Ism, telefon va qulay vaqtni oladi va suhbatni jamoangizga beradi.",
      ru: "Берёт имя, телефон и удобное время и передаёт диалог вашей команде.",
      en: "Takes a name, a phone number and a good time, then hands the chat to your team.",
    },
    needs: [],
    draw: ({ say, card, wire }) => {
      card(
        "hello",
        message(
          say({
            uz: "Assalomu alaykum! Raqamingizni qoldiring, o'zimiz qo'ng'iroq qilamiz.",
            ru: "Здравствуйте! Оставьте номер, и мы вам перезвоним.",
            en: "Hello! Leave your number and we will call you.",
          })
        ),
        ask(
          "name",
          say({
            uz: "Ismingiz nima?",
            ru: "Как вас зовут?",
            en: "What is your name?",
          })
        ),
        ask(
          "phone",
          say({
            uz: "{{name}}, telefon raqamingizni yozing. Masalan: 90 123 45 67.",
            ru: "{{name}}, напишите ваш номер. Например: 90 123 45 67.",
            en: "{{name}}, what is your phone number? For example: 90 123 45 67.",
          }),
          "phone"
        )
      )
      card(
        "when",
        choice(
          "callTime",
          say({
            uz: "Qachon qo'ng'iroq qilaylik?",
            ru: "Когда вам позвонить?",
            en: "When should we call?",
          }),
          {
            soon: say({
              uz: "Imkoni bilan tezroq",
              ru: "Как можно скорее",
              en: "As soon as you can",
            }),
            day: say({
              uz: "Kunduzi",
              ru: "Днём",
              en: "During the day",
            }),
            evening: say({
              uz: "Kechqurun",
              ru: "Вечером",
              en: "In the evening",
            }),
          }
        )
      )
      card(
        "team",
        handOver(
          say({
            uz: "Rahmat, {{name}}! {{phone}} raqamiga qo'ng'iroq qilamiz. Qulay vaqt: {{callTime}}.",
            ru: "Спасибо, {{name}}! Позвоним на номер {{phone}}. Удобное время: {{callTime}}.",
            en: "Thank you, {{name}}! We will call {{phone}}. Good time: {{callTime}}.",
          })
        )
      )

      wire("start", "hello")
      wire("hello", "when")
      wire("when:soon", "team")
      wire("when:day", "team")
      wire("when:evening", "team")
    },
  },
  {
    id: "return-exchange",
    name: {
      uz: "Qaytarish yoki almashtirish",
      ru: "Возврат или обмен",
      en: "Return or exchange",
    },
    about: {
      uz: "Buyurtma raqami, sababi va nima kerakligini so'raydi, jamoangiz tayyor arizani ko'radi.",
      ru: "Спрашивает номер заказа, причину и чего хочет клиент, и ваша команда видит готовую заявку.",
      en: "Asks the order number, the reason and what they want, so your team sees a finished request.",
    },
    needs: [],
    draw: ({ say, card, wire }) => {
      card(
        "which",
        message(
          say({
            uz: "Assalomu alaykum! Qaytarish yoki almashtirishda yordam beramiz.",
            ru: "Здравствуйте! Поможем с возвратом или обменом.",
            en: "Hello! We will help you return or exchange it.",
          })
        ),
        ask(
          "returnOrder",
          say({
            uz: "Buyurtma raqamingizni yozing.",
            ru: "Напишите номер заказа.",
            en: "What is your order number?",
          })
        )
      )
      card(
        "why",
        choice(
          "reason",
          say({
            uz: "Nima bo'ldi?",
            ru: "Что случилось?",
            en: "What happened?",
          }),
          {
            size: say({
              uz: "O'lchami to'g'ri kelmadi",
              ru: "Не подошёл размер",
              en: "Wrong size",
            }),
            broken: say({
              uz: "Nuqsoni bor",
              ru: "Есть дефект",
              en: "It is damaged",
            }),
            other: say({
              uz: "Yoqmadi",
              ru: "Не понравилось",
              en: "I do not like it",
            }),
          }
        )
      )
      card(
        "photo",
        ask(
          "defect",
          say({
            uz: "Nuqsonini yozing yoki rasmini yuboring.",
            ru: "Опишите дефект или пришлите фото.",
            en: "Describe the damage or send a photo.",
          })
        )
      )
      card(
        "what",
        choice(
          "returnWish",
          say({
            uz: "Nima qilaylik?",
            ru: "Что вы хотите?",
            en: "What would you like?",
          }),
          {
            swap: say({
              uz: "Almashtirish",
              ru: "Обменять",
              en: "Exchange it",
            }),
            refund: say({
              uz: "Pulni qaytarish",
              ru: "Вернуть деньги",
              en: "Get my money back",
            }),
          }
        )
      )
      card(
        "team",
        handOver(
          say({
            uz: "Yozib oldik: {{returnOrder}}-buyurtma, sababi: {{reason}}, so'rovingiz: {{returnWish}}. Xodimimiz shu yerda javob beradi.",
            ru: "Записали: заказ {{returnOrder}}, причина: {{reason}}, запрос: {{returnWish}}. Наш сотрудник ответит здесь.",
            en: "Noted: order {{returnOrder}}, reason: {{reason}}, request: {{returnWish}}. A person from our team will answer here.",
          })
        )
      )

      wire("start", "which")
      wire("which", "why")
      wire("why:size", "what")
      wire("why:broken", "photo")
      wire("why:other", "what")
      wire("photo", "what")
      wire("what:swap", "team")
      wire("what:refund", "team")
    },
  },
]

/** One flow, written in this language and laid out on the canvas. */
export const buildFlow = (
  template: FlowTemplate,
  language: OrderUpdateLanguage,
  shop: FlowShop
): FlowDefinition => {
  const nodes: FlowDefinition["nodes"] = [
    {
      id: "start",
      type: "start",
      position: { x: 420, y: 260 },
      data: { label: "Start" },
    },
  ]
  const edges: FlowDefinition["edges"] = []

  template.draw({
    say: (words) => words[language],
    shop,
    card: (id, ...steps) => {
      nodes.push({
        id,
        type: "block",
        position: { x: 0, y: 0 },
        data: {
          label: "Block",
          steps: steps.map((entry, index) => ({
            ...entry,
            id: `${id}-${index + 1}`,
          })),
        },
      })
      return id
    },
    wire: (from, to) => {
      const [source = "", exit] = from.split(":")
      edges.push({
        id: `${from}-${to}`,
        source,
        target: to,
        ...(exit ? { sourceHandle: exit } : {}),
      })
    },
  })

  return arrangeFlow({
    schemaVersion: WORKFLOW_SCHEMA_VERSION,
    name: template.name[language],
    description: template.about[language],
    nodes,
    edges,
  })
}
