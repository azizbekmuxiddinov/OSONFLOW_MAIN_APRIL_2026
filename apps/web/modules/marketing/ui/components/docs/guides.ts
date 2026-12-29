import type { StepClip } from "../site/clip-times"

type Step = { title: string; body: string }

/**
 * What to do, step by step, beside the clip that shows it. A step starts when
 * its moment in the clip does (site/clip-times.ts), so keep them in order. The
 * words are the dashboard's own.
 */
export const GUIDES = {
  answers: [
    {
      title: "A customer asks",
      body: "On your website or in a messenger, at any hour.",
    },
    {
      title: "The assistant answers",
      body: "Only from what you taught it, in the customer's language.",
    },
    {
      title: "They ask again",
      body: "It remembers the chat, so nobody has to repeat themselves.",
    },
  ],
  aisetup: [
    {
      title: "Give it your website address",
      body: "It reads the pages the way a customer would.",
    },
    {
      title: "Answer a few questions",
      body: "Only what your website doesn't say. Skip any of them.",
    },
    {
      title: "Check it and save",
      body: "It becomes a draft. Customers see nothing until you publish.",
    },
  ],
  knowledge: [
    { title: "Press Add content", body: "It is on the Knowledge page." },
    {
      title: "Give it a page or a document",
      body: "Name a category, so you can find it later.",
    },
    {
      title: "Save it",
      body: "The assistant reads it and starts answering from it.",
    },
    {
      title: "Test it",
      body: "Ask like a customer. You see the answer and its source.",
    },
  ],
  teach: [
    {
      title: "Read what it picked out",
      body: "Answers your team gave in chats, ready to check.",
    },
    {
      title: "Approve the good ones",
      body: "Edit the text if you like, then press Teach the assistant.",
    },
    {
      title: "Fill the gaps",
      body: "Couldn't answer lists what it didn't know. Write each answer once.",
    },
  ],
  install: [
    {
      title: "Choose how your site is built",
      body: "Not sure? Keep Any website. It works with most site builders.",
    },
    {
      title: "Copy the code",
      body: "Your organization is already filled in.",
    },
    {
      title: "Paste it on your site",
      body: "The chat button appears in the corner of every page.",
    },
  ],
  widget: [
    {
      title: "Choose what to change",
      body: "Behaviour, texts, brand kit, launcher, help centre or voice.",
    },
    { title: "Pick a look", body: "The preview changes as you click." },
    {
      title: "Publish",
      body: "Customers see it right away. You can return to any earlier version.",
    },
  ],
  telegram: [
    {
      title: "Create a bot",
      body: "Open BotFather in Telegram, send /newbot and follow its questions.",
    },
    {
      title: "Paste the token it sends you",
      body: "Keep it private. Anyone with it controls your bot.",
    },
    {
      title: "Connect",
      body: "Write to your bot to check. The chat lands in your inbox.",
    },
  ],
  voiceon: [
    { title: "Open Voice", body: "It is in the Widget settings." },
    {
      title: "Switch the voice on",
      body: "Under it, choose the voice your customers will hear.",
    },
    {
      title: "Publish",
      body: "Your widget now takes calls instead of typed messages.",
    },
  ],
  inbox: [
    {
      title: "Open a chat that waits for you",
      body: "The assistant hands over what it can't answer.",
    },
    {
      title: "Write your answer",
      body: "From then on the customer hears only from your team.",
    },
    {
      title: "Mark it resolved",
      body: "It moves to Resolved, where you can always read it again.",
    },
  ],
  calls: [
    { title: "Open a call", body: "Every spoken conversation is kept here." },
    {
      title: "Read what was said",
      body: "Word for word, with the time and the page it started on.",
    },
  ],
  followups: [
    {
      title: "Switch on automatic messages",
      body: "When a customer goes quiet, the assistant writes to them once.",
    },
    {
      title: "Write a broadcast",
      body: "Put {name} in the text and each person sees their own name.",
    },
    { title: "Send it", body: "You see how many people it has reached." },
  ],
  alerts: [
    {
      title: "Connect your Telegram",
      body: "Press Start in our bot. Everyone on the team connects their own.",
    },
    {
      title: "Choose what to hear about",
      body: "A customer who needs a person, a new lead, an order.",
    },
    {
      title: "Answer from Telegram",
      body: "Reply to the alert and the customer gets your answer.",
    },
  ],
  reports: [
    {
      title: "Start with the numbers",
      body: "How many chats came in, and how many the assistant finished alone.",
    },
    {
      title: "Look at a day",
      body: "Point at a bar to see how that day's chats ended.",
    },
    {
      title: "Read how customers felt",
      body: "Their rating and their own words after the chat.",
    },
  ],
  products: [
    { title: "Press Add product", body: "Or paste a whole list at once." },
    {
      title: "Fill in the name, price and stock",
      body: "Add sizes or colours if you have them.",
    },
    {
      title: "Save it",
      body: "The assistant offers it in the chat at exactly this price.",
    },
  ],
  orders: [
    {
      title: "An order comes in",
      body: "The assistant took it in the chat: product, address and phone.",
    },
    {
      title: "Mark it as sent",
      body: "The customer is told it's on the way.",
    },
    {
      title: "Open it for the details",
      body: "Call the customer or open the chat it came from.",
    },
  ],
  promo: [
    { title: "Name the code", body: "Short and easy to type." },
    {
      title: "Set the discount and limits",
      body: "A percent or an amount, the last day, how many times.",
    },
    {
      title: "Create it and share it yourself",
      body: "The assistant accepts the code but never brings it up first.",
    },
  ],
  services: [
    { title: "Add what people can book", body: "Its name, length and price." },
    { title: "Set your hours", body: "Switch off the days you are closed." },
    {
      title: "Choose the reminder",
      body: "It goes to the same chat before the visit.",
    },
  ],
  bookings: [
    {
      title: "A booking comes in",
      body: "The assistant offered only the times you are free.",
    },
    {
      title: "Run your day",
      body: "Mark who came and who did not.",
    },
  ],
  customers: [
    {
      title: "Find the person",
      body: "See who bought, who only wrote and who went quiet.",
    },
    {
      title: "Open their card",
      body: "Their orders, their chats and what they have spent.",
    },
    {
      title: "Add a tag and a note",
      body: "Only your team sees the note. The assistant never does.",
    },
  ],
  leads: [
    {
      title: "See who left their details",
      body: "And whether they are still waiting for your reply.",
    },
    {
      title: "Open one",
      body: "How to reach them, and the page that brought them to you.",
    },
  ],
  memory: [
    { title: "Choose a customer", body: "Anyone who has written before." },
    {
      title: "Read what it remembers",
      body: "Their size, their address, what they asked and how it ended.",
    },
  ],
  tools: [
    {
      title: "See what it can do already",
      body: "Searching your knowledge and calling your team are built in.",
    },
    {
      title: "Pick a tool and press Add",
      body: "Google Calendar, Google Sheets, Slack, email and more.",
    },
    {
      title: "Finish the setup",
      body: "It asks only for what this tool needs.",
    },
  ],
  workflow: [
    {
      title: "Place the steps",
      body: "Drag them where you like. The lines show what comes next.",
    },
    { title: "Press Run", body: "A test chat opens beside the canvas." },
    {
      title: "Answer like a customer",
      body: "When every path works, publish it.",
    },
  ],
  transfer: [
    {
      title: "Create a copy",
      body: "Your whole setup in one file. Customer chats stay where they are.",
    },
    {
      title: "Keep it safe",
      body: "It can hold your API keys. Share it only with people you trust.",
    },
    {
      title: "Bring it in",
      body: "Add the file in the other organization and check it before you import.",
    },
  ],
} satisfies Partial<Record<StepClip, Step[]>>
