import { useRef } from "react";
import { Outlet } from "react-router-dom";

export default function AuthLayout() {
  const scrollTimerRef = useRef<number | null>(null);

  const handleFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (!["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }

    // Wait briefly for --keyboard-offset to settle on Android/iOS, then keep focused field visible
    scrollTimerRef.current = window.setTimeout(() => {
      target.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 120);
  };

  return (
    <div
      onFocusCapture={handleFocusCapture}
      style={{ height: "calc(100dvh - var(--keyboard-offset, 0px))" }}
      className="relative flex w-full flex-col items-center overflow-x-hidden overflow-y-auto overscroll-y-contain bg-black p-4 text-zinc-100 sm:p-6 transition-[height] duration-150 ease-out"
    >
      {/* Subtle top ambient spotlight (Linear / Vercel modern-minimal aesthetic) */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute left-1/2 -top-36 -translate-x-1/2 h-[440px] w-[680px] max-w-full rounded-full bg-gradient-to-b from-indigo-500/10 via-purple-500/5 to-transparent blur-[110px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(255,255,255,0.025)_0%,transparent_65%)]" />
      </div>

      <div className="relative z-10 my-auto w-full max-w-[340px] py-2 sm:max-w-[360px]">
        <Outlet />
      </div>
    </div>
  );
}
