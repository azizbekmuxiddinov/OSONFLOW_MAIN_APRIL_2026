/** "Ask a question" inside the previewed shop opens the chat around it. */

const NAME = "see-your-shop:ask"

export const sayAsk = (text: string) =>
  window.parent.postMessage({ name: NAME, text }, window.location.origin)

/** The question, or null when the message is somebody else's. */
export const readAsk = (event: MessageEvent): string | null => {
  const data = event.data as { name?: unknown; text?: unknown } | null

  return event.origin === window.location.origin &&
    data?.name === NAME &&
    typeof data.text === "string"
    ? data.text.slice(0, 200)
    : null
}
