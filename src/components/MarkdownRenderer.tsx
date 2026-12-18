import hljs from "highlight.js";
import { Check, Copy } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownRendererProps {
  content: string;
  copyLabel?: string;
  copiedLabel?: string;
}

interface CodeBlockProps {
  language: string;
  code: string;
  copyLabel: string;
  copiedLabel: string;
}

function CodeBlock({ language, code, copyLabel, copiedLabel }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const highlighted = useMemo(() => {
    const trimmed = code.replace(/\n$/, "");
    try {
      if (language && hljs.getLanguage(language)) {
        return hljs.highlight(trimmed, { language }).value;
      }
      return hljs.highlightAuto(trimmed).value;
    } catch {
      return trimmed
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }
  }, [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code.replace(/\n$/, ""));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div
      dir="ltr"
      className="my-4 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] text-left"
    >
      <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#10182C]">
        <span className="font-mono text-xs text-slate-600 dark:text-slate-400">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>{copyLabel}</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono">
        <code
          className={`hljs ${language ? `language-${language}` : ""}`}
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
      </pre>
    </div>
  );
}

function extractText(node: ReactNode): string {
  if (typeof node === "string") return node;
  if (typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractText).join("");
  if (node && typeof node === "object" && "props" in node) {
    const el = node as { props?: { children?: ReactNode } };
    return extractText(el.props?.children);
  }
  return "";
}

export function MarkdownRenderer({
  content,
  copyLabel = "Copy",
  copiedLabel = "Copied",
}: MarkdownRendererProps) {
  return (
    <div className="prose-taha max-w-none text-[15px] leading-[1.7] text-slate-800 dark:text-slate-200 break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mt-6 mb-3 text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mt-5 mb-2.5 text-lg font-semibold text-slate-900 dark:text-white tracking-tight">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-4 mb-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="mb-3.5 last:mb-0">{children}</p>,
          ul: ({ children }) => (
            <ul className="mb-3.5 list-disc ps-5 space-y-1.5 marker:text-violet-500">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-3.5 list-decimal ps-5 space-y-1.5 marker:text-violet-500 marker:font-medium">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-[#0F172A] px-4 py-3 text-slate-700 dark:text-slate-300">
              {children}
            </blockquote>
          ),
          a: ({ href, children }) => {
            const safeHref =
              href && /^(https?:|mailto:)/i.test(href) ? href : undefined;
            return (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-violet-700 dark:text-violet-400 underline underline-offset-4 hover:text-violet-600 dark:hover:text-violet-300 transition-colors"
              >
                {children}
              </a>
            );
          },
          hr: () => (
            <hr className="my-6 border-slate-200 dark:border-slate-800" />
          ),
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-sm border-collapse">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-slate-100 dark:bg-[#10182C] text-slate-800 dark:text-slate-200">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3.5 py-2.5 text-start font-semibold border-b border-slate-200 dark:border-slate-800">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3.5 py-2.5 border-b border-slate-200/70 dark:border-slate-800/70 tabular-nums">
              {children}
            </td>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children }) => {
            const match = /language-([\w-]+)/.exec(className || "");
            const codeString = extractText(children);
            const isMultiline = Boolean(match) || codeString.includes("\n");

            if (isMultiline) {
              return (
                <CodeBlock
                  language={match?.[1] || ""}
                  code={codeString}
                  copyLabel={copyLabel}
                  copiedLabel={copiedLabel}
                />
              );
            }

            return (
              <code
                dir="ltr"
                className="inline-block px-1.5 py-0.5 mx-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800/80 text-violet-800 dark:text-violet-300 font-mono text-[13px]"
              >
                {children}
              </code>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
