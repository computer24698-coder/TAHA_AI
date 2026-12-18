import { useCallback, useEffect, useRef, useState } from "react";
import { ChatView } from "./components/ChatView";
import { ShortcutsModal, SystemPromptModal } from "./components/Modals";
import { Sidebar } from "./components/Sidebar";
import { ToolsWorkspace } from "./components/ToolsWorkspace";
import { useConversations } from "./hooks/useConversations";
import { getCopy } from "./i18n/translations";
import type {
  AttachmentItem,
  CapabilitiesResponse,
  ChatMessage,
  Language,
  ModelOption,
  Theme,
  WorkspaceView,
} from "./types/chat";
import { streamGeminiChat } from "./utils/streamChat";

const FALLBACK_MODELS: ModelOption[] = [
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
];

const DEFAULT_CAPABILITIES: CapabilitiesResponse = {
  apiConfigured: true,
  models: FALLBACK_MODELS,
  defaultModel: "gemini-4-hydrogen",
  imageGeneration: { configured: false, model: null },
  limits: { maxFileSizeBytes: 10 * 1024 * 1024, maxFilesPerMessage: 4 },
};

export default function App() {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem("taha_ai_lang");
    return saved === "fa" ? "fa" : "en";
  });

  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem("taha_ai_theme");
    return saved === "light" ? "light" : "dark";
  });

  const [activeView, setActiveView] = useState<WorkspaceView>("chat");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [systemPromptOpen, setSystemPromptOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [thinkingLevel, setThinkingLevel] = useState<"low" | "medium" | "high">("medium");
  const [capabilities, setCapabilities] = useState<CapabilitiesResponse>(DEFAULT_CAPABILITIES);
  const [isStreaming, setIsStreaming] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const t = getCopy(lang);

  const {
    conversations,
    activeConversation,
    activeId,
    startNewConversation,
    selectConversation,
    renameConversation,
    deleteConversation,
    toggleSaveConversation,
    updateConversationModel,
    updateSystemInstruction,
    appendMessages,
    updateMessage,
    truncateFromMessage,
  } = useConversations(t.chat.defaultTitle, capabilities.defaultModel);

  // Sync RTL/LTR & lang attribute
  useEffect(() => {
    document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    localStorage.setItem("taha_ai_lang", lang);
  }, [lang]);

  // Sync dark/light mode class
  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("taha_ai_theme", theme);
  }, [theme]);

  // Fetch server capabilities & models
  useEffect(() => {
    fetch("/api/capabilities")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CapabilitiesResponse | null) => {
        if (data && Array.isArray(data.models)) {
          setCapabilities(data);
        }
      })
      .catch(() => {
        // Keep fallback metadata if offline
      });
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMod = e.metaKey || e.ctrlKey;
      if (isMod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setDesktopSidebarCollapsed(false);
        setMobileSidebarOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 60);
      } else if (isMod && e.shiftKey && e.key.toLowerCase() === "o") {
        e.preventDefault();
        startNewConversation(t.chat.defaultTitle);
        setActiveView("chat");
      } else if (e.key === "Escape") {
        if (isStreaming) {
          abortControllerRef.current?.abort();
          setIsStreaming(false);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isStreaming, startNewConversation, t.chat.defaultTitle]);

  const executeChatTurn = useCallback(
    async (
      convId: string,
      modelId: string,
      systemInstruction: string,
      priorMessages: ChatMessage[],
      userText: string,
      attachments: AttachmentItem[]
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const now = Date.now();
      const userMessageId = `msg-u-${now}`;
      const assistantMessageId = `msg-a-${now + 1}`;

      const userMsg: ChatMessage = {
        id: userMessageId,
        role: "user",
        content: userText,
        attachments,
        createdAt: now,
      };

      const assistantPlaceholder: ChatMessage = {
        id: assistantMessageId,
        role: "assistant",
        content: "",
        createdAt: now + 1,
        model: modelId,
        rating: null,
      };

      const autoTitle =
        userText.trim().slice(0, 44) ||
        attachments[0]?.name ||
        t.chat.defaultTitle;

      appendMessages(convId, [userMsg, assistantPlaceholder], autoTitle);
      setIsStreaming(true);

      const historyPayload = priorMessages
        .filter((m) => !m.error && (m.content.trim() || (m.attachments?.length ?? 0) > 0))
        .map((m) => ({
          role: m.role,
          text: m.content,
          attachments: m.attachments,
          steps: m.steps,
        }));

      try {
        await streamGeminiChat({
          model: modelId,
          prompt: userText,
          history: historyPayload,
          attachments,
          systemInstruction,
          thinkingLevel,
          signal: controller.signal,
          onDelta: (chunk) => {
            updateMessage(convId, assistantMessageId, (m) => ({
              ...m,
              content: m.content + chunk,
            }));
          },
          onThought: (thoughtChunk) => {
            updateMessage(convId, assistantMessageId, (m) => ({
              ...m,
              thought: (m.thought || "") + thoughtChunk,
            }));
          },
          onDone: (steps) => {
            if (steps) {
              updateMessage(convId, assistantMessageId, (m) => ({
                ...m,
                steps,
              }));
            }
          },
        });
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") {
          const message =
            err instanceof Error
              ? err.message
              : "Failed to connect to TAHA AI server.";
          updateMessage(convId, assistantMessageId, (m) => ({
            ...m,
            error: message,
          }));
        }
      } finally {
        setIsStreaming(false);
      }
    },
    [appendMessages, t.chat.defaultTitle, thinkingLevel, updateMessage]
  );

  const handleSendMessage = useCallback(
    (text: string, attachments: AttachmentItem[]) => {
      if (!activeConversation || isStreaming) return;
      void executeChatTurn(
        activeConversation.id,
        activeConversation.model,
        activeConversation.systemInstruction,
        activeConversation.messages,
        text,
        attachments
      );
    },
    [activeConversation, executeChatTurn, isStreaming]
  );

  const handleStopStreaming = useCallback(() => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  }, []);

  const handleRegenerateMessage = useCallback(
    (assistantMessageId: string) => {
      if (!activeConversation || isStreaming) return;
      const idx = activeConversation.messages.findIndex(
        (m) => m.id === assistantMessageId
      );
      if (idx <= 0) return;

      const prevUserMsg = activeConversation.messages[idx - 1];
      if (!prevUserMsg || prevUserMsg.role !== "user") return;

      const priorMessages = activeConversation.messages.slice(0, idx - 1);
      truncateFromMessage(activeConversation.id, prevUserMsg.id);

      void executeChatTurn(
        activeConversation.id,
        activeConversation.model,
        activeConversation.systemInstruction,
        priorMessages,
        prevUserMsg.content,
        prevUserMsg.attachments ?? []
      );
    },
    [activeConversation, executeChatTurn, isStreaming, truncateFromMessage]
  );

  const handleRateMessage = useCallback(
    (messageId: string, rating: "up" | "down") => {
      if (!activeConversation) return;
      updateMessage(activeConversation.id, messageId, (m) => ({
        ...m,
        rating: m.rating === rating ? null : rating,
      }));
    },
    [activeConversation, updateMessage]
  );

  return (
    <div className="h-screen w-full overflow-hidden flex bg-slate-50 dark:bg-[#070B14] text-slate-900 dark:text-slate-100">
      <Sidebar
        lang={lang}
        theme={theme}
        activeView={activeView}
        conversations={conversations}
        activeId={activeId}
        isOpenMobile={mobileSidebarOpen}
        isCollapsedDesktop={desktopSidebarCollapsed}
        searchInputRef={searchInputRef}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleCollapseDesktop={() => setDesktopSidebarCollapsed(true)}
        onChangeView={setActiveView}
        onNewChat={() => startNewConversation(t.chat.defaultTitle)}
        onSelectConversation={selectConversation}
        onRenameConversation={renameConversation}
        onDeleteConversation={deleteConversation}
        onToggleSaveConversation={toggleSaveConversation}
        onOpenSystemPrompt={() => setSystemPromptOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onToggleLanguage={() => setLang((prev) => (prev === "en" ? "fa" : "en"))}
        onToggleTheme={() =>
          setTheme((prev) => (prev === "dark" ? "light" : "dark"))
        }
      />

      <main className="flex-1 min-w-0 h-full">
        {activeView === "chat" && activeConversation ? (
          <ChatView
            lang={lang}
            conversation={activeConversation}
            models={capabilities.models}
            apiConfigured={capabilities.apiConfigured}
            isStreaming={isStreaming}
            thinkingLevel={thinkingLevel}
            isCollapsedDesktop={desktopSidebarCollapsed}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onExpandDesktopSidebar={() => setDesktopSidebarCollapsed(false)}
            onChangeModel={(modelId) =>
              updateConversationModel(activeConversation.id, modelId)
            }
            onChangeThinkingLevel={setThinkingLevel}
            onOpenSystemPrompt={() => setSystemPromptOpen(true)}
            onSendMessage={handleSendMessage}
            onStopStreaming={handleStopStreaming}
            onRegenerateMessage={handleRegenerateMessage}
            onRateMessage={handleRateMessage}
          />
        ) : (
          <ToolsWorkspace
            lang={lang}
            models={capabilities.models}
            selectedModel={activeConversation?.model || capabilities.defaultModel}
            capabilities={capabilities}
            isCollapsedDesktop={desktopSidebarCollapsed}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            onExpandDesktopSidebar={() => setDesktopSidebarCollapsed(false)}
            onChangeModel={(modelId) => {
              if (activeConversation) {
                updateConversationModel(activeConversation.id, modelId);
              }
            }}
            onOpenChatTool={() => setActiveView("chat")}
          />
        )}
      </main>

      {activeConversation && (
        <SystemPromptModal
          isOpen={systemPromptOpen}
          initialValue={activeConversation.systemInstruction}
          lang={lang}
          onClose={() => setSystemPromptOpen(false)}
          onSave={(val) => updateSystemInstruction(activeConversation.id, val)}
        />
      )}

      <ShortcutsModal
        isOpen={shortcutsOpen}
        lang={lang}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}
