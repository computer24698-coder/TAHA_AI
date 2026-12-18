import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileCode,
  FileText,
  RefreshCw,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { useState } from "react";
import { getCopy } from "../i18n/translations";
import type { ChatMessage, Language } from "../types/chat";
import { formatBytes } from "../utils/fileProcessor";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { TahaLogo } from "./TahaLogo";

interface MessageItemProps {
  message: ChatMessage;
  lang: Language;
  isStreaming: boolean;
  isLastAssistant: boolean;
  onRegenerate: (messageId: string) => void;
  onRate: (messageId: string, rating: "up" | "down") => void;
}

export function MessageItem({
  message,
  lang,
  isStreaming,
  isLastAssistant,
  onRegenerate,
  onRate,
}: MessageItemProps) {
  const t = getCopy(lang);
  const [copied, setCopied] = useState(false);
  const [thoughtOpen, setThoughtOpen] = useState(false);

  const timeString = new Date(message.createdAt).toLocaleTimeString(
    lang === "fa" ? "fa-IR" : "en-US",
    { hour: "2-digit", minute: "2-digit" }
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] sm:max-w-[78%] space-y-2">
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.kind === "image" && att.previewUrl ? (
                  <div
                    key={att.id}
                    className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] max-w-[200px]"
                  >
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-32 object-cover"
                    />
                    <div className="px-2.5 py-1.5 text-[11px] text-slate-600 dark:text-slate-400 truncate tabular-nums">
                      {att.name} · {formatBytes(att.size)}
                    </div>
                  </div>
                ) : (
                  <div
                    key={att.id}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] text-xs text-slate-700 dark:text-slate-300"
                  >
                    {att.kind === "text" ? (
                      <FileCode className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                    )}
                    <span className="truncate max-w-[160px]">{att.name}</span>
                    <span className="text-slate-400 tabular-nums shrink-0">
                      {formatBytes(att.size)}
                    </span>
                  </div>
                )
              )}
            </div>
          )}

          {message.content && (
            <div className="rounded-2xl bg-slate-900 text-white dark:bg-[#161F36] dark:text-slate-100 border border-slate-800/80 dark:border-violet-500/20 px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words">
              {message.content}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-3.5 sm:gap-4 group">
      <div className="shrink-0 mt-0.5">
        <TahaLogo className="w-7 h-7" />
      </div>

      <div className="flex-1 min-w-0 space-y-2.5">
        {/* Optional Thought Summary */}
        {message.thought && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-[#0D1426]/80">
            <button
              type="button"
              onClick={() => setThoughtOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <span>{t.chat.thinkingProcess}</span>
              {thoughtOpen ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
            {thoughtOpen && (
              <div className="px-3.5 pb-3 pt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 whitespace-pre-wrap border-t border-slate-200/70 dark:border-slate-800/70">
                {message.thought}
              </div>
            )}
          </div>
        )}

        {/* Response Content */}
        {message.content ? (
          <MarkdownRenderer
            content={message.content}
            copyLabel={t.chat.copyCode}
            copiedLabel={t.chat.copied}
          />
        ) : isStreaming && !message.error ? (
          <div className="flex items-center gap-2 py-2 text-sm text-slate-500 dark:text-slate-400">
            <span className="inline-block w-2 h-2 rounded-full bg-violet-500 animate-pulse" />
            <span>{t.tools.running}</span>
          </div>
        ) : null}

        {/* Streaming cursor when content is arriving */}
        {isStreaming && message.content && (
          <span
            aria-hidden="true"
            className="inline-block w-2 h-4 align-middle bg-violet-500 animate-pulse rounded-xs"
          />
        )}

        {/* Error banner */}
        {message.error && (
          <div className="rounded-xl border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 px-4 py-3 text-sm text-rose-800 dark:text-rose-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span>{message.error}</span>
            </div>
            <button
              type="button"
              onClick={() => onRegenerate(message.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.chat.retry}</span>
            </button>
          </div>
        )}

        {/* Action Bar & Clean Unboxed Metadata */}
        {!isStreaming && (message.content || message.error) && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1">
              {message.content && (
                <button
                  type="button"
                  onClick={handleCopy}
                  title={t.chat.copyResponse}
                  aria-label={t.chat.copyResponse}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{t.chat.copied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{t.chat.copyResponse}</span>
                    </>
                  )}
                </button>
              )}

              {isLastAssistant && (
                <button
                  type="button"
                  onClick={() => onRegenerate(message.id)}
                  title={t.chat.regenerate}
                  aria-label={t.chat.regenerate}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.chat.regenerate}</span>
                </button>
              )}

              {message.content && (
                <>
                  <button
                    type="button"
                    onClick={() => onRate(message.id, "up")}
                    title={t.chat.rateUp}
                    aria-label={t.chat.rateUp}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      message.rating === "up"
                        ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                        : "text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRate(message.id, "down")}
                    title={t.chat.rateDown}
                    aria-label={t.chat.rateDown}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      message.rating === "down"
                        ? "text-rose-600 dark:text-rose-400 bg-rose-500/10"
                        : "text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <ThumbsDown className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              {message.model && <span>{message.model}</span>}
              {message.model && <span aria-hidden="true">·</span>}
              <span>{timeString}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
