import { useEffect, useRef, useState } from "react";
import { ArrowUp, Flame, Square, TriangleAlert } from "lucide-react";

type Props = {
  busy: boolean;
  fake: boolean;
  disabled: boolean;
  onToggleFake: () => void;
  onSend: (q: string) => void;
  onRoast: () => void;
  onStop: () => void;
};

export default function Composer({ busy, fake, disabled, onToggleFake, onSend, onRoast, onStop }: Props) {
  const [text, setText] = useState("");
  const ta = useRef<HTMLTextAreaElement>(null);

  // Auto-grow up to ~6 lines.
  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 150) + "px";
  }, [text]);

  const submit = () => {
    const q = text.trim();
    if (!q || busy || disabled) return;
    onSend(q);
    setText("");
  };

  return (
    <div className="px-4 pb-4 pt-2">
      <div className="mx-auto max-w-3xl">
        <div
          className={`rounded-2xl border bg-surface p-2 shadow-sm transition-colors focus-within:border-accent ${
            fake ? "border-danger" : "border-border"
          }`}
        >
          <textarea
            ref={ta}
            rows={1}
            value={text}
            disabled={disabled}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={fake ? "Ask anything - the answer will be FAKE" : "Ask something about the resume..."}
            className="block w-full resize-none bg-transparent px-2 py-1.5 text-[15px] outline-none placeholder:text-muted"
          />
          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={onToggleFake}
                aria-pressed={fake}
                title="hallucinate=True returns a clearly labelled FAKE answer that ignores the resume"
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  fake ? "bg-danger text-accent-ink" : "text-muted hover:bg-surface-2"
                }`}
              >
                <TriangleAlert size={14} /> hallucinate{fake ? "=True" : ""}
              </button>
              <button
                onClick={onRoast}
                disabled={busy || disabled}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-surface-2 disabled:opacity-40"
              >
                <Flame size={14} /> Roast
              </button>
            </div>
            {busy ? (
              <button onClick={onStop} className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-bg" aria-label="Stop generating">
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={submit}
                disabled={!text.trim() || disabled}
                className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-accent-ink disabled:opacity-30"
                aria-label="Send"
              >
                <ArrowUp size={17} />
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-center text-[11px] text-muted">
          Answers come only from the resume. Enter to send, Shift+Enter for a new line.
        </p>
      </div>
    </div>
  );
}
