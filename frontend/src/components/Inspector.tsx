import { useState } from "react";
import { ChevronDown, Database } from "lucide-react";
import type { ChatMessage } from "../types";

/** Shows what the answer was grounded in: kept sources, and every candidate vs the threshold. */
export default function Inspector({ m }: { m: ChatMessage }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const sources = m.sources ?? [];
  const candidates = m.candidates ?? [];
  if (sources.length === 0 && candidates.length === 0) {
    return m.streaming || m.kind === "error" ? null : (
      <div className="px-1 text-xs text-muted">No resume chunk matched closely enough, so nothing was retrieved.</div>
    );
  }

  const rows = candidates.length
    ? candidates
    : sources.map((s) => ({ score: s.score ?? 0, section: s.section, kept: true, text: s.text }));
  const threshold = m.threshold;

  return (
    <div className="w-full px-1">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 text-xs text-muted hover:text-ink"
        aria-expanded={open}
      >
        <Database size={13} />
        {sources.length} source{sources.length === 1 ? "" : "s"} used
        <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {!open && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {sources.map((s, i) => (
            <span key={i} className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-muted">
              {s.section.split(" > ").pop()}
              {s.score != null && <span className="ml-1 font-mono text-ok">{s.score.toFixed(2)}</span>}
            </span>
          ))}
        </div>
      )}

      {open && (
        <div className="mt-2 overflow-hidden rounded-xl border border-border bg-surface">
          {threshold != null && (
            <div className="border-b border-border px-3 py-1.5 text-[11px] text-muted">
              Cosine similarity vs threshold <span className="font-mono">{threshold}</span>. Chunks below it are dropped before the LLM sees them.
            </div>
          )}
          {rows.map((c, i) => (
            <div key={i} className="border-b border-border last:border-0">
              <button
                onClick={() => setExpanded(expanded === i ? null : i)}
                className="flex w-full items-center gap-3 px-3 py-2 text-left text-xs hover:bg-surface-2"
              >
                <span className={`w-12 shrink-0 font-mono ${c.kept ? "text-ok" : "text-muted"}`}>{c.score.toFixed(3)}</span>
                <span className="relative h-1.5 w-20 shrink-0 rounded-full bg-surface-2">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full ${c.kept ? "bg-ok" : "bg-muted"}`}
                    style={{ width: `${Math.max(0, Math.min(1, c.score)) * 100}%` }}
                  />
                  {threshold != null && (
                    <span className="absolute -inset-y-0.5 w-px bg-ink" style={{ left: `${threshold * 100}%` }} />
                  )}
                </span>
                <span className={`min-w-0 flex-1 truncate ${c.kept ? "" : "text-muted"}`}>{c.section}</span>
                <span className={`shrink-0 text-[10px] font-semibold uppercase ${c.kept ? "text-ok" : "text-muted"}`}>
                  {c.kept ? "kept" : "dropped"}
                </span>
              </button>
              {expanded === i && c.text && (
                <pre className="whitespace-pre-wrap break-words border-t border-border bg-surface-2 px-3 py-2 font-mono text-[11px] leading-relaxed text-muted">
                  {c.text}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
