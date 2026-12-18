import {
  AlertTriangle,
  Download,
  Menu,
  PanelLeftOpen,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getCopy } from "../i18n/translations";
import type {
  AttachmentItem,
  Conversation,
  Language,
  ModelOption,
} from "../types/chat";
import {
  exportConversationAsJson,
  exportConversationAsMarkdown,
} from "../utils/exportConversation";
import { Composer } from "./Composer";
import { MessageItem } from "./MessageItem";
import { TahaLogo } from "./TahaLogo";

interface ChatViewProps {
  lang: Language;
  conversation: Conversation;
  models: ModelOption[];
  apiConfigured: boolean;
  isStreaming: boolean;
  thinkingLevel: "low" | "medium" | "high";
  isCollapsedDesktop: boolean;
  onOpenMobileSidebar: () => void;
  onExpandDesktopSidebar: () => void;
  onChangeModel: (modelId: string) => void;
  onChangeThinkingLevel: (level: "low" | "medium" | "high") => void;
  onOpenSystemPrompt: () => void;
  onSendMessage: (text: string, attachments: AttachmentItem[]) => void;
  onStopStreaming: () => void;
  onRegenerateMessage: (messageId: string) => void;
  onRateMessage: (messageId: string, rating: "up" | "down") => void;
}

export function ChatView({
  lang,
  conversation,
  models,
  apiConfigured,
  isStreaming,
  thinkingLevel,
  isCollapsedDesktop,
  onOpenMobileSidebar,
  onExpandDesktopSidebar,
  onChangeModel,
  onChangeThinkingLevel,
  onOpenSystemPrompt,
  onSendMessage,
  onStopStreaming,
  onRegenerateMessage,
  onRateMessage,
}: ChatViewProps) {
  const t = getCopy(lang);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const selectedModel =
    models.find((m) => m.id === conversation.model) ?? models[0];

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [conversation.messages.length, isStreaming]);

  const lastAssistantId = [...conversation.messages]
    .reverse()
    .find((m) => m.role === "assistant")?.id;

  return (
    <div className="flex flex-col h-full min-w-0">
      {/* Top Workspace Header */}
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-slate-200 dark:border-slate-800/80 bg-white/80 dark:bg-[#070B14]/85 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label={t.nav.openSidebar}
            className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>

          {isCollapsedDesktop && (
            <button
              type="button"
              onClick={onExpandDesktopSidebar}
              aria-label={t.nav.openSidebar}
              className="hidden lg:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          {/* Model Selector */}
          <div className="flex items-center gap-2 min-w-0">
            <label htmlFor="model-select" className="sr-only">
              {t.chat.modelSelectorLabel}
            </label>
            <select
              id="model-select"
              value={conversation.model}
              onChange={(e) => onChangeModel(e.target.value)}
              disabled={isStreaming}
              className="max-w-[210px] sm:max-w-[260px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1528] px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40 cursor-pointer truncate"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.requiresPaidKey ? t.chat.advancedTier : t.chat.standardTier})
                </option>
              ))}
            </select>

            {selectedModel?.supportsThinking && (
              <select
                aria-label={t.chat.thinkingDepthLabel}
                value={thinkingLevel}
                onChange={(e) =>
                  onChangeThinkingLevel(
                    e.target.value as "low" | "medium" | "high"
                  )
                }
                disabled={isStreaming}
                className="hidden sm:block rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1528] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500/40 cursor-pointer"
              >
                <option value="low">{t.chat.thinkingLow}</option>
                <option value="medium">{t.chat.thinkingMedium}</option>
                <option value="high">{t.chat.thinkingHigh}</option>
              </select>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSystemPrompt}
            title={t.nav.systemPrompt}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              conversation.systemInstruction.trim()
                ? "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">{t.nav.systemPrompt}</span>
          </button>

          {conversation.messages.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setExportMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {lang === "fa" ? "خروجی" : "Export"}
                </span>
              </button>

              {exportMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setExportMenuOpen(false)}
                  />
                  <div className="absolute end-0 mt-1.5 z-30 w-44 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] shadow-lg p-1">
                    <button
                      type="button"
                      onClick={() => {
                        exportConversationAsMarkdown(conversation);
                        setExportMenuOpen(false);
                      }}
                      className="w-full text-start px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                    >
                      {t.nav.exportMarkdown}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        exportConversationAsJson(conversation);
                        setExportMenuOpen(false);
                      }}
                      className="w-full text-start px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                    >
                      {t.nav.exportJson}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Server API key warning */}
      {!apiConfigured && (
        <div className="mx-4 sm:mx-6 mt-3 rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>{t.chat.apiMissingWarning}</span>
        </div>
      )}

      {/* Message Viewport */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 sm:px-6">
        <div className="max-w-3xl mx-auto py-6 sm:py-10 space-y-7">
          {conversation.messages.length === 0 ? (
            <div className="py-8 sm:py-14 space-y-8">
              <div className="space-y-3 text-center max-w-xl mx-auto">
                <div className="inline-flex items-center justify-center p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] shadow-xs">
                  <TahaLogo className="w-9 h-9" />
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                  {t.chat.welcomeTitle}
                </h1>
                <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
                  {t.chat.welcomeSubtitle}
                </p>
                <p className="text-xs font-medium text-violet-600 dark:text-violet-400">
                  {t.brandName} · {t.tagline}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {t.chat.suggestedPrompts.map((item) => (
                  <button
                    key={item.title}
                    type="button"
                    onClick={() => onSendMessage(item.prompt, [])}
                    className="text-start rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1426]/90 hover:border-violet-500/50 hover:bg-slate-50 dark:hover:bg-[#121B32] p-4 transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-semibold text-violet-700 dark:text-violet-400 mb-1.5">
                      {item.title}
                    </div>
                    <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                      {item.prompt}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            conversation.messages.map((msg) => (
              <MessageItem
                key={msg.id}
                message={msg}
                lang={lang}
                isStreaming={isStreaming && msg.id === lastAssistantId}
                isLastAssistant={msg.id === lastAssistantId}
                onRegenerate={onRegenerateMessage}
                onRate={onRateMessage}
              />
            ))
          )}
        </div>
      </div>

      {/* Composer */}
      <div className="px-4 sm:px-6 pb-4 pt-2 bg-gradient-to-t from-slate-50 via-slate-50/95 to-transparent dark:from-[#070B14] dark:via-[#070B14]/95">
        <div className="max-w-3xl mx-auto">
          <Composer
            lang={lang}
            isStreaming={isStreaming}
            onSend={onSendMessage}
            onStop={onStopStreaming}
          />
        </div>
      </div>
    </div>
  );
}
