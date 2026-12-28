import { FAQ } from "../../../lib/site-copy"

export const Questions = () => (
  <div className="gx-faq">
    {FAQ.map(({ id, q, a }, i) => (
      <details key={id} name="faq" open={i === 0}>
        <summary>{q}</summary>
        <p>{a}</p>
      </details>
    ))}
  </div>
)
