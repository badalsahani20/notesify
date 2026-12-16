export interface DictTranslation {
  code: string;
  name: string;
  word: string;
}

export interface DictSense {
  definition: string;
  examples: string[];
  synonyms: string[];
  antonyms: string[];
  translations: DictTranslation[];
}

export interface DictEntry {
  partOfSpeech: string;
  phonetic?: string;
  senses: DictSense[];
}

export interface DictLanguageOption {
  code: string;
  name: string;
}

export interface DictLookupResult {
  word: string;
  phonetic?: string;
  entries: DictEntry[];
  availableLanguages: DictLanguageOption[];
  fetchedAt: number;
}

const CACHE_KEY = "notesify:freedict:cache:v2";
const LANG_PREF_KEY = "notesify:freedict:targetLang";
const MAX_CACHE_ENTRIES = 150;
const DEFAULT_TARGET_LANG = "hi";

const memoryCache = new Map<string, DictLookupResult>();

export function getPreferredTargetLang(): string {
  try {
    return localStorage.getItem(LANG_PREF_KEY) || DEFAULT_TARGET_LANG;
  } catch {
    return DEFAULT_TARGET_LANG;
  }
}

export function setPreferredTargetLang(code: string): void {
  try {
    localStorage.setItem(LANG_PREF_KEY, code);
  } catch {
    // ignore storage errors
  }
}

/** Normalize selected text to a single lookup word, or null if not a single word. */
export function extractSingleWord(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
  if (!cleaned || /\s/.test(cleaned) || cleaned.length > 48) {
    return null;
  }
  return cleaned.toLowerCase();
}

function readStorageCache(): Record<string, DictLookupResult> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, DictLookupResult>) : {};
  } catch {
    return {};
  }
}

function writeStorageCache(cache: Record<string, DictLookupResult>): void {
  try {
    const keys = Object.keys(cache);
    if (keys.length > MAX_CACHE_ENTRIES) {
      keys
        .sort((a, b) => cache[a].fetchedAt - cache[b].fetchedAt)
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach((k) => delete cache[k]);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // ignore quota errors
  }
}

function getCachedWord(key: string): DictLookupResult | null {
  const mem = memoryCache.get(key);
  if (mem) return mem;

  const store = readStorageCache();
  const hit = store[key];
  if (hit) {
    memoryCache.set(key, hit);
    return hit;
  }
  return null;
}

function setCachedWord(key: string, result: DictLookupResult): void {
  memoryCache.set(key, result);
  const store = readStorageCache();
  store[key] = result;
  writeStorageCache(store);
}

interface RawFreeDictResponse {
  word?: string;
  entries?: Array<{
    partOfSpeech?: string;
    pronunciations?: Array<{ type?: string; text?: string }>;
    synonyms?: string[];
    antonyms?: string[];
    senses?: Array<{
      definition?: string;
      examples?: string[];
      synonyms?: string[];
      antonyms?: string[];
      translations?: Array<{
        language?: { code?: string; name?: string };
        word?: string;
      }>;
    }>;
  }>;
}

function normalizeResponse(data: RawFreeDictResponse, fallbackWord: string): DictLookupResult {
  const rawEntries = Array.isArray(data.entries) ? data.entries : [];
  let topPhonetic: string | undefined;

  const entries: DictEntry[] = rawEntries
    .map((entry) => {
      const phonetic = entry.pronunciations?.find((p) => p.text)?.text;
      if (!topPhonetic && phonetic) topPhonetic = phonetic;

      const entrySyns = Array.isArray(entry.synonyms) ? entry.synonyms : [];
      const entryAnts = Array.isArray(entry.antonyms) ? entry.antonyms : [];

      const senses: DictSense[] = (Array.isArray(entry.senses) ? entry.senses : [])
        .filter((s) => Boolean(s.definition))
        .slice(0, 4)
        .map((s) => {
          const synonyms = Array.from(
            new Set([...(s.synonyms ?? []), ...entrySyns].filter(Boolean))
          ).slice(0, 10);
          const antonyms = Array.from(
            new Set([...(s.antonyms ?? []), ...entryAnts].filter(Boolean))
          ).slice(0, 6);
          const examples = (s.examples ?? [])
            .map((ex) => ex.trim())
            .filter((ex) => ex.length > 0 && ex.length <= 220)
            .slice(0, 2);
          const translations: DictTranslation[] = (s.translations ?? [])
            .filter((t) => t.language?.code && t.word)
            .map((t) => ({
              code: t.language!.code!,
              name: t.language!.name || t.language!.code!,
              word: t.word!,
            }));

          return {
            definition: s.definition!,
            examples,
            synonyms,
            antonyms,
            translations,
          };
        });

      return {
        partOfSpeech: entry.partOfSpeech || "word",
        phonetic,
        senses,
      };
    })
    .filter((e) => e.senses.length > 0)
    .slice(0, 4);

  const langMap = new Map<string, string>();
  for (const entry of entries) {
    for (const sense of entry.senses) {
      for (const tr of sense.translations) {
        if (!langMap.has(tr.code)) {
          langMap.set(tr.code, tr.name);
        }
      }
    }
  }

  const availableLanguages: DictLanguageOption[] = Array.from(langMap.entries())
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    word: data.word || fallbackWord,
    phonetic: topPhonetic,
    entries,
    availableLanguages,
    fetchedAt: Date.now(),
  };
}

export async function lookupFreeDictWord(
  word: string,
  sourceLang = "en",
  signal?: AbortSignal
): Promise<{ data: DictLookupResult; fromCache: boolean }> {
  const normalized = word.trim().toLowerCase();
  const cacheKey = `${sourceLang}:${normalized}`;

  const cached = getCachedWord(cacheKey);
  if (cached) {
    return { data: cached, fromCache: true };
  }

  const url = `https://freedictionaryapi.com/api/v1/entries/${encodeURIComponent(
    sourceLang
  )}/${encodeURIComponent(normalized)}?translations=true`;

  const res = await fetch(url, { signal });
  if (!res.ok) {
    if (res.status === 404) {
      throw new Error(`No dictionary entry found for "${normalized}".`);
    }
    throw new Error(`Dictionary lookup failed (${res.status}).`);
  }

  const raw = (await res.json()) as RawFreeDictResponse;
  const parsed = normalizeResponse(raw, normalized);
  if (parsed.entries.length === 0) {
    throw new Error(`No definitions found for "${normalized}".`);
  }

  setCachedWord(cacheKey, parsed);
  return { data: parsed, fromCache: false };
}
