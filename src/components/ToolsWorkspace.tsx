import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Check,
  Code2,
  Copy,
  Download,
  FileSearch,
  FileText,
  Image as ImageIcon,
  Languages,
  Menu,
  MessageSquare,
  PanelLeftOpen,
  PenTool,
  Sparkles,
  Square,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { getCopy } from "../i18n/translations";
import type {
  AttachmentItem,
  CapabilitiesResponse,
  Language,
  ModelOption,
  ToolId,
} from "../types/chat";
import { formatBytes, readFileAttachment } from "../utils/fileProcessor";
import { streamGeminiChat } from "../utils/streamChat";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface ToolsWorkspaceProps {
  lang: Language;
  models: ModelOption[];
  selectedModel: string;
  capabilities: CapabilitiesResponse;
  isCollapsedDesktop: boolean;
  onOpenMobileSidebar: () => void;
  onExpandDesktopSidebar: () => void;
  onChangeModel: (modelId: string) => void;
  onOpenChatTool: () => void;
}

const TOOL_CARDS: Array<{
  id: ToolId;
  icon: typeof MessageSquare;
}> = [
  { id: "chat", icon: MessageSquare },
  { id: "image-understanding", icon: ImageIcon },
  { id: "document-analysis", icon: FileSearch },
  { id: "code-assistant", icon: Code2 },
  { id: "text-summarizer", icon: FileText },
  { id: "translation", icon: Languages },
  { id: "writing-assistant", icon: PenTool },
  { id: "image-generation", icon: Wand2 },
];

