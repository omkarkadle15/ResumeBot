import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Check, Copy, Flame, OctagonAlert, TriangleAlert } from "lucide-react";
import type { ChatMessage } from "../types";
import Inspector from "./Inspector";

const STYLE = {
  answer: { box: "border-border bg-surface", chip: "" },
  fake: { box: "border-danger bg-danger-soft", chip: "" },
  roast: { box: "border-roast bg-roast-soft", chip: "" },
  error: { box: "border-danger bg-danger-soft", chip: "" },
} as const;

export default function MessageView({ m }: { m: ChatMessage }) {
  const [copied, setCopied] = useState(false);

  if (m.role === "user") {
    return (
      <div className="rise flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-[15px] text-accent-ink">
          {m.text}
        </div>
      </div>
    );
  }

  const copy = async () => {
    await navigator.clipboard.writeText(m.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const waiting = m.streaming && !m.text;

  return (
    <div className="rise flex flex-col items-start gap-1.5">
      <div className={`w-full rounded-2xl rounded-bl-md border px-4 py-3 ${STYLE[m.kind].box}`}>
        {m.kind === "fake" && (
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-danger px-2.5 py-1.5 text-xs font-bold tracking-wide text-accent-ink">
            <TriangleAlert size={14} className="shrink-0" />
            <span>{m.label ?? "HALLUCINATED / FAKE RESPONSE - NOT BASED ON THE RESUME"}</span>
          </div>
        )}
        {m.kind === "roast" && (
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-roast">
            <Flame size={14} /> Resume roast
          </div>
        )}
        {m.kind === "error" && (
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-danger">
            <OctagonAlert size={14} /> Something went wrong
          </div>
        )}

        {waiting ? (
          <div className="flex items-center gap-1 py-1 text-sm text-muted">
            <span className="caret" /> {m.kind === "roast" ? "Sharpening the knives" : "Thinking"}
          </div>
        ) : (
          <div className={`md text-[15px] ${m.streaming ? "caret" : ""} ${m.kind === "error" ? "text-danger" : ""}`}>
            <ReactMarkdown>{m.text}</ReactMarkdown>
          </div>
        )}

        {!m.streaming && m.text && (
          <div className="mt-2 flex items-center justify-between text-xs text-muted">
            <span>{m.kind === "roast" ? `${m.text.length} characters` : ""}</span>
            <button onClick={copy} className="flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-surface-2 hover:text-ink">
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? "Copied" : "Copy"}
            </button>
          </div>
        )}
      </div>

      {m.kind !== "fake" && <Inspector m={m} />}
    </div>
  );
}
