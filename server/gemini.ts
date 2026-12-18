import { GoogleGenAI } from "@google/genai";

export interface ModelInfo {
  id: string;
  name: string;
  tier: "standard" | "advanced";
  descriptionEn: string;
  descriptionFa: string;
  supportsThinking: boolean;
  requiresPaidKey?: boolean;
}

export const AVAILABLE_MODELS: ModelInfo[] = [
  {
    id: "gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    tier: "standard",
    descriptionEn: "Balanced speed, multimodal analysis, and everyday intelligence",
    descriptionFa: "سرعت متعادل، تحلیل چندرسانه‌ای و هوش روزمره",
    supportsThinking: true,
    requiresPaidKey: false,
  },
  {
    id: "gemini-3.5-flash-lite",
    name: "Gemini 3.5 Flash Lite",
    tier: "standard",
    descriptionEn: "Ultra-fast responses for summaries, translations, and quick tasks",
    descriptionFa: "پاسخ‌دهی فوق‌سریع برای خلاصه‌سازی، ترجمه و کارهای فوری",
    supportsThinking: false,
    requiresPaidKey: false,
  },
  {
    id: "gemini-4-neon",
    name: "Gemini 4 Neon",
    tier: "advanced",
    descriptionEn: "High-precision reasoning for complex coding, math, and analysis",
    descriptionFa: "استدلال دقیق برای برنامه‌نویسی پیشرفته، ریاضی و تحلیل عمیق",
    supportsThinking: true,
    requiresPaidKey: true,
  },
  {
    id: "gemini-4-carbon",
    name: "Gemini 4 Carbon",
    tier: "advanced",
    descriptionEn: "Maximum depth for architecture, debugging, and research synthesis",
    descriptionFa: "عمیق‌ترین سطح استدلال برای معماری نرم‌افزار، دیباگ و پژوهش",
    supportsThinking: true,
    requiresPaidKey: true,
  },
];

export const ALLOWED_MODEL_IDS = new Set(AVAILABLE_MODELS.map((m) => m.id));

export const ALLOWED_IMAGE_MODELS = new Set([
  "gemini-3.1-flash-lite-image",
  "gemini-nano-banana-3",
  "gemini-3-pro-image",
]);

export interface AttachmentPayload {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "pdf" | "text";
  data: string; // base64 for image/pdf, utf-8 text for text files
}

export interface ChatTurnPayload {
  role: "user" | "assistant";
  text: string;
  attachments?: AttachmentPayload[];
  steps?: unknown[];
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new GeminiServiceError(
      "API_KEY_MISSING",
      "GEMINI_API_KEY is not configured on the server.",
      503,
      false
    );
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" },
      },
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function getConfiguredImageModel(): string | null {
  const configured = process.env.GEMINI_IMAGE_MODEL?.trim();
  if (!configured) return null;
  if (!ALLOWED_IMAGE_MODELS.has(configured)) return null;
  return configured;
}

export class GeminiServiceError extends Error {
  code: string;
  status: number;
  retryable: boolean;

