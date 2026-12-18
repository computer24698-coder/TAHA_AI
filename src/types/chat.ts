export type Language = "en" | "fa";
export type Theme = "dark" | "light";
export type WorkspaceView = "chat" | "tools";

export type ToolId =
  | "chat"
  | "image-understanding"
  | "document-analysis"
  | "code-assistant"
  | "text-summarizer"
  | "translation"
  | "writing-assistant"
  | "image-generation";

export interface ModelOption {
  id: string;
  name: string;
  tier: "standard" | "advanced";
  descriptionEn: string;
  descriptionFa: string;
  supportsThinking: boolean;
  requiresPaidKey?: boolean;
}

export interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: "image" | "pdf" | "text";
  data: string; // base64 for image/pdf, utf-8 text for text files
  previewUrl?: string; // data URL for image thumbnail preview
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  thought?: string;
  attachments?: AttachmentItem[];
  createdAt: number;
  model?: string;
  rating?: "up" | "down" | null;
  error?: string;
  steps?: unknown[];
}

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  model: string;
  systemInstruction: string;
  saved: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CapabilitiesResponse {
  apiConfigured: boolean;
  models: ModelOption[];
  defaultModel: string;
  imageGeneration: {
    configured: boolean;
    model: string | null;
  };
  limits: {
    maxFileSizeBytes: number;
    maxFilesPerMessage: number;
  };
}
