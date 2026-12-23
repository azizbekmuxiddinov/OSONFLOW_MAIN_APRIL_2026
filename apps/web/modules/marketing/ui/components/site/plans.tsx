"use client"

import { useState } from "react"
import Link from "next/link"

import { appPath } from "@/lib/urls"
import { Half, Lock } from "./lock"

const PLANS = [
  {
    id: "starter",
    name: "Starter",
    price: "0",
    unit: "soms/mo",
    brief: "2 seats",
    cta: "Start free",
    href: "/sign-up",
    has: [
      "1 widget & embed",
      "2 agent seats",
      "Answers from your files and website",
      "Basic analytics",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    price: "299\u00a0000",
    unit: "soms/mo",
    brief: "10 seats",
    cta: "Start free trial",
    href: "/sign-up",
    has: [
      "Everything in Starter",
      "Up to 10 agent seats",
      "Realtime voice support",
      "Routing by topic and confidence",
      "Customer memory",
      "Full analytics suite",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    price: "Custom",
    brief: "SSO and SLA",
    cta: "Talk to sales",
    href: "mailto:support@osonflow.uz",
    has: [
      "Everything in Growth",
      "SSO & advanced roles",
      "Custom integrations",
      "Dedicated routing review",
      "SLA & priority support",
    ],
  },
]

/** The two plans most shops choose between are the two halves of the mark. */
export function Plans() {
  const [all, setAll] = useState(false)
  const [starter, growth, enterprise] = PLANS
  return (
    <div className="plans">
      <Lock className="plans__lock">
        <Half side="top" tone="ask">
          <Plan plan={starter!} />
        </Half>
        <Half side="bottom" tone="answer">
          <Plan plan={growth!} />
        </Half>
      </Lock>
      <div className="plans__more">
        <h3 className="heading-5">
          <span translate="no">{enterprise!.name}</span>
        </h3>
        <p>{enterprise!.brief}</p>
        <a className="btn2 btn2--soft" href={enterprise!.href}>
          {enterprise!.cta}
        </a>
        <button
          aria-expanded={all}
          className="quiet"
          onClick={() => setAll((value) => !value)}
          type="button"
        >
          {all ? "Show less" : "See what's included"}
        </button>
      </div>
      {all ? (
        <div className="plans__all">
          {PLANS.map(({ id, name, has }) => (
            <div key={id}>
              <h4 translate="no">{name}</h4>
              <ul>
                {has.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

const Plan = ({ plan }: { plan: (typeof PLANS)[number] }) => (
  <div className="plan">
    <h3>
      <span translate="no">{plan.name}</span>
    </h3>
    <p className="plan__price">
      <span>{plan.price}</span>
      {plan.unit ? <small>{plan.unit}</small> : null}
    </p>
    <p className="plan__seats">{plan.brief}</p>
    <Link className="btn2 btn2--lg plan__go" href={appPath(plan.href)}>
      {plan.cta}
    </Link>
  </div>
)
