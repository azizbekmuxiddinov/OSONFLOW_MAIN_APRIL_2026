import { ask, httpJob } from "./helpers"
import type { ToolJob } from "./types"

const TEAM_WORDS = {
  title: "Alert your team",
  say: "My order arrived broken.",
}

const EMAIL_WORDS = {
  title: "Send an email",
  say: "Can you email me the price list?",
}

const PHONE = "Customer's phone number"
const PHONE_HINT =
  "Destination phone number in E.164 format, e.g. +14155550123."

const emailAsks = (body: string) => [
  ask("to", "Customer's email", "Recipient email address."),
  ask("subject", "Subject", "Subject line of the email."),
  ask("body", "Message", body),
]

/** Alerting the team, and writing to customers outside the chat. */
export const messagingJobs: ToolJob[] = [
  httpJob({
    id: "telegram_message",
    app: "telegram",
    ...TEAM_WORDS,
    effect: "send",
    hosts: ["api.telegram.org"],
    url: "https://api.telegram.org/bot[[token]]/sendMessage",
    body: { chat_id: "[[chat]]", text: "{{message}}" },
    name: "send_telegram_message",
    description: "Send a message to the team's Telegram chat.",
    asks: [ask("message", "Message", "The message text to send.")],
    voice: true,
  }),
  httpJob({
    id: "slack_alert",
    app: "slack",
    ...TEAM_WORDS,
    effect: "send",
    hosts: ["hooks.slack.com"],
    url: "[[link]]",
    body: { text: "{{message}}" },
    name: "send_slack_alert",
    description:
      "Post a short alert into the team's Slack channel when a conversation needs attention.",
    asks: [ask("message", "Message", "The alert text to post in Slack.")],
    voice: true,
  }),
  httpJob({
    id: "slack_post_message",
    app: "slack",
    title: "Write in a channel",
    say: "My order arrived broken.",
    retired: true,
    effect: "send",
    hosts: ["slack.com/api"],
    url: "https://slack.com/api/chat.postMessage",
    headers: { Authorization: "Bearer [[token]]" },
    body: { channel: "[[channel]]", text: "{{message}}" },
    name: "post_slack_message",
    description:
      "Post a message into the team's Slack channel using the workspace bot.",
    asks: [ask("message", "Message", "The message to post in Slack.")],
  }),
  httpJob({
    id: "teams_alert",
    app: "teams",
    ...TEAM_WORDS,
    effect: "send",
    hosts: ["webhook.office.com", "logic.azure.com"],
    url: "[[link]]",
    body: { text: "{{message}}" },
    name: "send_teams_alert",
    description: "Post an alert into the team's Microsoft Teams channel.",
    asks: [ask("message", "Message", "The alert text to post in Teams.")],
  }),
  httpJob({
    id: "discord_alert",
    app: "discord",
    ...TEAM_WORDS,
    effect: "send",
    hosts: ["discord.com/api/webhooks"],
    url: "[[link]]",
    body: { content: "{{message}}" },
    name: "send_discord_alert",
    description: "Post an alert message into the team's Discord channel.",
    asks: [ask("message", "Message", "The message to post in Discord.")],
    voice: true,
  }),
  httpJob({
    id: "pagerduty_incident",
    app: "pagerduty",
    title: "Call whoever is on duty",
    say: "Your website is down and I can't pay!",
    note: "This can ring someone's phone at night.",
    effect: "send",
    hosts: ["events.pagerduty.com"],
    url: "https://events.pagerduty.com/v2/enqueue",
    body: {
      routing_key: "[[token]]",
      event_action: "trigger",
      dedup_key: "{{dedup_key}}",
      payload: {
        summary: "{{summary}}",
        severity: "{{severity}}",
        source: "osonflow-assistant",
      },
    },
    name: "create_pagerduty_incident",
    description:
      "Raise a PagerDuty incident when the customer reports something broken in production.",
    asks: [
      ask(
        "summary",
        "What is broken",
        "One-line description of what is broken."
      ),
      ask(
        "severity",
        "How serious",
        "One of critical, error, warning or info."
      ),
      ask(
        "dedup_key",
        "Name for this problem",
        "Stable key for the same underlying problem, so repeats group into one incident.",
        { optional: true }
      ),
    ],
  }),

  httpJob({
    id: "whatsapp_message",
    app: "whatsapp",
    title: "Send a WhatsApp message",
    say: "Can you send that to my WhatsApp?",
    note: "WhatsApp only delivers it within 24 hours of the customer's last message to you there.",
    effect: "send",
    hosts: ["graph.facebook.com"],
    url: "https://graph.facebook.com/v23.0/[[phone]]/messages",
    headers: { Authorization: "Bearer [[token]]" },
    body: {
      messaging_product: "whatsapp",
      to: "{{to}}",
      type: "text",
      text: { body: "{{message}}" },
    },
    name: "send_whatsapp_message",
    description:
      "Send a WhatsApp message to a customer's phone number in E.164 format.",
    asks: [
      ask("to", PHONE, PHONE_HINT),
      ask("message", "Message", "The message body to send."),
    ],
  }),
  httpJob({
    id: "twilio_sms",
    app: "twilio",
    title: "Send a text message",
    say: "Can you text me the address?",
    note: "Twilio charges you for every message.",
    effect: "send",
    hosts: ["api.twilio.com"],
    url: "https://api.twilio.com/2010-04-01/Accounts/[[sid]]/Messages.json",
    basic: "[[sid]]:[[token]]",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "To={{to}}&From=[[number]]&Body={{message}}",
    name: "send_sms",
    description: "Send an SMS message to a customer phone number.",
    asks: [
      ask("to", PHONE, "Destination phone number in E.164 format."),
      ask("message", "Message", "The SMS body to send."),
    ],
  }),
  httpJob({
    id: "twilio_whatsapp",
    app: "twilio",
    title: "Send a WhatsApp message",
    say: "Can you send that to my WhatsApp?",
    note: "Your Twilio number must have WhatsApp switched on.",
    effect: "send",
    hosts: ["api.twilio.com"],
    url: "https://api.twilio.com/2010-04-01/Accounts/[[sid]]/Messages.json",
    basic: "[[sid]]:[[token]]",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: "To=whatsapp%3A{{to}}&From=whatsapp%3A[[number]]&Body={{message}}",
    name: "send_whatsapp_via_twilio",
    description: "Send a WhatsApp message to a customer through Twilio.",
    asks: [
      ask(
        "to",
        PHONE,
        "Destination number in E.164 format, without the prefix."
      ),
      ask("message", "Message", "The message body to send."),
    ],
  }),
  httpJob({
    id: "resend_email",
    app: "resend",
    ...EMAIL_WORDS,
    effect: "send",
    hosts: ["api.resend.com"],
    url: "https://api.resend.com/emails",
    headers: { Authorization: "Bearer [[token]]" },
    body: {
      from: "[[from]]",
      to: ["{{to}}"],
      subject: "{{subject}}",
      html: "{{body}}",
    },
    name: "send_email",
    description:
      "Send a transactional email to the customer with a subject and body.",
    asks: emailAsks("Body of the email, in plain text or simple HTML."),
  }),
  httpJob({
    id: "sendgrid_email",
    app: "sendgrid",
    ...EMAIL_WORDS,
    effect: "send",
    hosts: ["api.sendgrid.com"],
    url: "https://api.sendgrid.com/v3/mail/send",
    headers: { Authorization: "Bearer [[token]]" },
    body: {
      personalizations: [{ to: [{ email: "{{to}}" }] }],
      from: { email: "[[from]]" },
      subject: "{{subject}}",
      content: [{ type: "text/plain", value: "{{body}}" }],
    },
    name: "send_email_sendgrid",
    description: "Send an email to the customer through SendGrid.",
    asks: emailAsks("Plain-text body of the email."),
  }),
  httpJob({
    id: "postmark_email",
    app: "postmark",
    ...EMAIL_WORDS,
    effect: "send",
    hosts: ["api.postmarkapp.com"],
    url: "https://api.postmarkapp.com/email",
    headers: { "X-Postmark-Server-Token": "[[token]]" },
    body: {
      From: "[[from]]",
      To: "{{to}}",
      Subject: "{{subject}}",
      TextBody: "{{body}}",
      MessageStream: "outbound",
    },
    name: "send_email_postmark",
    description: "Send a transactional email through Postmark.",
    asks: emailAsks("Plain-text body of the email."),
  }),
]
