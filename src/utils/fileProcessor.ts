import type { AttachmentItem } from "../types/chat";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "json",
  "ts",
  "tsx",
  "js",
  "jsx",
  "py",
  "html",
  "css",
  "scss",
  "yaml",
  "yml",
  "xml",
  "sql",
  "sh",
  "env",
  "log",
]);

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function detectFileKind(file: File): "image" | "pdf" | "text" | null {
  if (IMAGE_MIMES.has(file.type)) return "image";
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    return "pdf";
  }
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (
    file.type.startsWith("text/") ||
    file.type === "application/json" ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return "text";
  }
  return null;
}

export function readFileAttachment(
  file: File,
  onProgress?: (percent: number) => void,
  errors?: {
    tooLarge: string;
    unsupported: string;
    readFailed: string;
  }
): Promise<AttachmentItem> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_FILE_SIZE) {
      reject(new Error(errors?.tooLarge || "File exceeds 10 MB limit."));
      return;
    }

    const kind = detectFileKind(file);
    if (!kind) {
      reject(new Error(errors?.unsupported || "Unsupported file format."));
      return;
    }

    const reader = new FileReader();

    reader.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    reader.onerror = () => {
      reject(new Error(errors?.readFailed || "Failed to read file."));
    };

    reader.onload = () => {
      onProgress?.(100);
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      if (kind === "text") {
        const textContent = typeof reader.result === "string" ? reader.result : "";
        resolve({
          id,
          name: file.name,
          mimeType: file.type || "text/plain",
          size: file.size,
          kind: "text",
          data: textContent,
        });
        return;
      }

      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
      const resolvedMime =
        kind === "pdf" ? "application/pdf" : file.type || "image/png";

      resolve({
        id,
        name: file.name,
        mimeType: resolvedMime,
        size: file.size,
        kind,
        data: base64,
        previewUrl: kind === "image" ? dataUrl : undefined,
      });
    };

    if (kind === "text") {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
  });
}
