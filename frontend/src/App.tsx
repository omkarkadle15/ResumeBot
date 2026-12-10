import { useCallback, useEffect, useRef, useState } from "react";
import { Menu } from "lucide-react";
import { askStream, getChunks, getHealth, streamEvents, uploadResume } from "./api";
import type { ChatMessage, Chunk, Health, StreamEvent } from "./types";
import Sidebar from "./components/Sidebar";
import Thread from "./components/Thread";
import Composer from "./components/Composer";

const uid = () => Math.random().toString(36).slice(2, 10);

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [busy, setBusy] = useState(false);
  const [fake, setFake] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [apiDown, setApiDown] = useState(false);
  const [chunks, setChunks] = useState<Chunk[]>([]);
  const [uploadNote, setUploadNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const abort = useRef<AbortController | null>(null);

  const refreshChunks = useCallback(() => getChunks().then(setChunks).catch(() => setChunks([])), []);

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setApiDown(true));
    refreshChunks();
  }, [refreshChunks]);

  const toggleTheme = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
    setDark(next);
  };

  const patch = (id: string, fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((ms) => ms.map((m) => (m.id === id ? fn(m) : m)));

  async function run(userText: string | null, url: string, init: RequestInit, roast = false) {
    if (busy) return;
    const id = uid();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setBusy(true);
    setMessages((ms) => [
      ...ms,
      ...(userText ? [{ id: uid(), role: "user", kind: "answer", text: userText } as ChatMessage] : []),
      { id, role: "assistant", kind: roast ? "roast" : "answer", text: "", streaming: true },
    ]);

    const onEvent = (e: StreamEvent) => {
      if (e.type === "meta") {
        patch(id, (m) => ({
          ...m,
          kind: e.hallucinated ? "fake" : m.kind,
          label: e.label,
          sources: e.sources,
          candidates: e.candidates,
          threshold: e.threshold,
        }));
      } else if (e.type === "token") {
        patch(id, (m) => ({ ...m, text: m.text + e.text }));
      } else if (e.type === "error") {
        throw new Error(e.message);
      }
    };

    try {
      await streamEvents(url, init, onEvent, ctrl.signal);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        patch(id, (m) => ({
          ...m,
          kind: "error",
          text: (m.text ? m.text + "\n\n" : "") + (err as Error).message,
        }));
      }
    } finally {
      patch(id, (m) => ({ ...m, streaming: false }));
      setBusy(false);
      abort.current = null;
    }
  }

  const send = (q: string) => {
    const { url, init } = askStream(q, fake);
    return run(q, url, init);
  };
  const roast = () => run("Roast my resume", "/roast/stream", {}, true);
  const stop = () => abort.current?.abort();

  async function upload(file: File) {
    setUploading(true);
    setUploadNote(null);
    try {
      const r = await uploadResume(file);
      setUploadNote({ ok: true, text: `${r.filename} loaded - ${r.chunks} chunks` });
      await refreshChunks();
      setMessages([]);
    } catch (err) {
      setUploadNote({ ok: false, text: (err as Error).message });
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex h-full bg-bg text-ink">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        health={health}
        apiDown={apiDown}
        chunks={chunks}
        uploading={uploading}
        uploadNote={uploadNote}
        onUpload={upload}
        onNewChat={() => !busy && setMessages([])}
        dark={dark}
        onToggleTheme={toggleTheme}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3 md:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg p-1.5 hover:bg-surface-2"
            aria-label="Open sidebar"
          >
            <Menu size={20} />
          </button>
          <span className="font-semibold">Resume Q&amp;A Bot</span>
        </header>

        <Thread messages={messages} onPick={send} onRoast={roast} disabled={busy || apiDown} />
        <Composer busy={busy} fake={fake} onToggleFake={() => setFake((f) => !f)} onSend={send} onRoast={roast} onStop={stop} disabled={apiDown} />
      </main>
    </div>
  );
}
