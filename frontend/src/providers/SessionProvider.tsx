import { useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { requestSessionRefresh } from "@/lib/api";
import { initializeConnectivity, isOnline, subscribeToConnectivity } from "@/lib/connectivity";

export const SessionProvider = ({ children }: { children: React.ReactNode }) => {
  const { clearAuth, markAuthChecked, markOfflineSession } = useAuthStore();

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    const handleAuthFailure = (error: unknown) => {
      const authError = error as {
        response?: { status?: number };
        code?: string;
      };
      const status = authError.response?.status;

      if ([401, 403].includes(status ?? 0)) {
        const hadPreviousUser = Boolean(useAuthStore.getState().user);
        clearAuth();
        if (hadPreviousUser) {
          import("sonner").then(({ toast }) => {
            toast.error("Session expired. Please log in again.", {
              id: "session-expired",
            });
          });
        }
        return;
      }

      // Only fall back to an offline session while actually offline. When
      // online, keep the normal auth flow without an offline bypass.
      if (!authError.response && !isOnline() && useAuthStore.getState().user) {
        markOfflineSession();
      }
    };

    const refreshSession = async () => {
      if (!isOnline()) return;

      try {
        await requestSessionRefresh();
      } catch (error: unknown) {
        if (!cancelled) handleAuthFailure(error);
      } finally {
        if (!cancelled) markAuthChecked();
      }
    };

    const initAuth = async () => {
      await initializeConnectivity();
      if (cancelled) return;

      unsubscribe = subscribeToConnectivity((online) => {
        if (cancelled) return;

        if (online) {
          // Back online: resume the normal session refresh flow.
          void refreshSession();
        } else if (useAuthStore.getState().user) {
          markOfflineSession();
        }
      });

      // A cached profile is enough to open the local workspace while offline.
      // Skip session token requests entirely when there is no connection.
      if (!isOnline()) {
        if (useAuthStore.getState().user) {
          markOfflineSession();
        }
        if (!cancelled) markAuthChecked();
        return;
      }

      await refreshSession();
    };

    void initAuth();

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [clearAuth, markAuthChecked, markOfflineSession]);

  return <>{children}</>;
};
