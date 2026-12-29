import React from "react";
import { Sparkles, Clock } from "lucide-react";
import { useUserStats } from "@/hooks/user/useUserStats";
import { useMediaQuery } from "@/hooks/ui/useMediaQuery";
import { getDailyResetDisplay } from "@/utils/quotaUtils";
import { Popover } from "radix-ui";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface AiUsageContextIndicatorProps {
  variant?: "rail" | "badge" | "compact";
  className?: string;
}

export const AiUsageContextIndicator: React.FC<AiUsageContextIndicatorProps> = ({
  variant = "rail",
  className = "",
}) => {
  const { data: stats, isLoading } = useUserStats();
  const isMobile = useMediaQuery("(max-width: 960px)");
  const [mobilePopoverOpen, setMobilePopoverOpen] = React.useState(false);

  const tokensUsed = stats?.tokensUsed ?? stats?.aiCount ?? 0;
  const tokensLimit = stats?.tokensLimit ?? 100000;
  const tokensInput = stats?.tokensInput ?? 0;
  const tokensOutput = stats?.tokensOutput ?? 0;
  const tier = (stats?.tier || "free").toUpperCase();

  const usageRatio = tokensLimit > 0 ? tokensUsed / tokensLimit : 0;
  const pct = Math.min(Math.round(usageRatio * 100), 100);

  // Dynamic status color based on saturation (warm palette, readable on light and dark)
  const getStatusColor = (percentage: number) => {
    if (percentage >= 90) return { stroke: "#B93A2B", text: "text-rose-700 dark:text-rose-400", bg: "bg-rose-500/10", border: "border-rose-500/30" };
    if (percentage >= 70) return { stroke: "#B7791F", text: "text-amber-700 dark:text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/30" };
    return { stroke: "var(--primary-color)", text: "text-[var(--text-main)]", bg: "bg-transparent", border: "border-[var(--divider)] dark:border-white/[0.08]" };
  };

  const status = getStatusColor(pct);

  // SVG ring configuration
  const radius = 10;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const indicator = variant === "rail" ? (
    <button
      type="button"
      aria-label={`Daily AI token usage: ${pct}% of daily limit`}
      aria-expanded={isMobile ? mobilePopoverOpen : undefined}
      className={`group flex items-center justify-center gap-1 px-1.5 py-0.5 rounded-full border transition-all cursor-pointer hover:scale-105 active:scale-95 ${status.bg} ${status.border} ${className}`}
      style={{ WebkitAppRegion: "no-drag" } as any}
    >
      <svg className="w-3.5 h-3.5 -rotate-90 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r={radius} className="stroke-black/[0.10] dark:stroke-white/15" strokeWidth="3.5" fill="transparent" />
        <circle
          cx="12" cy="12" r={radius} stroke={status.stroke} strokeWidth="3.5"
          strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
          strokeLinecap="round" fill="transparent" className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className="inline text-[10px] font-medium tracking-normal text-[var(--muted-text)]">
        Daily
      </span>
      <span className={`text-[10px] font-bold tracking-tighter ${status.text}`}>
        {isLoading ? "…" : `${pct}%`}
      </span>
    </button>
  ) : variant === "badge" ? (
    <button
      type="button"
      aria-label={`Daily AI token usage: ${pct}% of daily limit`}
      aria-expanded={isMobile ? mobilePopoverOpen : undefined}
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-medium transition-all hover:bg-[var(--surface-ghost)] cursor-pointer ${status.bg} ${status.border} ${className}`}
      style={{ WebkitAppRegion: "no-drag" } as any}
    >
      <svg className="w-3.5 h-3.5 -rotate-90 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r={radius} className="stroke-black/[0.10] dark:stroke-white/15" strokeWidth="3" fill="transparent" />
        <circle
          cx="12" cy="12" r={radius} stroke={status.stroke} strokeWidth="3"
          strokeDasharray={circumference} strokeDashoffset={strokeDashoffset}
          strokeLinecap="round" fill="transparent" className="transition-all duration-700 ease-out"
        />
      </svg>
      <span className={status.text}>{pct}%</span>
      <span className="text-[var(--muted-text)]">daily</span>
    </button>
  ) : (
    <button
      type="button"
      aria-label={`Daily AI token usage: ${pct}% of daily limit`}
      aria-expanded={isMobile ? mobilePopoverOpen : undefined}
      className={`inline-flex items-center justify-center w-6 h-6 rounded-full border ${status.bg} ${status.border} cursor-pointer ${className}`}
    >
      <span className={`text-[9px] font-bold ${status.text}`}>{pct}%</span>
    </button>
  );

  const quotaContent = (
    <>
          {/* Header */}
          <div className="flex items-center justify-between pb-2 mb-2 border-b border-white/10">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-white/90">
              <Sparkles size={13} className="text-amber-400" />
              <span>Daily AI Token Usage</span>
            </div>
            <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-white/10 text-white/70">
              {tier}
            </span>
          </div>

          {/* Gauge Summary */}
          <div className="flex items-baseline justify-between mb-1.5">
            <span className="text-xl font-bold tracking-tight text-white">
              {pct}% <span className="text-xs font-normal text-white/50">of daily limit</span>
            </span>
            <span className="text-[11px] text-white/60">
              {tokensUsed.toLocaleString()} / {tokensLimit.toLocaleString()}
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden mb-3">
            <div
              className="h-full rounded-full transition-all duration-700 ease-out"
              style={{
                width: `${pct}%`,
                backgroundColor: status.stroke,
                boxShadow: `0 0 8px ${status.stroke}66`,
              }}
            />
          </div>

          {/* Input vs Output breakdown */}
          <div className="grid grid-cols-2 gap-2 p-2 rounded-lg bg-white/5 border border-white/5 text-[11px] mb-2.5">
            <div>
              <p className="text-white/40 text-[10px] uppercase tracking-wider">Input</p>
              <p className="font-semibold text-white/80">{tokensInput.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-white/40 text-[10px] uppercase tracking-wider">Output</p>
              <p className="font-semibold text-white/80">{tokensOutput.toLocaleString()}</p>
            </div>
          </div>

          {/* Reset Schedule */}
          <div className="flex items-center gap-1.5 text-[10px] text-white/45">
            <Clock size={11} className="shrink-0" />
            <span>{getDailyResetDisplay().fullText}</span>
          </div>
    </>
  );

  return (
    <TooltipProvider delayDuration={150}>
      {isMobile ? (
        <Popover.Root open={mobilePopoverOpen} onOpenChange={setMobilePopoverOpen}>
          <Popover.Trigger asChild>{indicator}</Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              side="top"
              align="center"
              sideOffset={8}
              className="z-50 w-64 rounded-xl border border-white/15 bg-zinc-950/95 p-3.5 text-zinc-100 shadow-2xl backdrop-blur-xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
            >
              {quotaContent}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>{indicator}</TooltipTrigger>
          <TooltipContent
            side="right"
            sideOffset={8}
            className="z-50 w-64 rounded-xl border border-white/15 bg-zinc-950/95 p-3.5 text-zinc-100 shadow-2xl backdrop-blur-xl animate-in fade-in-0 zoom-in-95"
          >
            {quotaContent}
          </TooltipContent>
        </Tooltip>
      )}
    </TooltipProvider>
  );
};

export default AiUsageContextIndicator;
