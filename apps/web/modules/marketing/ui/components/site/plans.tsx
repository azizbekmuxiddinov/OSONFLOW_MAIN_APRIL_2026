import { appPath } from "@/lib/urls"
import { PLANS } from "../../../lib/site-copy"
import { Btn } from "./parts"

export const Plans = () => (
  <div className="gx-plans">
    {PLANS.map(({ name, price, unit, brief, cta, href, has, main }) => (
      <article data-main={main || undefined} key={name}>
        <h3 translate="no">{name}</h3>
        <p>{brief}</p>
        <p className="gx-price">
          <b>{price}</b>
          {unit ? <span>{unit}</span> : null}
        </p>
        <Btn
          href={href.startsWith("/") ? appPath(href) : href}
          tone={main ? "white" : "line"}
        >
          {cta}
        </Btn>
        <ul>
          {has.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </article>
    ))}
  </div>
)
