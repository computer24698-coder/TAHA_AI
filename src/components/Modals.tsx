import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { getCopy } from "../i18n/translations";
import type { Language } from "../types/chat";

interface SystemPromptModalProps {
  isOpen: boolean;
  initialValue: string;
  lang: Language;
  onClose: () => void;
  onSave: (value: string) => void;
}

export function SystemPromptModal({
  isOpen,
  initialValue,
  lang,
  onClose,
  onSave,
}: SystemPromptModalProps) {
  const t = getCopy(lang);
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (isOpen) setValue(initialValue);
  }, [initialValue, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="system-prompt-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2
              id="system-prompt-title"
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              {t.chat.systemInstructionTitle}
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t.chat.systemInstructionDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.chat.cancel}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 mb-3">
          {t.chat.systemPresets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => setValue(preset.value)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:border-violet-500/50 hover:text-violet-700 dark:hover:text-violet-300 transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <textarea
          rows={5}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={t.chat.systemInstructionPlaceholder}
          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3.5 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/50 resize-y"
        />

        <div className="mt-5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setValue("")}
            className="px-3.5 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
          >
            {t.chat.clear}
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t.chat.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(value);
                onClose();
              }}
              className="px-4 py-2 rounded-lg text-sm font-medium text-white bg-violet-600 hover:bg-violet-500 transition-colors cursor-pointer"
            >
              {t.chat.save}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ShortcutsModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
}

export function ShortcutsModal({ isOpen, lang, onClose }: ShortcutsModalProps) {
  const t = getCopy(lang);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2
            id="shortcuts-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-white"
          >
            {t.shortcutsModal.title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.chat.cancel}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {t.shortcutsModal.items.map((item) => (
            <div
              key={item.keys}
              className="py-3 flex items-center justify-between gap-4 text-sm"
            >
              <span className="text-slate-700 dark:text-slate-300">
                {item.desc}
              </span>
              <kbd
                dir="ltr"
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0"
              >
                {item.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
