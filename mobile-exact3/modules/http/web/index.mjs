// In a browser, the page's own fetch (the browser keeps or drops cookies as it decides).
export async function request({ url, method, headers, body, timeoutMs, follow }) {
  const answer = await fetch(url, {
    method,
    headers: Object.fromEntries(headers.map((h) => [h.name, h.value])),
    body: body ?? undefined,
    credentials: "omit",
    redirect: follow ? "follow" : "manual",
    signal: AbortSignal.timeout(timeoutMs),
  });
  return {
    status: answer.status,
    url: answer.url || url,
    headers: [...answer.headers].map(([name, value]) => ({ name, value })),
    body: await answer.text(),
  };
}
