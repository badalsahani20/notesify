import { useCallback, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

interface UsePullToRefreshOptions {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onRefresh: () => Promise<void>;
  threshold?: number;
  maxPull?: number;
  disabled?: boolean;
}

export function usePullToRefresh({
  scrollRef,
  onRefresh,
  threshold = 56,
  maxPull = 84,
  disabled = false,
}: UsePullToRefreshOptions) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const startYRef = useRef<number | null>(null);
  const didHapticRef = useRef(false);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (disabled || isRefreshing) return;

      const el = scrollRef.current;
      if (!el || el.scrollTop > 0) return;

      startYRef.current = e.touches[0]?.clientY ?? null;
      didHapticRef.current = false;
    },
    [disabled, isRefreshing, scrollRef]
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (startYRef.current === null || disabled || isRefreshing) return;
      const el = scrollRef.current;
      if (!el || el.scrollTop > 0) {
        startYRef.current = null;
        setPullDistance(0);
        return;
      }
      const currentY = e.touches[0]?.clientY ?? startYRef.current;
      const rawDelta = currentY - startYRef.current;
      if (rawDelta <= 0) {
        setPullDistance(0);
        return;
      }
      const damped = Math.min(maxPull, rawDelta * 0.45);
      setPullDistance(damped);

      if (damped >= threshold && !didHapticRef.current) {
        didHapticRef.current = true;
        if (Capacitor.isNativePlatform()) {
          void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
        }
      }
    },
    [disabled, isRefreshing, maxPull, scrollRef, threshold]
  );

  const onTouchEnd = useCallback(async () => {
    if (startYRef.current === null) return;
    startYRef.current = null;

    if (pullDistance >= threshold && !isRefreshing) {
      setIsRefreshing(true);
      setPullDistance(threshold * 0.75);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  }, [isRefreshing, onRefresh, pullDistance, threshold]);

  return {
    pullDistance,
    isRefreshing,
    isReady: pullDistance >= threshold,
    touchHandlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
      onTouchCancel: onTouchEnd,
    },
  };
}
