import {
  Bookmark,
  Check,
  Edit3,
  Globe,
  Keyboard,
  MessageSquare,
  Moon,
  PanelLeftClose,
  Plus,
  Search,
  SlidersHorizontal,
  Sun,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { getCopy } from "../i18n/translations";
import type {
  Conversation,
  Language,
  Theme,
  WorkspaceView,
} from "../types/chat";
import { TahaLogo } from "./TahaLogo";

interface SidebarProps {
  lang: Language;
  theme: Theme;
  activeView: WorkspaceView;
  conversations: Conversation[];
  activeId: string;
  isOpenMobile: boolean;
  isCollapsedDesktop: boolean;
  searchInputRef: RefObject<HTMLInputElement | null>;
  onCloseMobile: () => void;
  onToggleCollapseDesktop: () => void;
  onChangeView: (view: WorkspaceView) => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, title: string) => void;
  onDeleteConversation: (id: string) => void;
  onToggleSaveConversation: (id: string) => void;
  onOpenSystemPrompt: () => void;
  onOpenShortcuts: () => void;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
}

export function Sidebar({
  lang,
  theme,
  activeView,
  conversations,
  activeId,
  isOpenMobile,
  isCollapsedDesktop,
  searchInputRef,
  onCloseMobile,
  onToggleCollapseDesktop,
  onChangeView,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onToggleSaveConversation,
  onOpenSystemPrompt,
  onOpenShortcuts,
  onToggleLanguage,
  onToggleTheme,
}: SidebarProps) {
  const t = getCopy(lang);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "saved">("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const editInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingId) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [editingId]);

  const filteredConversations = conversations.filter((conv) => {
    if (filterTab === "saved" && !conv.saved) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    if (conv.title.toLowerCase().includes(q)) return true;
    return conv.messages.some((m) => m.content.toLowerCase().includes(q));
  });

  const commitRename = (id: string) => {
    if (editingTitle.trim()) {
      onRenameConversation(id, editingTitle.trim());
    }
    setEditingId(null);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-[#0B101E] border-e border-slate-200 dark:border-slate-800/80 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200/80 dark:border-slate-800/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <TahaLogo className="w-7 h-7 shrink-0" />
          <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            {t.brandName}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleCollapseDesktop}
            title={t.nav.collapseSidebar}
            aria-label={t.nav.collapseSidebar}
            className="hidden lg:inline-flex p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            title={t.nav.closeSidebar}
            aria-label={t.nav.closeSidebar}
            className="lg:hidden inline-flex p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Primary navigation & New Chat */}
      <div className="p-3 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onChangeView("chat");
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{t.nav.newChat}</span>
        </button>

        {/* Segmented Workspace Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#11192E] border border-slate-200/70 dark:border-slate-800/70">
          <button
            type="button"
            onClick={() => {
              onChangeView("chat");
              onCloseMobile();
            }}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeView === "chat"
                ? "bg-white dark:bg-[#1B2542] text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>{t.nav.chat}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onChangeView("tools");
              onCloseMobile();
            }}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              activeView === "tools"
                ? "bg-white dark:bg-[#1B2542] text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <Wrench className="w-3.5 h-3.5 shrink-0" />
            <span>{t.nav.tools}</span>
          </button>
        </div>

        {/* Search Conversations */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.nav.searchPlaceholder}
            aria-label={t.nav.searchPlaceholder}
            className="w-full ps-8.5 pe-8 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute top-1/2 -translate-y-1/2 end-2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Filter tabs: Recent vs Saved */}
        <div className="flex items-center gap-4 px-1 pt-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setFilterTab("all")}
            className={`pb-1 border-b-2 transition-colors cursor-pointer ${
              filterTab === "all"
                ? "border-violet-600 text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {t.nav.allConversations}
          </button>
          <button
            type="button"
            onClick={() => setFilterTab("saved")}
            className={`pb-1 border-b-2 transition-colors cursor-pointer ${
              filterTab === "saved"
                ? "border-violet-600 text-slate-900 dark:text-white"
                : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {t.nav.savedConversations}
          </button>
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto px-2.5 space-y-1 pb-3">
        {filteredConversations.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-500">
            {searchQuery.trim() ? t.nav.noSearchResults : t.nav.noConversations}
          </p>
        ) : (
          filteredConversations.map((conv) => {
            const isActive = activeView === "chat" && conv.id === activeId;
            const isEditing = editingId === conv.id;

            return (
              <div
                key={conv.id}
                className={`group flex items-center gap-1.5 rounded-xl px-2.5 py-2 transition-colors ${
                  isActive
                    ? "bg-violet-500/10 text-violet-900 dark:text-white border border-violet-500/25"
                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50 border border-transparent"
                }`}
              >
                {isEditing ? (
                  <div className="flex items-center gap-1 flex-1 min-w-0">
                    <input
                      ref={editInputRef}
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitRename(conv.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      onBlur={() => commitRename(conv.id)}
                      className="w-full px-2 py-1 rounded-md bg-white dark:bg-[#080D1A] border border-violet-500/60 text-xs text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => commitRename(conv.id)}
                      className="p-1 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectConversation(conv.id);
                        onChangeView("chat");
                        onCloseMobile();
                      }}
                      className="flex-1 min-w-0 text-start text-xs font-medium truncate py-0.5 cursor-pointer"
                    >
                      {conv.title}
                    </button>
                    <div className="flex items-center gap-0.5 opacity-80 lg:opacity-0 lg:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleSaveConversation(conv.id)}
                        title={
                          conv.saved
                            ? t.nav.unsaveBookmark
                            : t.nav.saveBookmark
                        }
                        aria-label={
                          conv.saved
                            ? t.nav.unsaveBookmark
                            : t.nav.saveBookmark
                        }
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          conv.saved
                            ? "text-violet-600 dark:text-violet-400"
                            : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        }`}
                      >
                        <Bookmark
                          className="w-3.5 h-3.5"
                          fill={conv.saved ? "currentColor" : "none"}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(conv.id);
                          setEditingTitle(conv.title);
                        }}
                        title={t.nav.rename}
                        aria-label={t.nav.rename}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteConversation(conv.id)}
                        title={t.nav.delete}
                        aria-label={t.nav.delete}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Controls */}
      <div className="p-3 border-t border-slate-200/80 dark:border-slate-800/70 space-y-1">
        <button
          type="button"
          onClick={onOpenSystemPrompt}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span className="truncate">{t.nav.systemPrompt}</span>
        </button>
        <button
          type="button"
          onClick={onOpenShortcuts}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <Keyboard className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
          <span className="truncate">{t.nav.shortcuts}</span>
        </button>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
            <span>{t.nav.languageToggle}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors whitespace-nowrap cursor-pointer"
          >
            {theme === "dark" ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{t.nav.themeLight}</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                <span>{t.nav.themeDark}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out overflow-hidden ${
          isCollapsedDesktop ? "w-0" : "w-[272px]"
        }`}
      >
        <div className="w-[272px] h-full">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
