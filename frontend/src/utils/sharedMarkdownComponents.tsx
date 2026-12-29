import { useContext } from "react";
import { Check, X } from "lucide-react";
import MarkdownCodeBlock from "@/components/chat/MarkdownCodeBlock";
import MarkdownWritingBlock from "@/components/chat/MarkdownWritingBlock";
import { Source, SourceTrigger, SourceContent } from "@/components/ui/source";
import { CitationsContext } from "@/context/CitationsContext";

const TONE_TEXT_CLASS: Record<string, string> = {
  amber: "text-amber-700 dark:text-amber-300",
  yellow: "text-amber-700 dark:text-amber-300",
  emerald: "text-emerald-700 dark:text-emerald-300",
  green: "text-emerald-700 dark:text-emerald-300",
  // Labels must not read as links in the light theme: reserve blue for real links.
  sky: "text-[#6C6455] dark:text-sky-300",
  blue: "text-[#6C6455] dark:text-sky-300",
  violet: "text-[#8A5A14] dark:text-violet-300",
  purple: "text-[#8A5A14] dark:text-violet-300",
  rose: "text-rose-700 dark:text-rose-300",
  red: "text-rose-700 dark:text-rose-300",
  neutral: "text-stone-700 dark:text-stone-300",
  gray: "text-stone-700 dark:text-stone-300",
  stone: "text-stone-700 dark:text-stone-300",
  important: "text-amber-800 dark:text-amber-200 font-semibold",
  critical: "text-rose-700 dark:text-rose-300 font-semibold",
};

const TONE_MARK_CLASS: Record<string, string> = {
  amber: "bg-amber-500/15 text-amber-800 dark:text-amber-200 px-1 py-0.5 rounded",
  yellow: "bg-amber-500/15 text-amber-800 dark:text-amber-200 px-1 py-0.5 rounded",
  emerald: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 px-1 py-0.5 rounded",
  green: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 px-1 py-0.5 rounded",
  sky: "bg-[#2F6A70]/14 text-[#245357] dark:bg-sky-500/15 dark:text-sky-200 px-1 py-0.5 rounded",
  blue: "bg-[#2F6A70]/14 text-[#245357] dark:bg-sky-500/15 dark:text-sky-200 px-1 py-0.5 rounded",
  violet: "bg-[#8A5A14]/14 text-[#6B4510] dark:bg-violet-500/15 dark:text-violet-200 px-1 py-0.5 rounded",
  purple: "bg-[#8A5A14]/14 text-[#6B4510] dark:bg-violet-500/15 dark:text-violet-200 px-1 py-0.5 rounded",
  rose: "bg-rose-500/15 text-rose-800 dark:text-rose-200 px-1 py-0.5 rounded",
  red: "bg-rose-500/15 text-rose-800 dark:text-rose-200 px-1 py-0.5 rounded",
  neutral: "bg-stone-500/15 text-stone-800 dark:bg-stone-400/15 dark:text-stone-200 px-1 py-0.5 rounded",
  gray: "bg-stone-500/15 text-stone-800 dark:bg-stone-400/15 dark:text-stone-200 px-1 py-0.5 rounded",
  stone: "bg-stone-500/15 text-stone-800 dark:bg-stone-400/15 dark:text-stone-200 px-1 py-0.5 rounded",
  important:
    "bg-amber-500/25 text-amber-950 dark:bg-amber-400/25 dark:text-amber-100 font-semibold px-1.5 py-0.5 rounded ring-1 ring-amber-500/35",
  critical:
    "bg-rose-500/25 text-rose-950 dark:bg-rose-500/25 dark:text-rose-100 font-semibold px-1.5 py-0.5 rounded ring-1 ring-rose-500/40",
};

export const MarkdownLink = ({ href, children, ...props }: any) => {
  const citations = useContext(CitationsContext);
  if (!href) return <a {...props}>{children}</a>;

  const isExternal = href.startsWith("http://") || href.startsWith("https://");
  if (!isExternal) {
    return (
      <a href={href} {...props} className="iris-link">
        {children}
      </a>
    );
  }

  // Look for matching citation in citations array
  const normHref = href.trim().toLowerCase().replace(/\/$/, "");
  const matchedCitation = citations?.find((c) => {
    const normC = (c.url || "").trim().toLowerCase().replace(/\/$/, "");
    return normC === normHref || normHref.startsWith(normC) || normC.startsWith(normHref);
  });

  let domain = "";
  try {
    domain = new URL(href).hostname.replace(/^www\./, "");
  } catch {
    domain = href;
  }

  const childText = typeof children === "string" ? children.trim() : "";
  const isNumericCitation = /^\d+$/.test(childText) || /^\[\d+\]$/.test(childText);
  const label = isNumericCitation ? childText.replace(/\D/g, "") : (childText || domain);
  const title = matchedCitation?.title || (childText && !isNumericCitation ? childText : domain) || domain;
  const description = matchedCitation?.content || href;

  return (
    <Source href={href}>
      <SourceTrigger
        label={label}
        showFavicon={true}
        className={isNumericCitation ? "mx-0.5 px-1.5" : "mx-1 px-2"}
      />
      <SourceContent title={title} description={description} />
    </Source>
  );
};

export const sharedMarkdownComponents = (isStreaming = false) => ({
  code({ className, children, ...props }: any) {
    const rawCode = String(children ?? "").replace(/^[\r\n]+/, "").replace(/[\r\n]+$/, "");
    const language = className?.replace("language-", "") || "";
    const isBlock = Boolean(language) || rawCode.includes("\n");

    if (!isBlock) {
      return (
        <code className={`iris-md-inline-code${className ? ` ${className}` : ""}`} {...props}>
          {children}
        </code>
      );
    }

    if (language === "writing") {
      return <MarkdownWritingBlock content={rawCode} />;
    }

    return <MarkdownCodeBlock code={rawCode} language={language} isStreaming={isStreaming} />;
  },
  pre({ children }: any) {
    return <>{children}</>;
  },
  a: MarkdownLink,
  span({ children, className, node: _node, ...props }: any) {
    const tone = String(props["data-tone"] || props["data-color"] || "").toLowerCase();
    if (tone === "done" || tone === "miss") {
      const { "data-tone": _tone, "data-color": _color, ...rest } = props;
      const isDone = tone === "done";
      return (
        <span
          className={`iris-status-icon ${isDone ? "iris-status-icon-done" : "iris-status-icon-miss"} ${className || ""}`.trim()}
          role="img"
          aria-label={isDone ? "Done" : "Not done"}
          title={isDone ? "Done" : "Not done"}
          {...rest}
        >
          {isDone ? (
            <Check size={14} strokeWidth={2.5} aria-hidden="true" />
          ) : (
            <X size={14} strokeWidth={2.5} aria-hidden="true" />
          )}
        </span>
      );
    }
    const toneClass = TONE_TEXT_CLASS[tone];
    return (
      <span className={toneClass ? `${toneClass} ${className || ""}`.trim() : className} {...props}>
        {children}
      </span>
    );
  },
  mark({ children, className, ...props }: any) {
    const tone = String(props["data-tone"] || props["data-color"] || "neutral").toLowerCase();
    const toneClass = TONE_MARK_CLASS[tone] || TONE_MARK_CLASS.neutral;
    return (
      <mark className={`${toneClass} ${className || ""}`.trim()} {...props}>
        {children}
      </mark>
    );
  },
  table({ children, ...props }: any) {
    return (
      <div className="tableWrapper">
        <table {...props}>{children}</table>
      </div>
    );
  },
});
