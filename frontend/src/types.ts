export type Source = { score: number | null; section: string; text?: string };
export type Candidate = { score: number; section: string; kept: boolean; text?: string };

export type StreamEvent =
  | {
      type: "meta";
      hallucinated: boolean;
      label: string | null;
      sources: Source[];
      candidates: Candidate[];
      threshold?: number;
    }
  | { type: "token"; text: string }
  | { type: "done" }
  | { type: "error"; message: string };

export type MessageKind = "answer" | "fake" | "roast" | "error";

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  kind: MessageKind;
  text: string;
  label?: string | null;
  sources?: Source[];
  candidates?: Candidate[];
  threshold?: number;
  streaming?: boolean;
};

export type Health = { status: string; top_k: number; similarity_threshold: number };
export type Chunk = { section: string; content: string };
export type UploadResult = { filename: string; chunks: number; sections: string[] };
