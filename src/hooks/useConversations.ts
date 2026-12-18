import { useCallback, useEffect, useState } from "react";
import type { ChatMessage, Conversation } from "../types/chat";

const STORAGE_KEY = "taha_ai_conversations_v1";

function createNewConversation(
  defaultTitle: string,
  defaultModel = "gemini-4-hydrogen"
): Conversation {
  const now = Date.now();
  return {
    id: `conv-${now}-${Math.random().toString(36).slice(2, 7)}`,
    title: defaultTitle,
    messages: [],
    model: defaultModel,
    systemInstruction: "",
    saved: false,
    createdAt: now,
    updatedAt: now,
  };
}

function loadConversations(defaultTitle: string): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createNewConversation(defaultTitle)];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createNewConversation(defaultTitle)];
    }
    return parsed;
  } catch {
    return [createNewConversation(defaultTitle)];
  }
}

export function useConversations(defaultTitle: string, defaultModel = "gemini-4-hydrogen") {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations(defaultTitle)
  );
  const [activeId, setActiveId] = useState<string>(() => {
    const initial = loadConversations(defaultTitle);
    return initial[0]?.id ?? "";
  });

  useEffect(() => {
    try {
      // Strip heavy base64 previews if storage approaches quota while keeping text history intact
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      try {
        const lightweight = conversations.map((c) => ({
          ...c,
          messages: c.messages.map((m) => ({
            ...m,
            attachments: m.attachments?.map((a) => ({
              ...a,
              data: a.kind === "text" ? a.data.slice(0, 8000) : "",
              previewUrl: undefined,
            })),
            steps: undefined,
          })),
        }));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(lightweight));
      } catch {
        // Ignore storage errors silently if browser storage is restricted
      }
    }
  }, [conversations]);

  const activeConversation =
    conversations.find((c) => c.id === activeId) ?? conversations[0];

  const startNewConversation = useCallback(
    (title = defaultTitle, model = activeConversation?.model || defaultModel) => {
      const existingEmpty = conversations.find(
        (c) => c.messages.length === 0 && !c.systemInstruction.trim()
      );
      if (existingEmpty) {
        setActiveId(existingEmpty.id);
        return existingEmpty;
      }
      const created = createNewConversation(title, model);
      setConversations((prev) => [created, ...prev]);
      setActiveId(created.id);
      return created;
    },
    [activeConversation?.model, conversations, defaultModel, defaultTitle]
  );

  const selectConversation = useCallback((id: string) => {
    setActiveId(id);
  }, []);

  const renameConversation = useCallback((id: string, newTitle: string) => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    setConversations((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, title: trimmed, updatedAt: Date.now() } : c
      )
    );
  }, []);

  const deleteConversation = useCallback(
    (id: string) => {
      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== id);
        if (filtered.length === 0) {
          const fresh = createNewConversation(defaultTitle, defaultModel);
          setActiveId(fresh.id);
          return [fresh];
        }
        if (activeId === id) {
          setActiveId(filtered[0].id);
        }
        return filtered;
      });
    },
    [activeId, defaultModel, defaultTitle]
  );

  const toggleSaveConversation = useCallback((id: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, saved: !c.saved } : c))
    );
  }, []);

  const updateConversationModel = useCallback((id: string, model: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, model } : c))
    );
  }, []);

  const updateSystemInstruction = useCallback(
    (id: string, systemInstruction: string) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === id
            ? { ...c, systemInstruction, updatedAt: Date.now() }
            : c
        )
      );
    },
    []
  );

  const appendMessages = useCallback(
    (id: string, newMessages: ChatMessage[], autoTitle?: string) => {
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          const shouldRetitle = c.messages.length === 0 && autoTitle;
          return {
            ...c,
            title: shouldRetitle ? autoTitle : c.title,
            messages: [...c.messages, ...newMessages],
            updatedAt: Date.now(),
          };
        })
      );
    },
    []
  );

  const updateMessage = useCallback(
    (
      convId: string,
      msgId: string,
      updater: (msg: ChatMessage) => ChatMessage
    ) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: c.messages.map((m) => (m.id === msgId ? updater(m) : m)),
                updatedAt: Date.now(),
              }
            : c
        )
      );
    },
    []
  );

  const truncateFromMessage = useCallback((convId: string, msgId: string) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== convId) return c;
        const idx = c.messages.findIndex((m) => m.id === msgId);
        if (idx === -1) return c;
        return {
          ...c,
          messages: c.messages.slice(0, idx),
          updatedAt: Date.now(),
        };
      })
    );
  }, []);

  return {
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
  };
}
