import { useMemo } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Circle, AlertTriangle, Loader2 } from "lucide-react";
import IrisMarkdownRenderer from "../IrisMarkdownRenderer";
import { sanitizeStream } from "@/utils/streamSanitizer";

type Tone = "amber" | "emerald" | "sky" | "violet" | "rose";

type CardBlock =
  | { type: "text"; markdown: string }
  | { type: "kv"; rows: Array<{ label: string; value: string; tone?: Tone }> }
  | { type: "columns"; cols: Array<{ title: string; badge?: string; items: string[] }> }
  | { type: "steps"; items: Array<{ label: string; detail?: string; state?: "done" | "active" | "warn" }> }
  | { type: "callout"; tone?: Tone; text: string };

interface DynamicCardPayload {
  title?: string;
  subtitle?: string;
  badge?: string;
  blocks: CardBlock[];
}

const CALLOUT_STYLES: Record<Tone, string> = {
  amber: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200",
  emerald: "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200",
  sky: "border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-200",
  violet: "border-violet-500/30 bg-violet-500/10 text-violet-800 dark:text-violet-200",
  rose: "border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200",
};

const KV_VALUE_TONE: Record<Tone, string> = {
  amber: "text-amber-700 dark:text-amber-300",
  emerald: "text-emerald-700 dark:text-emerald-300",
  sky: "text-sky-700 dark:text-sky-300",
  violet: "text-violet-700 dark:text-violet-300",
  rose: "text-rose-700 dark:text-rose-300",
};

