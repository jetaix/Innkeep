/**
 * Handing a written request to an AI assistant: the links that open one with
 * the request already in its box. None of them sends it: the person reads it
 * and presses Enter themselves.
 */
export const ASSISTANTS = {
  /** claude.ai in the browser: for anyone, nothing to install. */
  claude: { name: "Claude", web: true, max: 6000, link: (q: string) => `https://claude.ai/new?q=${q}` },
  chatgpt: { name: "ChatGPT", web: true, max: 6000, link: (q: string) => `https://chatgpt.com/?q=${q}` },
  /** Claude Code on this computer. Its link refuses a request over 5,000 characters. */
  claudeCode: { name: "Claude Code", web: false, max: 5000, link: (q: string) => `claude-cli://open?q=${q}` },
  /** The Codex app on this computer. */
  codex: { name: "Codex", web: false, max: 6000, link: (q: string) => `codex://new?prompt=${q}` },
} as const;

export type Assistant = keyof typeof ASSISTANTS;

/**
 * The link that opens `assistant` with `request` written in its box, or null
 * when there is none to give: the request is too long for a link, or it holds
 * a secret and the link would carry it to a website's address bar and logs.
 * The person then copies the request instead.
 */
export function handOffLink(assistant: Assistant, request: string, secret = false): string | null {
  const { web, max, link } = ASSISTANTS[assistant];
  if (secret && web) return null;
  if (request.length > max) return null;
  return link(encodeURIComponent(request));
}