export function ToolsWorkspace({
  lang,
  models,
  selectedModel,
  capabilities,
  isCollapsedDesktop,
  onOpenMobileSidebar,
  onExpandDesktopSidebar,
  onChangeModel,
  onOpenChatTool,
}: ToolsWorkspaceProps) {
  const t = getCopy(lang);
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);

  // Common streaming state for tools
  const [output, setOutput] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // File upload state (shared by image-understanding & document-analysis)
  const [toolFile, setToolFile] = useState<AttachmentItem | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Image Understanding state
  const [imgMode, setImgMode] = useState<"describe" | "ocr" | "ui" | "objects">("describe");
  const [imgPrompt, setImgPrompt] = useState("");

  // Document Analysis state
  const [docMode, setDocMode] = useState<"summary" | "findings" | "extract" | "qa">("summary");
  const [docPrompt, setDocPrompt] = useState("");

  // Code Assistant state
  const [codeLang, setCodeLang] = useState("TypeScript");
  const [codeTask, setCodeTask] = useState<"generate" | "debug" | "refactor" | "explain" | "tests">("generate");
  const [codeSnippet, setCodeSnippet] = useState("");
  const [codePrompt, setCodePrompt] = useState("");

  // Summarizer state
  const [sumLength, setSumLength] = useState<"brief" | "standard" | "detailed">("standard");
  const [sumFormat, setSumFormat] = useState<"bullets" | "paragraph" | "actions">("bullets");
  const [sumText, setSumText] = useState("");

  // Translation state
  const [srcLang, setSrcLang] = useState("auto");
  const [tgtLang, setTgtLang] = useState(lang === "fa" ? "English" : "Persian");
  const [transTone, setTransTone] = useState<"natural" | "formal" | "technical" | "literary">("natural");
  const [transText, setTransText] = useState("");

  // Writing Assistant state
  const [writeType, setWriteType] = useState<"email" | "article" | "docs" | "social" | "academic">("email");
  const [writeTone, setWriteTone] = useState<"professional" | "concise" | "persuasive" | "friendly" | "creative">("professional");
  const [writeInput, setWriteInput] = useState("");

  // Image Generation state
  const [genPrompt, setGenPrompt] = useState("");
  const [genAspect, setGenAspect] = useState<"1:1" | "16:9" | "9:16" | "4:3" | "3:4">("1:1");
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);

  const resetToolRun = () => {
    abortRef.current?.abort();
    setIsRunning(false);
    setOutput("");
    setErrorMsg(null);
    setGeneratedImageUrl(null);
    setToolFile(null);
    setUploadProgress(null);
  };

  const selectTool = (id: ToolId) => {
    if (id === "chat") {
      onOpenChatTool();
      return;
    }
    resetToolRun();
    setActiveTool(id);
  };

  const handleStop = () => {
    abortRef.current?.abort();
    setIsRunning(false);
  };

  const runStreamTool = async (
    prompt: string,
    systemInstruction: string,
    attachments: AttachmentItem[] = []
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMsg(null);
    setOutput("");
    setIsRunning(true);

    try {
      await streamGeminiChat({
        model: selectedModel,
        prompt,
        history: [],
        attachments,
        systemInstruction,
        signal: controller.signal,
        onDelta: (chunk) => {
          setOutput((prev) => prev + chunk);
        },
      });
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to run Gemini tool."
        );
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    expectedKind: "image" | "document"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploadProgress(10);

    try {
      const item = await readFileAttachment(file, setUploadProgress, {
        tooLarge: t.chat.fileTooLargeError,
        unsupported: t.chat.unsupportedFileError,
        readFailed: t.chat.uploadReadError,
      });

      if (expectedKind === "image" && item.kind !== "image") {
        setErrorMsg(t.chat.unsupportedFileError);
        setUploadProgress(null);
        return;
      }
      if (expectedKind === "document" && item.kind === "image") {
        setErrorMsg(t.chat.unsupportedFileError);
        setUploadProgress(null);
        return;
      }
      setToolFile(item);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t.chat.uploadReadError);
    } finally {
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleExecuteActiveTool = async () => {
    if (!activeTool) return;

    if (activeTool === "image-understanding") {
      if (!toolFile) {
        setErrorMsg(t.tools.imageUnderstanding.missingFile);
        return;
      }
      const modeMap = {
        describe: "Provide a clear, thorough description of this image, including key subjects, context, and visual details.",
        ocr: "Extract all visible text from this image accurately, preserving structure and formatting.",
        ui: "Critique the UI/UX, visual hierarchy, spacing, accessibility, and clarity of this screenshot or diagram.",
        objects: "Provide a structured breakdown of all notable objects, labels, and relationships visible in this image.",
      };
      const prompt = imgPrompt.trim()
        ? `${modeMap[imgMode]}\n\nUser instruction: ${imgPrompt.trim()}`
        : modeMap[imgMode];
      await runStreamTool(
        prompt,
        "You are an expert multimodal vision analyst. Be accurate and never fabricate details not visible in the image.",
        [toolFile]
      );
      return;
    }

    if (activeTool === "document-analysis") {
      if (!toolFile) {
        setErrorMsg(t.tools.documentAnalysis.missingFile);
        return;
      }
      const modeMap = {
        summary: "Provide an executive brief summarizing the document's core purpose, conclusions, and key metrics.",
        findings: "Identify the most important findings, insights, inconsistencies, and potential risks in this document.",
        extract: "Extract structured key facts, entities, dates, and numeric data from this document in clean Markdown tables or lists.",
        qa: "Answer the user's question accurately using only evidence from the attached document.",
      };
      const prompt = docPrompt.trim()
        ? `${modeMap[docMode]}\n\nFocus / Question: ${docPrompt.trim()}`
        : modeMap[docMode];
      await runStreamTool(
        prompt,
        "You are a precise document analyst. Ground every statement in the provided document.",
        [toolFile]
      );
      return;
    }

    if (activeTool === "code-assistant") {
      if (!codePrompt.trim() && !codeSnippet.trim()) {
        setErrorMsg(
          lang === "fa"
            ? "لطفاً کد یا توضیحات خود را وارد کنید."
            : "Please enter code or instructions."
        );
        return;
      }
      const taskDescriptions = {
        generate: `Generate clean, production-ready ${codeLang} code.`,
        debug: `Find bugs, edge cases, and runtime issues in the provided ${codeLang} code and provide the corrected version.`,
        refactor: `Refactor and optimize the provided ${codeLang} code for clarity, maintainability, and performance.`,
        explain: `Explain how the provided ${codeLang} code works step-by-step.`,
        tests: `Write comprehensive unit tests for the provided ${codeLang} code.`,
      };
      const fullPrompt = [
        `Language: ${codeLang}`,
        `Task: ${taskDescriptions[codeTask]}`,
        codePrompt.trim() ? `Requirements:\n${codePrompt.trim()}` : "",
        codeSnippet.trim() ? `Code:\n\`\`\`\n${codeSnippet.trim()}\n\`\`\`` : "",
      ]
        .filter(Boolean)
        .join("\n\n");
      await runStreamTool(
        fullPrompt,
        "You are a principal software engineer. Provide clean, idiomatic code with clear explanations."
      );
      return;
    }

    if (activeTool === "text-summarizer") {
      if (!sumText.trim()) {
        setErrorMsg(
          lang === "fa"
            ? "لطفاً متنی برای خلاصه‌سازی وارد کنید."
            : "Please paste text to summarize."
        );
        return;
      }
      const prompt = `Summarize the following text.\nLength: ${sumLength}\nFormat: ${sumFormat}\n\nText:\n${sumText.trim()}`;
      await runStreamTool(
        prompt,
        "You are an expert editor. Preserve factual accuracy, eliminate fluff, and respond in the same language as the source text unless asked otherwise."
      );
      return;
    }

    if (activeTool === "translation") {
      if (!transText.trim()) {
        setErrorMsg(
          lang === "fa"
            ? "لطفاً متنی برای ترجمه وارد کنید."
            : "Please enter text to translate."
        );
        return;
      }
      const sourceDirective =
        srcLang === "auto"
          ? "Detect the source language automatically"
          : `Source language: ${srcLang}`;
      const prompt = `${sourceDirective}. Translate the following text into ${tgtLang} using a ${transTone} tone. Preserve meaning, nuance, and formatting.\n\nText:\n${transText.trim()}`;
      await runStreamTool(
        prompt,
        "You are a professional bilingual translator. Output clean, accurate translations without unnecessary commentary."
      );
      return;
    }

    if (activeTool === "writing-assistant") {
      if (!writeInput.trim()) {
        setErrorMsg(
          lang === "fa"
            ? "لطفاً موضوع یا متن اولیه را وارد کنید."
            : "Please provide a topic or draft."
        );
        return;
      }
      const prompt = `Write a ${writeTone} ${writeType} based on the following input:\n\n${writeInput.trim()}`;
      await runStreamTool(
        prompt,
        "You are a skilled editorial writer. Deliver clear, engaging, well-structured prose tailored to the requested format and tone."
      );
      return;
    }

    if (activeTool === "image-generation") {
      if (!capabilities.imageGeneration.configured) return;
      if (!genPrompt.trim()) {
        setErrorMsg(
          lang === "fa"
            ? "لطفاً توصیف تصویر را وارد کنید."
            : "Please enter an image prompt."
        );
        return;
      }

      setErrorMsg(null);
      setGeneratedImageUrl(null);
      setIsRunning(true);

      try {
        const res = await fetch("/api/gemini/image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: genPrompt.trim(),
            aspectRatio: genAspect,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error?.message || "Image generation failed.");
        }
        setGeneratedImageUrl(data.dataUrl);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Image generation failed."
        );
      } finally {
        setIsRunning(false);
      }
    }
  };

  const handleCopyOutput = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const BackIcon = lang === "fa" ? ArrowRight : ArrowLeft;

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

          {activeTool ? (
            <button
              type="button"
              onClick={() => {
                resetToolRun();
                setActiveTool(null);
              }}
              className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              <BackIcon className="w-4 h-4" />
              <span>{t.tools.backToTools}</span>
              <span className="text-slate-400">/</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {t.tools.items[activeTool].title}
              </span>
            </button>
          ) : (
            <span className="text-sm font-semibold text-slate-900 dark:text-white whitespace-nowrap">
              {t.tools.heading}
            </span>
          )}
        </div>

        <select
          aria-label={t.chat.modelSelectorLabel}
          value={selectedModel}
          onChange={(e) => onChangeModel(e.target.value)}
          disabled={isRunning}
          className="max-w-[200px] sm:max-w-[250px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0E1528] px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40 cursor-pointer truncate"
        >
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </header>

      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 sm:py-8">
        {!activeTool ? (
          /* Tools Hub Grid */
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {t.tools.heading}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {t.tools.subheading}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {TOOL_CARDS.map(({ id, icon: Icon }) => {
                const info = t.tools.items[id];
                const isImageGen = id === "image-generation";
                const imageGenConfigured = capabilities.imageGeneration.configured;

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectTool(id)}
                    className="group text-start rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] hover:border-violet-500/50 hover:bg-slate-50/70 dark:hover:bg-[#111B33] p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="p-2.5 rounded-xl bg-violet-500/10 text-violet-700 dark:text-violet-400 w-fit">
                          <Icon className="w-5 h-5" />
                        </div>
                        {isImageGen && (
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {imageGenConfigured
                              ? capabilities.imageGeneration.model
                              : lang === "fa"
                              ? "نیازمند پیکربندی"
                              : "Requires Model Config"}
                          </span>
                        )}
                      </div>
                      <div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-white group-hover:text-violet-700 dark:group-hover:text-violet-300 transition-colors">
                          {info.title}
                        </h2>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {info.desc}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* Active Tool Split Workspace */
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left / Input Panel */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5 space-y-4">
              <div>
                <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {t.tools.items[activeTool].title}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {t.tools.items[activeTool].desc}
                </p>
              </div>

              {/* Image Understanding Inputs */}
              {activeTool === "image-understanding" && (
                <>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={(e) => void handleFileUpload(e, "image")}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-violet-500/60 bg-slate-50 dark:bg-[#080D1A] p-4 text-center transition-colors cursor-pointer"
                    >
                      <Upload className="w-5 h-5 mx-auto mb-2 text-violet-600 dark:text-violet-400" />
                      <span className="text-xs text-slate-600 dark:text-slate-400 block">
                        {t.tools.imageUnderstanding.uploadLabel}
                      </span>
                    </button>
                    {uploadProgress !== null && (
                      <div className="mt-2 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-violet-600"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    )}
                    {toolFile && toolFile.previewUrl && (
                      <div className="mt-3 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                        <img
                          src={toolFile.previewUrl}
                          alt={toolFile.name}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-48 object-contain bg-slate-100 dark:bg-slate-900"
                        />
                        <div className="flex items-center justify-between px-3 py-1.5 text-xs bg-white dark:bg-[#0B1120] border-t border-slate-200 dark:border-slate-800">
                          <span className="truncate">{toolFile.name}</span>
                          <button
                            type="button"
                            onClick={() => setToolFile(null)}
                            className="text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.imageUnderstanding.modeLabel}
                    </label>
                    <select
                      value={imgMode}
                      onChange={(e) => setImgMode(e.target.value as typeof imgMode)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {Object.entries(t.tools.imageUnderstanding.modes).map(
                        ([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.imageUnderstanding.promptLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={imgPrompt}
                      onChange={(e) => setImgPrompt(e.target.value)}
                      placeholder={t.tools.imageUnderstanding.promptPlaceholder}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                </>
              )}

              {/* Document Analysis Inputs */}
              {activeTool === "document-analysis" && (
                <>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf,.txt,.md,.csv,.json,.ts,.tsx,.js,.py"
                      onChange={(e) => void handleFileUpload(e, "document")}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-violet-500/60 bg-slate-50 dark:bg-[#080D1A] p-4 text-center transition-colors cursor-pointer"
                    >
                      <Upload className="w-5 h-5 mx-auto mb-2 text-violet-600 dark:text-violet-400" />
                      <span className="text-xs text-slate-600 dark:text-slate-400 block">
                        {t.tools.documentAnalysis.uploadLabel}
                      </span>
                    </button>
                    {toolFile && (
                      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                          <span className="truncate font-medium">
                            {toolFile.name}
                          </span>
                          <span className="text-slate-400 tabular-nums shrink-0">
                            {formatBytes(toolFile.size)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setToolFile(null)}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.documentAnalysis.modeLabel}
                    </label>
                    <select
                      value={docMode}
                      onChange={(e) => setDocMode(e.target.value as typeof docMode)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {Object.entries(t.tools.documentAnalysis.modes).map(
                        ([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.documentAnalysis.promptLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={docPrompt}
                      onChange={(e) => setDocPrompt(e.target.value)}
                      placeholder={t.tools.documentAnalysis.promptPlaceholder}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                </>
              )}

              {/* Code Assistant Inputs */}
              {activeTool === "code-assistant" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.tools.codeAssistant.languageLabel}
                      </label>
                      <select
                        value={codeLang}
                        onChange={(e) => setCodeLang(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {[
                          "TypeScript",
                          "JavaScript",
                          "Python",
                          "Go",
                          "Rust",
                          "Java",
                          "C++",
                          "SQL",
                          "HTML / CSS",
                        ].map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.tools.codeAssistant.taskLabel}
                      </label>
                      <select
                        value={codeTask}
                        onChange={(e) =>
                          setCodeTask(e.target.value as typeof codeTask)
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(t.tools.codeAssistant.tasks).map(
                          ([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.codeAssistant.promptLabel}
                    </label>
                    <textarea
                      rows={3}
                      value={codePrompt}
                      onChange={(e) => setCodePrompt(e.target.value)}
                      placeholder={t.tools.codeAssistant.promptPlaceholder}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.codeAssistant.codeLabel}
                    </label>
                    <textarea
                      dir="ltr"
                      rows={5}
                      value={codeSnippet}
                      onChange={(e) => setCodeSnippet(e.target.value)}
                      placeholder={t.tools.codeAssistant.codePlaceholder}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                </>
              )}

              {/* Summarizer Inputs */}
              {activeTool === "text-summarizer" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.tools.summarizer.lengthLabel}
                      </label>
                      <select
                        value={sumLength}
                        onChange={(e) =>
                          setSumLength(e.target.value as typeof sumLength)
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(t.tools.summarizer.lengths).map(
                          ([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.tools.summarizer.formatLabel}
                      </label>
                      <select
                        value={sumFormat}
                        onChange={(e) =>
                          setSumFormat(e.target.value as typeof sumFormat)
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(t.tools.summarizer.formats).map(
                          ([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.summarizer.inputLabel}
                    </label>
                    <textarea
                      rows={7}
                      value={sumText}
                      onChange={(e) => setSumText(e.target.value)}
                      placeholder={t.tools.summarizer.inputPlaceholder}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                </>
              )}

              {/* Translation Inputs */}
              {activeTool === "translation" && (
                <>
                  <div className="flex items-end gap-2">
                    <div className="flex-1 space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.tools.translator.sourceLabel}
                      </label>
                      <select
                        value={srcLang}
                        onChange={(e) => setSrcLang(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {t.tools.translator.languages.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={srcLang === "auto"}
                      onClick={() => {
                        if (srcLang === "auto") return;
                        const prevSrc = srcLang;
                        setSrcLang(tgtLang);
                        setTgtLang(prevSrc);
                      }}
                      title={t.tools.translator.swap}
                      aria-label={t.tools.translator.swap}
                      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowLeftRight className="w-4 h-4" />
                    </button>

                    <div className="flex-1 space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.tools.translator.targetLabel}
                      </label>
                      <select
                        value={tgtLang}
                        onChange={(e) => setTgtLang(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {t.tools.translator.languages
                          .filter((l) => l.code !== "auto")
                          .map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.label}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.translator.toneLabel}
                    </label>
                    <select
                      value={transTone}
                      onChange={(e) =>
                        setTransTone(e.target.value as typeof transTone)
                      }
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                    >
                      {Object.entries(t.tools.translator.tones).map(
                        ([key, label]) => (
                          <option key={key} value={key}>
                            {label}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.translator.inputLabel}
                    </label>
                    <textarea
                      rows={6}
                      value={transText}
                      onChange={(e) => setTransText(e.target.value)}
                      placeholder={t.tools.translator.inputPlaceholder}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                </>
              )}

              {/* Writing Assistant Inputs */}
              {activeTool === "writing-assistant" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.tools.writer.typeLabel}
                      </label>
                      <select
                        value={writeType}
                        onChange={(e) =>
                          setWriteType(e.target.value as typeof writeType)
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(t.tools.writer.types).map(
                          ([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        {t.tools.writer.toneLabel}
                      </label>
                      <select
                        value={writeTone}
                        onChange={(e) =>
                          setWriteTone(e.target.value as typeof writeTone)
                        }
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                      >
                        {Object.entries(t.tools.writer.tones).map(
                          ([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.tools.writer.inputLabel}
                    </label>
                    <textarea
                      rows={6}
                      value={writeInput}
                      onChange={(e) => setWriteInput(e.target.value)}
                      placeholder={t.tools.writer.inputPlaceholder}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                    />
                  </div>
                </>
              )}

              {/* Image Generation Inputs */}
              {activeTool === "image-generation" && (
                <>
                  {!capabilities.imageGeneration.configured ? (
                    <div className="rounded-xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-2">
                      <h3 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                        {t.tools.imageGeneration.notConfiguredTitle}
                      </h3>
                      <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-300">
                        {t.tools.imageGeneration.notConfiguredDesc}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                        <span>{t.tools.imageGeneration.configuredModelLabel}</span>
                        <span className="font-mono text-violet-700 dark:text-violet-400">
                          {capabilities.imageGeneration.model}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          {t.tools.imageGeneration.aspectRatioLabel}
                        </label>
                        <select
                          value={genAspect}
                          onChange={(e) =>
                            setGenAspect(e.target.value as typeof genAspect)
                          }
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                        >
                          {["1:1", "16:9", "9:16", "4:3", "3:4"].map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          {t.tools.imageGeneration.promptLabel}
                        </label>
                        <textarea
                          rows={5}
                          value={genPrompt}
                          onChange={(e) => setGenPrompt(e.target.value)}
                          placeholder={t.tools.imageGeneration.promptPlaceholder}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080D1A] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-violet-500/40"
                        />
                      </div>
                    </>
                  )}
                </>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Action Buttons */}
              {!(
                activeTool === "image-generation" &&
                !capabilities.imageGeneration.configured
              ) && (
                <div className="flex items-center gap-2.5 pt-1">
                  {isRunning && activeTool !== "image-generation" ? (
                    <button
                      type="button"
                      onClick={handleStop}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>{t.chat.stop}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleExecuteActiveTool()}
                      disabled={isRunning}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {isRunning
                          ? activeTool === "image-generation"
                            ? t.tools.imageGeneration.generatingBtn
                            : t.tools.running
                          : activeTool === "image-generation"
                          ? t.tools.imageGeneration.generateBtn
                          : t.tools.runTool}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Right / Output Panel */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1426] p-5 min-h-[380px] flex flex-col">
              <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200 dark:border-slate-800">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t.tools.outputTitle}
                </span>
                <div className="flex items-center gap-2">
                  {output && (
                    <button
                      type="button"
                      onClick={handleCopyOutput}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>{t.chat.copied}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{t.chat.copyResponse}</span>
                        </>
                      )}
                    </button>
                  )}
                  {(output || generatedImageUrl) && (
                    <button
                      type="button"
                      onClick={() => {
                        setOutput("");
                        setGeneratedImageUrl(null);
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      {t.tools.clearOutput}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1">
                {activeTool === "image-generation" && generatedImageUrl ? (
                  <div className="space-y-4">
                    <img
                      src={generatedImageUrl}
                      alt={genPrompt}
                      referrerPolicy="no-referrer"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 object-contain max-h-[520px]"
                    />
                    <a
                      href={generatedImageUrl}
                      download={`taha-ai-${Date.now()}.png`}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>{t.tools.imageGeneration.downloadBtn}</span>
                    </a>
                  </div>
                ) : output ? (
                  <MarkdownRenderer
                    content={output}
                    copyLabel={t.chat.copyCode}
                    copiedLabel={t.chat.copied}
                  />
                ) : isRunning ? (
                  <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    {t.tools.running}
                  </div>
                ) : (
                  <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    {t.tools.emptyOutput}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
