import React from "react";
import { createPortal } from "react-dom";
import {
  Volume2,
  X,
  Copy,
  Check,
  Replace,
  AlertCircle,
  ArrowLeft,
  RotateCw,
  Search,
  ChevronDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  lookupFreeDictWord,
  getPreferredTargetLang,
  setPreferredTargetLang,
  type DictLookupResult,
} from "@/services/dictionaryService";

interface WordLookupFlyoutProps {
  word: string | null;
  /** Raw editor selection, used to offer a lookup when it isn't a single word. */
  selectionText?: string;
  /** Element the popover is anchored to (the translate trigger wrapper). */
  anchorRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onReplaceSelection?: (replacement: string) => void;
}

type FlyoutPosition = {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
  maxHeight: number;
  notch: number;
  placement: "above" | "below";
};

export const WordLookupFlyout: React.FC<WordLookupFlyoutProps> = ({
  word,
  selectionText,
  anchorRef,
  onClose,
  onReplaceSelection,
}) => {
  const [history, setHistory] = React.useState<string[]>([]);
  const [activeWord, setActiveWord] = React.useState<string | null>(word);
  const [targetLang, setTargetLang] = React.useState<string>(getPreferredTargetLang);
  const [result, setResult] = React.useState<DictLookupResult | null>(null);
  const [fromCache, setFromCache] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [entryIdx, setEntryIdx] = React.useState(0);
  const [copiedKey, setCopiedKey] = React.useState<string | null>(null);
  const [retryToken, setRetryToken] = React.useState(0);
  const [position, setPosition] = React.useState<FlyoutPosition | null>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const focusedRef = React.useRef(false);

  React.useEffect(() => {
    setActiveWord(word);
    setHistory([]);
  }, [word]);

  // The editor clips its content, so the popover lives in a portal and is
  // placed against the trigger with viewport-aware flip/clamp.
  React.useLayoutEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;

    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = anchor.getBoundingClientRect();
      const margin = 8;
      const width = Math.min(368, window.innerWidth - margin * 2);
      const left = Math.min(
        Math.max(rect.left, margin),
        window.innerWidth - width - margin
      );
      const notch = Math.min(
        Math.max(rect.left + rect.width / 2 - left, 18),
        width - 18
      );

      const spaceBelow = window.innerHeight - rect.bottom - margin;
      const spaceAbove = rect.top - margin;
      const openAbove = spaceBelow < Math.min(280, spaceAbove);
      const available = openAbove ? spaceAbove : spaceBelow;

      setPosition({
        left,
        width,
        notch,
        maxHeight: Math.max(180, Math.min(560, available)),
        placement: openAbove ? "above" : "below",
        ...(openAbove
          ? { bottom: window.innerHeight - rect.top + margin }
          : { top: rect.bottom + margin }),
      });
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
    };
  }, [anchorRef]);

  React.useEffect(() => {
    if (position && !focusedRef.current) {
      focusedRef.current = true;
      panelRef.current?.focus({ preventScroll: true });
    }
  }, [position]);

  React.useEffect(() => {
    if (!activeWord) {
      setResult(null);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setEntryIdx(0);

    lookupFreeDictWord(activeWord, "en", controller.signal)
      .then(({ data, fromCache: cached }) => {
        setResult(data);
        setFromCache(cached);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        const msg =
          err instanceof Error ? err.message : "Failed to fetch dictionary entry.";
        setError(
          !navigator.onLine
            ? `"${activeWord}" isn't cached yet for offline use.`
            : msg
        );
        setResult(null);
        setLoading(false);
      });

    return () => controller.abort();
  }, [activeWord, retryToken]);

  const currentEntry = result?.entries[entryIdx] ?? result?.entries[0];

  // Keep the saved preference intact, but fall back to a language this word
  // actually has when the preferred one isn't available.
  const effectiveLang = React.useMemo(() => {
    if (!result || result.availableLanguages.length === 0) return targetLang;
    if (result.availableLanguages.some((lang) => lang.code === targetLang)) {
      return targetLang;
    }
    return result.availableLanguages[0].code;
  }, [result, targetLang]);

  const translationsForLang = React.useMemo(() => {
    if (!result) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    const entriesToScan = currentEntry
      ? [currentEntry, ...result.entries]
      : result.entries;
    for (const entry of entriesToScan) {
      for (const sense of entry.senses) {
        for (const t of sense.translations) {
          if (t.code === effectiveLang && !seen.has(t.word)) {
            seen.add(t.word);
            list.push(t.word);
            if (list.length >= 3) return list;
          }
        }
      }
    }
    return list;
  }, [result, currentEntry, effectiveLang]);

  const candidateWord = React.useMemo(() => {
    if (!selectionText) return null;
    const match = selectionText.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/u);
    if (!match) return null;
    const candidate = match[0].toLowerCase();
    return candidate.length <= 48 ? candidate : null;
  }, [selectionText]);

  const handlePivotWord = (nextWord: string) => {
    if (activeWord && nextWord !== activeWord) {
      setHistory((prev) => [...prev, activeWord]);
    }
    setActiveWord(nextWord);
  };

  const handleBack = () => {
    setHistory((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const previous = copy.pop()!;
      setActiveWord(previous);
      return copy;
    });
  };

  const handleLangChange = (code: string) => {
    setTargetLang(code);
    setPreferredTargetLang(code);
  };

  const handleCopy = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1400);
  };

  const handleSpeak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    window.speechSynthesis.speak(utterance);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
    }
  };

  const hasEntry = Boolean(
    activeWord && !loading && !error && result && currentEntry
  );
  const statusText = loading
    ? `Looking up ${activeWord}`
    : error
      ? error
      : copiedKey
        ? "Copied to clipboard"
        : "";

  const panelStyle = {
    left: position?.left,
    top: position?.top,
    bottom: position?.bottom,
    width: position?.width,
    maxHeight: position?.maxHeight,
    visibility: position ? "visible" : "hidden",
    "--wl-notch": `${position?.notch ?? 16}px`,
  } as React.CSSProperties;

  const panel = (
    <div
      ref={panelRef}
      className="word-lookup"
      data-word-lookup
      data-placement={position?.placement ?? "below"}
      style={panelStyle}
      role="dialog"
      aria-label={
        result?.word || activeWord
          ? `Dictionary: ${result?.word || activeWord}`
          : "Dictionary lookup"
      }
      tabIndex={-1}
      onMouseDown={(event) => event.stopPropagation()}
      onKeyDown={handleKeyDown}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {statusText}
      </span>

      <header className="wl-head">
        <div className="wl-head-main">
          {history.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              className="wl-icon-btn wl-back"
              onClick={handleBack}
              aria-label="Back to previous word"
              title="Back"
            >
              <ArrowLeft size={13} aria-hidden="true" />
            </Button>
          )}
          <div className="wl-word-block">
            <h4 className="wl-word">{result?.word || activeWord || "Lookup"}</h4>
            {result?.phonetic && (
              <span className="wl-phonetic">{result.phonetic}</span>
            )}
          </div>
        </div>

        <div className="wl-head-actions">
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="wl-icon-btn"
            disabled={
              !activeWord ||
              typeof window === "undefined" ||
              !("speechSynthesis" in window)
            }
            onClick={() => activeWord && handleSpeak(activeWord)}
            aria-label="Pronounce word"
            title="Pronounce"
          >
            <Volume2 size={13} aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="wl-icon-btn"
            onClick={onClose}
            aria-label="Close dictionary"
            title="Close"
          >
            <X size={13} aria-hidden="true" />
          </Button>
        </div>
      </header>

      {hasEntry && result && result.availableLanguages.length > 0 && (
        <section className="wl-translate" aria-label="Translation">
          <div className="wl-translate-head">
            <span className="wl-eyebrow">Translate to</span>
            <div className="wl-lang">
              <select
                value={effectiveLang}
                onChange={(event) => handleLangChange(event.target.value)}
                aria-label="Target language"
              >
                {result.availableLanguages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={11} aria-hidden="true" />
            </div>
          </div>

          {translationsForLang.length > 0 ? (
            <ul className="wl-translations">
              {translationsForLang.map((translation) => (
                <li className="wl-translation" key={translation}>
                  <span className="wl-translation-word">{translation}</span>
                  <span className="wl-translation-actions">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      className={
                        copiedKey === `tr-${translation}`
                          ? "wl-icon-btn wl-icon-btn-done"
                          : "wl-icon-btn"
                      }
                      onClick={() =>
                        handleCopy(translation, `tr-${translation}`)
                      }
                      aria-label={
                        copiedKey === `tr-${translation}`
                          ? `Copied ${translation}`
                          : `Copy ${translation}`
                      }
                      title={
                        copiedKey === `tr-${translation}` ? "Copied" : "Copy"
                      }
                    >
                      {copiedKey === `tr-${translation}` ? (
                        <Check size={12} aria-hidden="true" />
                      ) : (
                        <Copy size={12} aria-hidden="true" />
                      )}
                    </Button>
                    {onReplaceSelection && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="wl-icon-btn"
                        onClick={() => onReplaceSelection(translation)}
                        aria-label={`Replace selection with ${translation}`}
                        title="Replace selection"
                      >
                        <Replace size={12} aria-hidden="true" />
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="wl-note">
              No{" "}
              {result.availableLanguages.find((lang) => lang.code === effectiveLang)
                ?.name ?? effectiveLang.toUpperCase()}{" "}
              translation for this word.
            </p>
          )}
        </section>
      )}

      <div className="wl-body">
        {!activeWord && (
          <div className="wl-empty">
            <p className="wl-empty-text">
              {selectionText
                ? "Translation works on one word at a time."
                : "Select a word in your note to translate and define it."}
            </p>
            {candidateWord && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="wl-candidate"
                onClick={() => handlePivotWord(candidateWord)}
              >
                <Search size={12} aria-hidden="true" />
                Look up “{candidateWord}”
              </Button>
            )}
          </div>
        )}

        {activeWord && loading && (
          <div className="wl-loading" aria-hidden="true">
            <div className="wl-skel-line" />
            <div className="wl-skel-line" />
            <div className="wl-skel-line" />
          </div>
        )}

        {activeWord && !loading && error && (
          <div className="wl-error">
            <AlertCircle size={14} className="wl-error-icon" aria-hidden="true" />
            <div className="wl-error-copy">
              <p>{error}</p>
              <Button
                type="button"
                variant="outline"
                size="xs"
                className="wl-retry"
                onClick={() => setRetryToken((token) => token + 1)}
              >
                <RotateCw size={11} aria-hidden="true" />
                Try again
              </Button>
            </div>
          </div>
        )}

        {hasEntry && result && currentEntry && (
          <section className="wl-meaning" aria-label="Meaning">
            <div className="wl-meaning-head">
              <span className="wl-eyebrow">Meaning</span>
              {result.entries.length > 1 ? (
                <div
                  className="wl-tabs"
                  role="tablist"
                  aria-label="Part of speech"
                >
                  {result.entries.map((entry, idx) => (
                    <Button
                      key={`${entry.partOfSpeech}-${idx}`}
                      type="button"
                      variant="ghost"
                      size="xs"
                      role="tab"
                      aria-selected={idx === entryIdx}
                      onClick={() => setEntryIdx(idx)}
                      className="wl-tab h-auto"
                    >
                      {entry.partOfSpeech}
                    </Button>
                  ))}
                </div>
              ) : (
                <Badge variant="ghost" className="wl-pos">
                  {currentEntry.partOfSpeech}
                </Badge>
              )}
            </div>

            <div role="tabpanel">
              {currentEntry.senses.slice(0, 3).map((sense, senseIdx) => (
                <article className="wl-sense" key={senseIdx}>
                  <p className="wl-def">{sense.definition}</p>

                  {sense.synonyms.length > 0 && (
                    <div className="wl-syn-row">
                      <span className="wl-eyebrow">Synonyms</span>
                      {sense.synonyms.slice(0, 5).map((synonym) => (
                        <Button
                          key={synonym}
                          type="button"
                          variant="outline"
                          size="xs"
                          className="wl-syn h-auto"
                          onClick={() => handlePivotWord(synonym)}
                          title={`Look up “${synonym}”`}
                        >
                          {synonym}
                        </Button>
                      ))}
                    </div>
                  )}

                  {sense.examples.length > 0 && (
                    <div className="wl-examples">
                      {sense.examples.slice(0, 2).map((example, exampleIdx) => (
                        <p className="wl-example" key={exampleIdx}>
                          “{example}”
                        </p>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}
      </div>

      {hasEntry && (
        <footer className="wl-foot">
          <span>Free Dictionary API</span>
          {fromCache && (
            <Badge
              variant="outline"
              className="wl-cached"
              title="Loaded from the offline cache"
            >
              Cached
            </Badge>
          )}
        </footer>
      )}
    </div>
  );

  return typeof document === "undefined"
    ? null
    : createPortal(panel, document.body);
};

export default WordLookupFlyout;
