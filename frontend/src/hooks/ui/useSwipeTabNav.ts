import { useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

interface UseSwipeTabNavOptions {
  enabled: boolean;
}

const EDGE_GUARD_PX = 28;
const MIN_SWIPE_DISTANCE_PX = 60;
const MAX_SWIPE_DURATION_MS = 450;

export const useSwipeTabNav = ({ enabled }: UseSwipeTabNavOptions) => {
  const navigate = useNavigate();
  const location = useLocation();
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const getCurrentTabIndex = () => {
    const p = location.pathname;
    if (p.startsWith("/chat")) return 2;
    if (p.startsWith("/folders")) return 1;
    return 0; // Notes (/, /favorites, /tags/:tag, etc.)
  };

  const navigateToTab = (index: number) => {
    if (index === 0) {
      navigate("/");
    } else if (index === 1) {
      navigate("/folders");
    } else if (index === 2) {
      const lastSession = sessionStorage.getItem("notesify_last_chat_session");
      navigate(lastSession ? `/chat/${lastSession}` : "/chat");
    }
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (!enabled || e.touches.length !== 1) return;

    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        "input, textarea, select, [contenteditable='true'], .no-scrollbar, [data-no-swipe]"
      )
    ) {
      touchStartRef.current = null;
      return;
    }

    const touch = e.touches[0];
    // Respect Android system edge back gestures
    if (
      touch.clientX < EDGE_GUARD_PX ||
      touch.clientX > window.innerWidth - EDGE_GUARD_PX
    ) {
      touchStartRef.current = null;
      return;
    }

    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!enabled || !touchStartRef.current || e.changedTouches.length !== 1) {
      touchStartRef.current = null;
      return;
    }

    const start = touchStartRef.current;
    touchStartRef.current = null;

    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    const elapsed = Date.now() - start.time;

    if (elapsed > MAX_SWIPE_DURATION_MS) return;
    if (Math.abs(dx) < MIN_SWIPE_DISTANCE_PX) return;
    // Require clear horizontal intent so vertical scrolling never switches tabs
    if (Math.abs(dx) <= Math.abs(dy) * 1.6) return;

    const currentIndex = getCurrentTabIndex();
    if (dx < 0 && currentIndex < 2) {
      // Swipe left → next tab (Notes -> Notebooks -> Iris)
      navigateToTab(currentIndex + 1);
    } else if (dx > 0 && currentIndex > 0) {
      // Swipe right → previous tab (Iris -> Notebooks -> Notes)
      navigateToTab(currentIndex - 1);
    }
  };

  return { onTouchStart, onTouchEnd };
};