  constructor(code: string, message: string, status = 500, retryable = false) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function classifyGeminiError(err: unknown): GeminiServiceError {
  if (err instanceof GeminiServiceError) return err;

  const anyErr = err as {
    status?: number;
    statusCode?: number;
    code?: string | number;
    message?: string;
  };

  const rawMsg = anyErr?.message || String(err || "Unknown Gemini API error");
  const lower = rawMsg.toLowerCase();
  const statusNum =
    typeof anyErr?.status === "number"
      ? anyErr.status
      : typeof anyErr?.statusCode === "number"
      ? anyErr.statusCode
      : 500;

  if (lower.includes("api_key_invalid") || lower.includes("api key not valid")) {
    return new GeminiServiceError(
      "API_KEY_INVALID",
      "The configured Gemini API key is invalid. Please check your server environment configuration.",
      400,
      false
    );
  }

  if (statusNum === 403 || lower.includes("permission_denied")) {
    return new GeminiServiceError(
      "PERMISSION_DENIED",
      "Permission denied for this Gemini model. Verify your API key permissions or billing tier.",
      403,
      false
    );
  }

  if (statusNum === 429 || lower.includes("resource_exhausted") || lower.includes("rate limit")) {
    return new GeminiServiceError(
      "RATE_LIMITED",
      "Gemini API rate limit or quota reached. Please wait a moment or switch to a standard model.",
      429,
      true
    );
  }

  if (statusNum === 404 || lower.includes("not_found")) {
    return new GeminiServiceError(
      "MODEL_NOT_FOUND",
      "The requested Gemini model was not found or is unavailable for this API key.",
      404,
      false
    );
  }

  if (statusNum === 400 || lower.includes("invalid_argument")) {
    return new GeminiServiceError(
      "INVALID_REQUEST",
      rawMsg,
      400,
      false
    );
  }

  if (
    statusNum >= 500 ||
    lower.includes("network") ||
    lower.includes("econnreset") ||
    lower.includes("etimedout") ||
    lower.includes("fetch failed")
  ) {
    return new GeminiServiceError(
      "UPSTREAM_UNAVAILABLE",
      "Temporary connection issue with the Gemini service. Please try again.",
      503,
      true
    );
  }

  return new GeminiServiceError("INTERNAL_ERROR", rawMsg, 500, false);
}

const ALLOWED_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export function validateAttachments(attachments: unknown): AttachmentPayload[] {
  if (!attachments) return [];
  if (!Array.isArray(attachments)) {
    throw new GeminiServiceError("INVALID_REQUEST", "Attachments must be an array.", 400, false);
  }
  if (attachments.length > 4) {
    throw new GeminiServiceError("INVALID_REQUEST", "Maximum 4 attachments per message.", 400, false);
  }

  const validated: AttachmentPayload[] = [];
  for (const item of attachments) {
    if (!item || typeof item !== "object") continue;
    const att = item as AttachmentPayload;
    if (typeof att.size !== "number" || att.size > 10 * 1024 * 1024) {
      throw new GeminiServiceError(
        "FILE_TOO_LARGE",
        `File "${att.name || "attachment"}" exceeds the 10 MB size limit.`,
        400,
        false
      );
    }

    if (att.kind === "image") {
      if (!ALLOWED_IMAGE_MIMES.has(att.mimeType)) {
        throw new GeminiServiceError(
          "UNSUPPORTED_FILE",
          `Unsupported image format: ${att.mimeType}`,
          400,
          false
        );
      }
      validated.push(att);
    } else if (att.kind === "pdf") {
      if (att.mimeType !== "application/pdf") {
        throw new GeminiServiceError(
          "UNSUPPORTED_FILE",
          `Unsupported document format: ${att.mimeType}`,
          400,
          false
        );
      }
      validated.push(att);
    } else if (att.kind === "text") {
      if (typeof att.data !== "string" || att.data.length > 400_000) {
        throw new GeminiServiceError(
          "FILE_TOO_LARGE",
          `Text document "${att.name}" is too large to process inline.`,
          400,
          false
        );
      }
      validated.push(att);
    } else {
      throw new GeminiServiceError("UNSUPPORTED_FILE", "Unsupported attachment kind.", 400, false);
    }
  }
  return validated;
}

type ContentBlock =
  | { type: "text"; text: string }
  | { type: "image"; mime_type: string; data: string }
  | { type: "document"; mime_type: string; data: string };

function buildContentBlocks(text: string, attachments?: AttachmentPayload[]): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  const textAttachments: string[] = [];

  for (const att of attachments ?? []) {
    if (att.kind === "image") {
      blocks.push({
        type: "image",
        mime_type: att.mimeType,
        data: att.data,
      });
    } else if (att.kind === "pdf") {
      blocks.push({
        type: "document",
        mime_type: "application/pdf",
        data: att.data,
      });
    } else if (att.kind === "text") {
      textAttachments.push(
        `[Attached File: ${att.name}]\n\`\`\`\n${att.data}\n\`\`\``
      );
    }
  }

  const combinedText = [...textAttachments, text.trim()].filter(Boolean).join("\n\n");
  if (combinedText) {
    blocks.push({ type: "text", text: combinedText });
  } else if (blocks.length > 0) {
    blocks.push({ type: "text", text: "Please analyze the attached file(s)." });
  }

  return blocks;
}

export function buildInteractionInput(
  history: ChatTurnPayload[],
  prompt: string,
  attachments: AttachmentPayload[]
) {
  const currentBlocks = buildContentBlocks(prompt, attachments);

  if (history.length === 0) {
    if (currentBlocks.length === 1 && currentBlocks[0].type === "text") {
      return currentBlocks[0].text;
    }
    return currentBlocks;
  }

  const turns: Array<Record<string, unknown>> = [];
  for (const turn of history) {
    if (turn.role === "user") {
      const userBlocks = buildContentBlocks(turn.text, turn.attachments);
      if (userBlocks.length > 0) {
        turns.push({
          type: "user_input",
          content: userBlocks,
        });
      }
    } else if (turn.role === "assistant") {
      if (Array.isArray(turn.steps) && turn.steps.length > 0) {
        turns.push(...(turn.steps as Array<Record<string, unknown>>));
      } else if (turn.text.trim()) {
        turns.push({
          type: "model_output",
          content: [{ type: "text", text: turn.text }],
        });
      }
    }
  }

  turns.push({
    type: "user_input",
    content: currentBlocks,
  });

  return turns;
}

export async function withBackoffRetry<T>(
  fn: () => Promise<T>,
  retries = 2,
  baseDelayMs = 600
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const classified = classifyGeminiError(err);
      if (!classified.retryable || attempt === retries) {
        throw classified;
      }
      const delay = baseDelayMs * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw classifyGeminiError(lastError);
}
