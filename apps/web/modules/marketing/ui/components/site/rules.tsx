import type { ReactNode } from "react"

import { Rise } from "./parts"

/** Each rule takes a screen, in the colour of the one it is about. */
const RULES: { who: string; title: string; text: string; art: ReactNode }[] = [
  {
    who: "us",
    title: "It only says what your pages say",
    text: "Prices, delivery, returns: every answer comes from one of your own pages.",
    art: (
      <Rise className="gx-sheet">
        <b>Delivery</b>
        <i />
        <i />
        <mark>Couriers work on weekends too.</mark>
        <i />
        <i />
      </Rise>
    ),
  },
  {
    who: "ask",
    title: "It answers in their language",
    text: "A question in Uzbek gets an answer in Uzbek, even if the price list is in Russian.",
    art: (
      <Rise className="gx-talk">
        <div translate="no">
          <p>Yakshanba kuni yetkazib berasizmi?</p>
          <p data-us>Ha, dam olish kunlari ham.</p>
          <p>Вы доставляете по воскресеньям?</p>
          <p data-us>Да, и в выходные тоже.</p>
          <p>Do you deliver on Sundays?</p>
          <p data-us>Yes, on weekends too.</p>
        </div>
      </Rise>
    ),
  },
  {
    who: "team",
    title: "If it doesn't know, it calls you",
    text: "Your team opens the chat with everything already in it. The customer never repeats a word.",
    art: (
      <Rise className="gx-talk">
        <div>
          <p data-ask>My jacket arrived torn. What now?</p>
          <p data-us>I&apos;m passing this to a colleague.</p>
          <hr />
          <p data-team>
            Sorry about that. We&apos;ll bring a new one tomorrow.
          </p>
        </div>
      </Rise>
    ),
  },
]

export const Rules = () => (
  <ol className="gx-plates">
    {RULES.map(({ who, title, text, art }) => (
      <li data-who={who} key={who}>
        <div className="gx-rail">
          <div className="gx-plate__say">
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
          {art}
        </div>
      </li>
    ))}
  </ol>
)