function extractStringField(raw: string, key: string): string | undefined {
  const match = raw.match(new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`));
  if (!match) return undefined;
  try {
    return JSON.parse(`"${match[1]}"`);
  } catch {
    return match[1];
  }
}

/**
 * Best-effort incremental parser so completed header fields and blocks render
 * progressively while the JSON fence is still streaming.
 */
function parsePartialCardPayload(raw: string): { payload: DynamicCardPayload | null; isComplete: boolean } {
  const trimmed = raw.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && Array.isArray(parsed.blocks)) {
      return { payload: parsed as DynamicCardPayload, isComplete: true };
    }
  } catch {
    // Fall through to incremental extraction while streaming
  }

  const title = extractStringField(trimmed, "title");
  const subtitle = extractStringField(trimmed, "subtitle");
  const badge = extractStringField(trimmed, "badge");

  const blocksMatch = trimmed.match(/"blocks"\s*:\s*\[/);
  const blocks: CardBlock[] = [];

  if (blocksMatch && blocksMatch.index !== undefined) {
    let i = blocksMatch.index + blocksMatch[0].length;
    let depth = 0;
    let inString = false;
    let escaped = false;
    let blockStart = -1;

    for (; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }

      if (ch === '"') {
        inString = true;
      } else if (ch === "{") {
        if (depth === 0) blockStart = i;
        depth++;
      } else if (ch === "}") {
        depth--;
        if (depth === 0 && blockStart !== -1) {
          const slice = trimmed.slice(blockStart, i + 1);
          try {
            const parsedBlock = JSON.parse(slice);
            if (parsedBlock && typeof parsedBlock.type === "string") {
              blocks.push(parsedBlock as CardBlock);
            }
          } catch {
            // Skip malformed partial block
          }
          blockStart = -1;
        }
      } else if (ch === "]" && depth === 0) {
        break;
      }
    }
  }

  if (!title && !subtitle && !badge && blocks.length === 0) {
    return { payload: null, isComplete: false };
  }

  return {
    payload: { title, subtitle, badge, blocks },
    isComplete: false,
  };
}

interface DynamicCardBlockProps {
  data: string;
  isStreaming?: boolean;
}

const DynamicCardBlock = ({ data, isStreaming = false }: DynamicCardBlockProps) => {
  const { payload, isComplete } = useMemo(() => parsePartialCardPayload(data), [data]);

  if (!payload) {
    if (isStreaming) {
      return (
        <div className="my-3 flex h-24 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--divider)] bg-[var(--surface-muted)] p-4">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
          <span className="text-xs text-[var(--muted-text)]">Building visual card…</span>
        </div>
      );
    }
    return (
      <pre className="my-3 overflow-x-auto rounded-lg border border-[var(--divider)] bg-[var(--code-bg)] p-3 text-xs text-[var(--text-main)]">
        {data}
      </pre>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="my-3 overflow-hidden rounded-xl border border-[var(--divider)] bg-black/[0.02] dark:bg-white/[0.02]"
    >
      {(payload.title || payload.subtitle || payload.badge) && (
        <div className="flex items-start justify-between gap-3 border-b border-[var(--divider)] px-4 py-3">
          <div className="min-w-0">
            {payload.title && (
              <h4 className="text-sm font-semibold text-[var(--text-strong)] leading-snug">
                {payload.title}
              </h4>
            )}
            {payload.subtitle && (
              <p className="mt-0.5 text-xs text-[var(--muted-text)]">{payload.subtitle}</p>
            )}
          </div>
          {payload.badge && (
            <span className="shrink-0 rounded-full border border-[var(--divider)] bg-[var(--surface-ghost)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-main)]">
              {payload.badge}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3.5 p-4">
        {payload.blocks.map((block, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            {renderCardBlock(block)}
          </motion.div>
        ))}

        {isStreaming && !isComplete && (
          <div className="flex items-center gap-2 text-xs text-[var(--muted-text)] pt-1">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
            <span>Streaming…</span>
          </div>
        )}
      </div>
    </motion.div>
  );
};

function renderCardBlock(block: CardBlock) {
  if (block.type === "text" && block.markdown) {
    return (
      <div className="text-sm leading-relaxed">
        <IrisMarkdownRenderer content={sanitizeStream(block.markdown)} />
      </div>
    );
  }

  if (block.type === "kv" && Array.isArray(block.rows)) {
    return (
      <div className="divide-y divide-[var(--divider)] rounded-lg border border-[var(--divider)] bg-black/[0.02] dark:bg-white/[0.025]">
        {block.rows.map((row, rIdx) => (
          <div
            key={rIdx}
            className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4 px-3 py-2 text-xs"
          >
            <span className="shrink-0 font-medium text-[var(--muted-text)]">{row.label}</span>
            <span
              className={`sm:text-right break-words ${
                row.tone && KV_VALUE_TONE[row.tone]
                  ? KV_VALUE_TONE[row.tone]
                  : "text-[var(--text-strong)]"
              }`}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (block.type === "columns" && Array.isArray(block.cols)) {
    return (
      <div
        className={`grid grid-cols-1 gap-2.5 ${
          block.cols.length === 2
            ? "sm:grid-cols-2"
            : block.cols.length >= 3
              ? "sm:grid-cols-2 lg:grid-cols-3"
              : ""
        }`}
      >
        {block.cols.map((col, cIdx) => (
          <div
            key={cIdx}
            className="rounded-lg border border-[var(--divider)] bg-black/[0.02] dark:bg-white/[0.025] p-3"
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-semibold text-[var(--text-strong)]">{col.title}</span>
              {col.badge && (
                <span className="rounded-full bg-[var(--surface-ghost)] px-2 py-0.5 text-[10px] text-[var(--muted-text)]">
                  {col.badge}
                </span>
              )}
            </div>
            <ul className="space-y-1 text-xs text-[var(--muted-text)]">
              {(col.items ?? []).map((item, iIdx) => (
                <li key={iIdx} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--muted-text)] opacity-60" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    );
  }

  if (block.type === "steps" && Array.isArray(block.items)) {
    return (
      <div className="flex flex-col gap-2">
        {block.items.map((step, sIdx) => (
          <div key={sIdx} className="flex items-start gap-2.5 text-xs">
            {step.state === "done" ? (
              <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-500" />
            ) : step.state === "warn" ? (
              <AlertTriangle size={14} className="mt-0.5 shrink-0 text-amber-500" />
            ) : (
              <Circle size={14} className="mt-0.5 shrink-0 text-[var(--muted-text)]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium text-[var(--text-strong)]">{step.label}</p>
              {step.detail && <p className="mt-0.5 text-[var(--muted-text)]">{step.detail}</p>}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (block.type === "callout" && block.text) {
    const tone = block.tone && CALLOUT_STYLES[block.tone] ? block.tone : "sky";
    return (
      <div className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${CALLOUT_STYLES[tone]}`}>
        {block.text}
      </div>
    );
  }

  return null;
}

export default DynamicCardBlock;
