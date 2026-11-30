import { Wand2, Loader2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { actionMeta } from "@/components/ai/types";
import type { useAiChat } from "@/hooks/ai/useAiChat";

type Props = {
  aiChat: ReturnType<typeof useAiChat>;
  onOpenAiPanel: () => void;
  onOpenTools: () => void;
  /** True while the reader is scrolling; the pill gets out of the way. */
  hidden?: boolean;
  yOffset?: number;
};

export const MobileAiActions = ({
  aiChat,
  onOpenAiPanel,
  onOpenTools,
  hidden = false,
  yOffset = 0,
}: Props) => {
  return (
    <div
      className={[
        "fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pointer-events-none",
        "transition-all duration-200",
        hidden ? "opacity-0 translate-y-3" : "opacity-100 translate-y-0",
      ].join(" ")}
      style={yOffset > 0 ? { transform: `translateY(-${yOffset}px)` } : undefined}
      aria-hidden={hidden}
    >
      <div
        className={[
          "pointer-events-auto flex items-center gap-1 rounded-full p-1",
          "bg-[var(--panel-bg-strong)] border border-[var(--divider)]",
          "shadow-[0_10px_28px_rgba(0,0,0,0.35)]",
        ].join(" ")}
      >
        {/* Aa — expand formatting tools */}
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onOpenTools}
          aria-label="Open formatting tools"
          className="inline-flex h-8 items-center justify-center rounded-full px-3 text-xs font-semibold tracking-tight text-[var(--text-strong)] hover:bg-[var(--surface-ghost)] active:scale-95 transition-all touch-manipulation cursor-pointer"
        >
          Aa
        </button>

        <div className="h-4 w-px bg-[var(--divider)]" aria-hidden="true" />

        {/* Actions dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[var(--text-main)] hover:bg-[var(--surface-ghost)] active:scale-95 transition-all touch-manipulation cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
              aria-label="AI Actions"
              disabled={aiChat.loadingAction !== null}
            >
              {aiChat.loadingAction ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Wand2 size={13} className="opacity-80" />
              )}
              <span>{aiChat.loadingAction ? "Thinking..." : "Actions"}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="center"
            side="top"
            sideOffset={10}
            className="assistant-actions-menu w-44 shadow-md z-[99999]"
          >
            {(Object.keys(actionMeta) as (keyof typeof actionMeta)[]).map((action) => (
              <DropdownMenuItem
                key={action}
                onClick={() => void aiChat.runAction(action)}
                className="assistant-actions-menu-item cursor-pointer text-sm py-1.5 transition-colors"
              >
                {actionMeta[action].label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Ask AI */}
        <button
          type="button"
          onClick={onOpenAiPanel}
          aria-label="Ask AI"
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--surface-ghost)] border border-[var(--divider)] px-3 text-xs font-medium text-[var(--text-strong)] hover:bg-[var(--accent-soft)] active:scale-95 transition-all touch-manipulation cursor-pointer"
        >
          <div
            className="iris-orb shrink-0"
            style={{ width: "12px", height: "12px", borderWidth: "1px", boxShadow: "none" }}
          />
          <span>Ask AI</span>
        </button>
      </div>
    </div>
  );
};
