import { STEP_LABELS } from "../nodes/nodeIcon"
import type { NodeType } from "./types"

/**
 * Every step the builder offers, once. The library, the step picker, the
 * canvas menu and the new-step defaults all read from here, so a step has one
 * name and one description wherever it turns up.
 */
export type StepCategory = "agent" | "talk" | "listen" | "logic" | "dev"

export type StepOption = {
  type: NodeType
  label: string
  description: string
  category: StepCategory
}

const step = (
  type: NodeType,
  category: StepCategory,
  description: string
): StepOption => ({ type, category, description, label: STEP_LABELS[type] })

export type StepGroup = { id: string; label: string; steps: StepOption[] }

/** All steps, in the order somebody building a conversation reaches for them. */
export const STEP_GROUPS: StepGroup[] = [
  {
    id: "talk",
    label: "Say something",
    steps: [
      step("message", "talk", "Send a message you write."),
      step("image", "talk", "Send a picture."),
      step("card", "talk", "Show an image, text, and buttons."),
      step("carousel", "talk", "Show several cards to scroll through."),
      step("prompt", "talk", "Write one reply with AI."),
    ],
  },
  {
    id: "listen",
    label: "Ask the customer",
    steps: [
      step("buttons", "listen", "Offer buttons to press."),
      step("choice", "listen", "Go a different way for each answer."),
      step("capture", "listen", "Save one detail from the reply."),
      step("listen", "listen", "Wait for a reply and save all of it."),
    ],
  },
  {
    id: "shop",
    label: "Sell",
    steps: [
      step("products", "talk", "Show products from your shop to choose from."),
      step("order", "listen", "Collect the details and place the order."),
    ],
  },
  {
    id: "logic",
    label: "Decide what happens next",
    steps: [
      step("condition", "logic", "Go a different way when something is true."),
      step("wait", "logic", "Carry on later, or as soon as they write."),
      step("split", "logic", "Try two or more ways and see which sells."),
      step("setVariable", "logic", "Remember a value for later."),
      step("component", "logic", "Run another workflow and come back."),
      step("end", "logic", "End the conversation."),
      step("callForward", "logic", "Pass the chat to your team."),
    ],
  },
  {
    id: "agent",
    label: "Hand over to AI",
    steps: [
      step("playbook", "agent", "Let AI handle one task, then carry on."),
      step("agent", "agent", "Let your assistant take over the chat."),
      step("crew", "agent", "Have several AI workers share a task."),
      step("operator", "agent", "Let AI decide in the middle of a flow."),
      step("kbSearch", "dev", "Look something up in your knowledge base."),
    ],
  },
  {
    id: "dev",
    label: "Connect other systems",
    steps: [
      step("api", "dev", "Make an HTTP request."),
      step("integration", "dev", "Use an app you have connected."),
      step("tool", "dev", "Use one of your assistant's tools."),
      step("function", "dev", "Run code you use in several places."),
      step("mcp", "dev", "Call a tool on an MCP server."),
      step("javascript", "dev", "Run a JavaScript snippet."),
      step("customAction", "dev", "Tell your website to do something."),
    ],
  },
]

/**
 * What people call a step when they do not know its name, in the dashboard's
 * three languages. Only the step search reads these; nobody sees them.
 */
export const STEP_WORDS: Partial<Record<NodeType, string>> = {
  message: "text reply say write matn javob yozish текст ответ сказать",
  image: "photo picture gif rasm surat foto фото картинка",
  card: "product offer mahsulot taklif товар предложение",
  carousel: "gallery products slider galereya mahsulotlar галерея товары",
  prompt: "ai gpt generate reply sun'iy intellekt javob ии ответ",
  buttons: "menu options quick reply menyu variant tugma меню вариант кнопка",
  choice: "menu options intent menyu variant tanlov меню вариант выбор",
  capture:
    "ask question phone email address form savol telefon manzil anketa вопрос телефон адрес анкета",
  listen: "ask question answer wait savol javob kutish вопрос ответ ждать",
  condition: "if else branch rule agar shart если условие правило",
  setVariable:
    "variable save remember o'zgaruvchi saqlash переменная сохранить",
  component: "reuse subflow another flow boshqa jarayon другой сценарий",
  end: "finish stop close bye tugatish yakun завершить закончить стоп",
  products:
    "shop catalogue goods price list buy mahsulot tovar do'kon katalog narx sotish товар товары магазин каталог цена купить продажа",
  order:
    "buy checkout purchase cart size phone address delivery buyurtma zakaz sotib olish savat yetkazish заказ оформить купить корзина доставка",
  wait: "pause delay timer later remind sleep kutish keyin eslatma taymer пауза ждать позже напомнить таймер задержка",
  split:
    "ab test a/b compare experiment random percent sinov solishtirish foiz qaysi yaxshi тест сравнить эксперимент процент случайно",
  callForward:
    "person human handoff transfer team operator support odam xodim jamoa operator человек сотрудник команда оператор передать",
  playbook: "ai task gpt vazifa ии задача",
  agent: "ai assistant bot gpt yordamchi ии помощник бот",
  crew: "ai agents several ии несколько",
  operator: "ai decide route ии решение",
  kbSearch: "faq help articles answers savollar maqola вопросы статьи справка",
  api: "http webhook request server so'rov запрос сервер",
  integration: "app google sheets calendar crm telegram ilova приложение",
  tool: "action order booking buyurtma amal действие заказ",
  function: "code script kod код",
  mcp: "server tool server сервер",
  javascript: "code js script kod код скрипт",
  customAction: "website event page sayt сайт страница событие",
}

const ALL_STEPS = STEP_GROUPS.flatMap((group) => group.steps)

export const stepOption = (type: NodeType) =>
  ALL_STEPS.find((entry) => entry.type === type)

const pick = (...types: NodeType[]) =>
  types.map((type) => stepOption(type)).filter((entry) => entry !== undefined)

/* --- step library -----------------------------------------------------
   The short list down the side. Its first group swaps with the mode picker:
   Scripted lists the steps that send fixed content, Agentic the ones that
   hand a turn to a model. Everything else is one search away. */

export type PaletteMode = "scripted" | "agentic"

export const PALETTE_MODES: Array<{
  mode: PaletteMode
  label: string
  steps: StepOption[]
}> = [
  {
    mode: "scripted",
    label: "Scripted",
    steps: pick("message", "card", "carousel", "buttons", "listen"),
  },
  {
    mode: "agentic",
    label: "Agentic",
    steps: pick("prompt", "playbook", "crew"),
  },
]

export const PALETTE_GROUPS: StepGroup[] = [
  {
    id: "shop",
    label: "Sell",
    steps: pick("products", "order"),
  },
  {
    id: "tools",
    label: "Tools",
    steps: pick("api", "function", "integration", "mcp"),
  },
  {
    id: "logic",
    label: "Logic",
    steps: pick(
      "setVariable",
      "condition",
      "wait",
      "split",
      "operator",
      "javascript",
      "component",
      "end"
    ),
  },
]

/** Steps with a key of their own, added at the pointer. */
export const CANVAS_QUICK_ADD: Array<{ type: NodeType; key: string }> = [
  { type: "message", key: "M" },
  { type: "buttons", key: "B" },
  { type: "image", key: "I" },
]
