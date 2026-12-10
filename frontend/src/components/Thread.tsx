import { useEffect, useRef } from "react";
import { Flame, Layers, ListChecks, Sparkles } from "lucide-react";
import type { ChatMessage } from "../types";
import MessageView from "./MessageView";

const SUGGESTIONS = [
  { icon: ListChecks, title: "What skills do I have?", hint: "Grouped by area" },
  { icon: Layers, title: "Tell me about a project I worked on.", hint: "Grounded in the project chunks" },
  { icon: Sparkles, title: "Which technologies have I used?", hint: "Across every section" },
];

type Props = {
  messages: ChatMessage[];
  onPick: (q: string) => void;
  onRoast: () => void;
  disabled: boolean;
};

export default function Thread({ messages, onPick, onRoast, disabled }: Props) {
  const end = useRef<HTMLDivElement>(null);
  const last = messages[messages.length - 1];

  // Follow the stream as tokens arrive.
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, last?.text]);

  if (messages.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center overflow-y-auto px-4">
        <div className="w-full max-w-2xl py-10 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent">
            <Sparkles size={22} />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Ask your resume anything</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Answers are retrieved from your resume and cited, and the bot says so when it can&apos;t find something instead of guessing.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {SUGGESTIONS.map(({ icon: Icon, title, hint }) => (
              <button
                key={title}
                disabled={disabled}
                onClick={() => onPick(title)}
                className="rise rounded-xl border border-border bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-accent hover:shadow-sm disabled:opacity-50"
              >
                <Icon size={18} className="mb-2 text-accent" />
                <div className="text-sm font-medium leading-snug">{title}</div>
                <div className="mt-1 text-xs text-muted">{hint}</div>
              </button>
            ))}
          </div>
          <button
            disabled={disabled}
            onClick={onRoast}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-medium transition hover:border-roast hover:text-roast disabled:opacity-50"
          >
            <Flame size={16} className="text-roast" /> Roast my resume
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6">
        {messages.map((m) => (
          <MessageView key={m.id} m={m} />
        ))}
        <div ref={end} />
      </div>
    </div>
  );
}
