import type { AttachmentItem } from "../types/chat";

export interface StreamChatParams {
  model: string;
  prompt: string;
  history: Array<{
    role: "user" | "assistant";
    text: string;
    attachments?: AttachmentItem[];
    steps?: unknown[];
  }>;
  attachments?: AttachmentItem[];
  systemInstruction?: string;
  thinkingLevel?: "low" | "medium" | "high";
  signal?: AbortSignal;
  onDelta: (textChunk: string) => void;
  onThought?: (thoughtChunk: string) => void;
  onDone?: (steps: unknown[] | null) => void;
}

export async function streamGeminiChat({
  model,
  prompt,
  history,
  attachments = [],
  systemInstruction,
  thinkingLevel,
  signal,
  onDelta,
  onThought,
  onDone,
}: StreamChatParams): Promise<void> {
  const cleanAttachments = attachments.map((a) => ({
    id: a.id,
    name: a.name,
    mimeType: a.mimeType,
    size: a.size,
    kind: a.kind,
    data: a.data,
  }));

  const cleanHistory = history.map((h) => ({
    role: h.role,
    text: h.text,
    attachments: h.attachments?.map((a) => ({
      id: a.id,
      name: a.name,
      mimeType: a.mimeType,
      size: a.size,
      kind: a.kind,
      data: a.data,
    })),
    steps: h.steps,
  }));

  const response = await fetch("/api/gemini/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      prompt,
      history: cleanHistory,
      attachments: cleanAttachments,
      systemInstruction,
      thinkingLevel,
    }),
    signal,
  });

  if (!response.ok) {
    let errorMessage = `Request failed (${response.status})`;
    try {
      const errData = await response.json();
      if (errData?.error?.message) {
        errorMessage = errData.error.message;
      }
    } catch {
      // Fallback to status message
    }
    throw new Error(errorMessage);
  }

  if (!response.body) {
    throw new Error("Streaming response body is unavailable.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let currentEvent = "message";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (line === "") {
        currentEvent = "message";
        continue;
      }
      if (line.startsWith("event:")) {
        currentEvent = line.slice(6).trim();
        continue;
      }
      if (line.startsWith("data:")) {
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) continue;
        try {
          const payload = JSON.parse(jsonStr);
          if (currentEvent === "delta" && typeof payload.text === "string") {
            onDelta(payload.text);
          } else if (currentEvent === "thought" && typeof payload.text === "string") {
            onThought?.(payload.text);
          } else if (currentEvent === "done") {
            onDone?.(payload.steps ?? null);
          } else if (currentEvent === "error") {
            throw new Error(payload.message || "Streaming error occurred.");
          }
        } catch (err) {
          if (currentEvent === "error") {
            throw err;
          }
        }
      }
    }
  }
}
