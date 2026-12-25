const STEPS = [
  {
    name: "01 Teach",
    title: "Give it your website",
    text: "It reads your pages, price lists and policies.",
  },
  {
    name: "02 Test",
    title: "Ask it the hard ones",
    text: "Correct an answer once and it keeps the correction.",
  },
  {
    name: "03 Switch on",
    title: "Put it where they write",
    text: "One script tag on your site, then Telegram, Instagram and WhatsApp.",
  },
]

export const Steps = () => (
  <ol className="gx-steps">
    {STEPS.map(({ name, title, text }, i) => (
      <li key={name}>
        <p className="gx-label">{name}</p>
        <h3>{title}</h3>
        <p>{text}</p>
        <div aria-hidden="true" className="gx-spark" data-step={i}>
          {Array.from({ length: 12 }, (_, n) => (
            <i key={n} />
          ))}
        </div>
      </li>
    ))}
  </ol>
)
