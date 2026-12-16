import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
} from "lucide-react";
import { CURRENT_VERSION } from "@/hooks/user/useWhatsNew";
import demoNotesGif from "@/assets/update/demo-notes-generation.gif";
import demoSummarizationGif from "@/assets/update/demo-summarization.gif";

interface WhatsNewModalProps {
  isOpen: boolean;
  onDismiss: () => void;
}

const SLIDES = [
  {
    id: "generation",
    eyebrow: "Inline Commands",
    title: "Type / anywhere to write with Iris",
    description:
      "Draft structured notes, tables, or outlines right at your cursor with an in-document preview. Press Enter to keep or Esc to discard.",
    gif: demoNotesGif,
    alt: "Instant AI Note Generation Showcase",
  },
  {
    id: "summarization",
    eyebrow: "Document Intelligence",
    title: "Inline summaries & key takeaways",
    description:
      "Summarize long notes and pull out action items directly in place without switching tabs, plus export to Markdown or import .md, .txt, and .html files.",
    gif: demoSummarizationGif,
    alt: "Note Summarization Showcase",
  },
];

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({ isOpen, onDismiss }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setCurrentSlide(0);
      setDirection(0);
    }
  }, [isOpen]);

  const goToSlide = (newIndex: number) => {
    setDirection(newIndex > currentSlide ? 1 : -1);
    setCurrentSlide(newIndex);
  };

  const nextSlide = () => {
    if (currentSlide < SLIDES.length - 1) {
      goToSlide(currentSlide + 1);
    }
  };

  const prevSlide = () => {
    if (currentSlide > 0) {
      goToSlide(currentSlide - 1);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onDismiss();
      } else if (e.key === "ArrowRight" && currentSlide < SLIDES.length - 1) {
        e.preventDefault();
        goToSlide(currentSlide + 1);
      } else if (e.key === "ArrowLeft" && currentSlide > 0) {
        e.preventDefault();
        goToSlide(currentSlide - 1);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, currentSlide, onDismiss]);

  const openChangelog = () => {
    window.open(
      "https://github.com/badalsahani20/notesify/releases",
      "_blank",
      "noopener,noreferrer"
    );
  };

  const slide = SLIDES[currentSlide];
  const isLastSlide = currentSlide === SLIDES.length - 1;

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center p-0 sm:p-5">
          {/* Backdrop */}
          <motion.div
            key="wn-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onDismiss}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            aria-hidden="true"
          />

          {/* Bottom sheet on mobile (~58-62% height), centered dialog on desktop */}
          <motion.div
            key="wn-card"
            initial={{ opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex w-full sm:max-w-lg max-h-[64dvh] sm:max-h-[86vh] flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl border border-white/10 bg-[#171615] shadow-[0_-12px_40px_rgba(0,0,0,0.6)] sm:shadow-[0_24px_64px_rgba(0,0,0,0.7)]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="whats-new-title"
          >
            {/* Mobile sheet grabber */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden shrink-0">
              <div className="h-1 w-9 rounded-full bg-white/15" aria-hidden="true" />
            </div>

            {/* Close button */}
            <button
              type="button"
              onClick={onDismiss}
              className="absolute top-3 right-3 z-20 flex h-7 w-7 items-center justify-center rounded-lg bg-black/45 text-zinc-400 hover:text-white hover:bg-black/70 transition-colors border border-white/10 cursor-pointer"
              aria-label="Close dialog"
            >
              <X size={14} />
            </button>

            {/* Compact GIF Stage */}
            <div className="relative w-full shrink-0 bg-[#0d0c0c] border-b border-white/[0.07] overflow-hidden">
              <div className="flex items-center justify-center h-[155px] sm:h-[220px] px-2 py-1.5">
                <AnimatePresence mode="wait" custom={direction}>
                  <motion.img
                    key={slide.gif}
                    src={slide.gif}
                    alt={slide.alt}
                    custom={direction}
                    initial={{ opacity: 0, x: direction > 0 ? 18 : -18 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: direction > 0 ? -18 : 18 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full w-full object-contain rounded-lg"
                    loading={currentSlide === 0 ? "eager" : "lazy"}
                    decoding="async"
                  />
                </AnimatePresence>
              </div>
            </div>

            {/* Scrollable Copy & Footer */}
            <div className="flex flex-1 flex-col justify-between overflow-y-auto px-4 pt-3.5 pb-[max(0.9rem,env(safe-area-inset-bottom))] sm:px-5 sm:py-4">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={slide.id}
                  custom={direction}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16, ease: "easeOut" }}
                >
                  <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400 mb-1.5">
                    <span className="text-[#e39b70] font-medium">v{CURRENT_VERSION}</span>
                    <span className="text-zinc-600">/</span>
                    <span className="font-sans text-zinc-400">{slide.eyebrow}</span>
                  </div>

                  <h2
                    id="whats-new-title"
                    className="text-base sm:text-lg font-semibold tracking-tight text-[#f3f1ec] leading-snug"
                  >
                    {slide.title}
                  </h2>

                  <p className="mt-1.5 text-xs sm:text-[13px] text-zinc-400 leading-relaxed">
                    {slide.description}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Footer */}
              <div className="mt-4 pt-3 border-t border-white/[0.07] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {currentSlide > 0 ? (
                    <button
                      type="button"
                      onClick={prevSlide}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <ArrowLeft size={13} />
                      <span>Back</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={openChangelog}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <span>Release notes</span>
                      <ExternalLink size={11} className="opacity-70" />
                    </button>
                  )}

                  <div className="flex items-center gap-1.5">
                    {SLIDES.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => goToSlide(idx)}
                        className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                          currentSlide === idx
                            ? "w-4 bg-[#f3f1ec]"
                            : "w-1.5 bg-white/20 hover:bg-white/40"
                        }`}
                        aria-label={`Go to slide ${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>

                {!isLastSlide ? (
                  <button
                    type="button"
                    onClick={nextSlide}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-950 bg-[#f3f1ec] hover:bg-white active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span>Next</span>
                    <ArrowRight size={13} className="stroke-[2.4]" />
                  </button>
                ) : (
                  <button
                    id="whats-new-continue"
                    type="button"
                    onClick={onDismiss}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-zinc-950 bg-[#f3f1ec] hover:bg-white active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span>Got it</span>
                    <ArrowRight size={13} className="stroke-[2.4]" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default WhatsNewModal;
