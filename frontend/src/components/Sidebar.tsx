import { useRef, useState } from "react";
import { ChevronDown, FileText, Moon, Plus, SlidersHorizontal, Sun, Upload, X } from "lucide-react";
import type { Chunk, Health } from "../types";

type Props = {
  open: boolean;
  onClose: () => void;
  health: Health | null;
  apiDown: boolean;
  chunks: Chunk[];
  uploading: boolean;
  uploadNote: { ok: boolean; text: string } | null;
  onUpload: (f: File) => void;
  onNewChat: () => void;
  dark: boolean;
  onToggleTheme: () => void;
};

export default function Sidebar(p: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [openChunk, setOpenChunk] = useState<number | null>(null);

  const drop = (e: React.DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files[0];
    if (f) p.onUpload(f);
  };

  return (
    <>
      {p.open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={p.onClose} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-80 shrink-0 flex-col border-r border-border bg-surface transition-transform md:static md:translate-x-0 ${
          p.open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-sm font-bold text-accent-ink">R</div>
            <div className="leading-tight">
              <div className="font-semibold">Resume Q&amp;A Bot</div>
              <div className="text-xs text-muted">RAG over your resume</div>
            </div>
          </div>
          <button onClick={p.onClose} className="rounded-lg p-1.5 hover:bg-surface-2 md:hidden" aria-label="Close sidebar">
            <X size={18} />
          </button>
        </div>

        <div className="px-4">
          <button
            onClick={p.onNewChat}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-surface-2"
          >
            <Plus size={16} /> New chat
          </button>
        </div>

        <div className="mt-5 flex min-h-0 flex-1 flex-col px-4">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Resume</div>

          <button
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={drop}
            disabled={p.uploading}
            className={`flex flex-col items-center gap-1 rounded-xl border border-dashed px-3 py-4 text-center text-sm transition-colors ${
              drag ? "border-accent bg-accent-soft" : "border-border hover:border-accent hover:bg-surface-2"
            } disabled:opacity-60`}
          >
            <Upload size={18} className="text-accent" />
            <span className="font-medium">{p.uploading ? "Ingesting..." : "Upload or drop a resume"}</span>
            <span className="text-xs text-muted">.pdf, .md or .txt - replaces the current one</span>
          </button>
          <input
            ref={input}
            type="file"
            accept=".pdf,.md,.txt"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) p.onUpload(f);
              e.target.value = "";
            }}
          />
          {p.uploadNote && (
            <div className={`mt-2 rounded-lg px-3 py-2 text-xs ${p.uploadNote.ok ? "bg-accent-soft text-ink" : "bg-danger-soft text-danger"}`}>
              {p.uploadNote.text}
            </div>
          )}

          <div className="mb-1 mt-4 flex items-center justify-between text-xs text-muted">
            <span>{p.chunks.length} chunks stored</span>
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pb-2">
            {p.chunks.length === 0 && <div className="text-xs text-muted">No resume loaded yet.</div>}
            {p.chunks.map((c, i) => (
              <div key={i} className="rounded-lg border border-border">
                <button
                  onClick={() => setOpenChunk(openChunk === i ? null : i)}
                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left text-xs hover:bg-surface-2"
                >
                  <FileText size={14} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{c.section}</span>
                  <ChevronDown size={14} className={`shrink-0 text-muted transition-transform ${openChunk === i ? "rotate-180" : ""}`} />
                </button>
                {openChunk === i && (
                  <pre className="whitespace-pre-wrap break-words border-t border-border px-2.5 py-2 font-mono text-[11px] leading-relaxed text-muted">
                    {c.content}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 border-t border-border px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-muted">
            <SlidersHorizontal size={14} />
            {p.apiDown ? (
              <span className="text-danger">API unreachable - is the backend running?</span>
            ) : p.health ? (
              <span>top-k {p.health.top_k} &middot; threshold {p.health.similarity_threshold}</span>
            ) : (
              <span>connecting...</span>
            )}
          </div>
          <button
            onClick={p.onToggleTheme}
            className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm hover:bg-surface-2"
          >
            <span>{p.dark ? "Dark" : "Light"} theme</span>
            {p.dark ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </aside>
    </>
  );
}
