import { RotateCw } from "lucide-react";

interface PullToRefreshIndicatorProps {
  pullDistance: number;
  isRefreshing: boolean;
  isReady: boolean;
}

export function PullToRefreshIndicator({
  pullDistance,
  isRefreshing,
  isReady,
}: PullToRefreshIndicatorProps) {
  if (pullDistance <= 0 && !isRefreshing) return null;

  return (
    <div
      style={{ height: `${pullDistance}px` }}
      className="flex items-center justify-center overflow-hidden transition-[height] duration-150 ease-out shrink-0"
    >
      <div className="flex items-center gap-1.5 rounded-full border border-[var(--divider)] bg-[var(--panel-bg-strong)] px-3 py-1 text-[11px] font-medium text-[var(--muted-text)] shadow-sm">
        <RotateCw
          size={12}
          className={isRefreshing ? "animate-spin text-[var(--text-strong)]" : ""}
        />
        <span>
          {isRefreshing ? "Syncing..." : isReady ? "Release to sync" : "Pull to sync"}
        </span>
      </div>
    </div>
  );
}
