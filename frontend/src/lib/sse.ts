import { ApiError, authedFetch } from "./api";

/**
 * POSTs JSON and reads a newline-delimited JSON stream, calling `onEvent` for each line
 * as it arrives. Used by /ask, where tokens stream in before the final `done` event.
 */
export async function streamJsonLines<E>(path: string, body: unknown, onEvent: (event: E) => void, signal?: AbortSignal) {
  let res: Response;
  try {
    res = await authedFetch(path, {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "network", "Couldn't reach the server. Check your connection and try again.");
  }

  if (!res.ok || !res.body) {
    let message = `The server returned ${res.status}. Try again in a moment.`;
    try {
      message = (await res.json()).error?.message ?? message;
    } catch {
      /* not JSON */
    }
    throw new ApiError(res.status, "stream_failed", message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) onEvent(JSON.parse(line) as E);
    }
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer) as E);
}
