import type { Chunk, Health, StreamEvent, UploadResult } from "./types";

async function json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `${res.status}`;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {
      /* not JSON */
    }
    throw new Error(String(detail));
  }
  return res.json() as Promise<T>;
}

export const getHealth = () => fetch("/health").then((r) => json<Health>(r));
export const getChunks = () => fetch("/chunks").then((r) => json<Chunk[]>(r));

export function uploadResume(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return fetch("/upload", { method: "POST", body: fd }).then((r) => json<UploadResult>(r));
}

/** Read an NDJSON stream (one JSON event per line) and call onEvent for each. */
export async function streamEvents(
  url: string,
  init: RequestInit,
  onEvent: (e: StreamEvent) => void,
  signal: AbortSignal,
) {
  const res = await fetch(url, { ...init, signal });
  if (!res.ok || !res.body) throw new Error(`${res.status} ${await res.text()}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) onEvent(JSON.parse(line) as StreamEvent);
    }
  }
}

export const askStream = (question: string, hallucinate: boolean) => ({
  url: "/ask/stream",
  init: {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question, hallucinate }),
  } as RequestInit,
});
