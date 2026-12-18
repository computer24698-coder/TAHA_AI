import type { Conversation } from "../types/chat";

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sanitizeFilename(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z0-9\u0600-\u06FF\s-_]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 48) || "taha-ai-conversation"
  );
}

export function exportConversationAsMarkdown(conversation: Conversation) {
  const lines: string[] = [
    `# ${conversation.title}`,
    `Model: ${conversation.model}`,
    `Updated: ${new Date(conversation.updatedAt).toISOString()}`,
    "",
  ];

  if (conversation.systemInstruction.trim()) {
    lines.push(`> System Instructions: ${conversation.systemInstruction.trim()}`, "");
  }

  for (const msg of conversation.messages) {
    const label = msg.role === "user" ? "## User" : "## TAHA AI";
    lines.push(label, "");
    if (msg.attachments && msg.attachments.length > 0) {
      lines.push(
        `Attachments: ${msg.attachments.map((a) => a.name).join(", ")}`,
        ""
      );
    }
    lines.push(msg.content || "_(empty)_", "");
  }

  triggerDownload(
    `${sanitizeFilename(conversation.title)}.md`,
    lines.join("\n"),
    "text/markdown;charset=utf-8"
  );
}

export function exportConversationAsJson(conversation: Conversation) {
  const cleanPayload = {
    id: conversation.id,
    title: conversation.title,
    model: conversation.model,
    systemInstruction: conversation.systemInstruction,
    createdAt: conversation.createdAt,
    updatedAt: conversation.updatedAt,
    messages: conversation.messages.map((m) => ({
      role: m.role,
      content: m.content,
      createdAt: m.createdAt,
      model: m.model,
      rating: m.rating ?? null,
      attachments: m.attachments?.map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
        kind: a.kind,
      })),
    })),
  };

  triggerDownload(
    `${sanitizeFilename(conversation.title)}.json`,
    JSON.stringify(cleanPayload, null, 2),
    "application/json;charset=utf-8"
  );
}
