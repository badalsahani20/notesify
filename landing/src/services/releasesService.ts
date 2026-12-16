import type { NormalizedRelease } from '../types/releases';
import { normalizeGitHubRelease, FALLBACK_RELEASES } from '../lib/releaseNormalizer';

const CACHE_KEY = 'notesify_releases_cache_v2';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CachedData {
  timestamp: number;
  releases: NormalizedRelease[];
}

let inMemoryCache: CachedData | null = null;

function parseVersion(version: string): number[] {
  return version
    .replace(/^v/i, '')
    .split(/[.-]/)
    .map((part) => Number.parseInt(part, 10) || 0);
}

function compareVersions(a: string, b: string): number {
  const left = parseVersion(a);
  const right = parseVersion(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i++) {
    const diff = (left[i] || 0) - (right[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Merges fetched releases with the bundled snapshot, de-duplicating by version.
 * A newer bundled release (e.g. a release prepared in the repo before GitHub
 * has it) stays visible, while matching versions prefer the remote record so
 * live assets, body, and URLs always win once published.
 */
export function mergeReleases(remote: NormalizedRelease[]): NormalizedRelease[] {
  const byVersion = new Map<string, NormalizedRelease>();
  for (const release of FALLBACK_RELEASES) {
    byVersion.set(release.version, release);
  }
  for (const release of remote) {
    byVersion.set(release.version, release);
  }
  return [...byVersion.values()].sort((a, b) => compareVersions(b.version, a.version));
}

export async function fetchReleases(): Promise<NormalizedRelease[]> {
  // 1. Check in-memory cache
  const now = Date.now();
  if (inMemoryCache && now - inMemoryCache.timestamp < CACHE_TTL_MS) {
    return inMemoryCache.releases;
  }

  // 2. Check sessionStorage
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      const stored = window.sessionStorage.getItem(CACHE_KEY);
      if (stored) {
        const parsed: CachedData = JSON.parse(stored);
        if (now - parsed.timestamp < CACHE_TTL_MS && Array.isArray(parsed.releases) && parsed.releases.length > 0) {
          inMemoryCache = parsed;
          return parsed.releases;
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  // 3. Attempt to fetch from landing server API (/api/releases)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('/api/releases', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const normalized = mergeReleases(data.map(normalizeGitHubRelease));
        saveToCache(normalized);
        return normalized;
      }
    }
  } catch (err) {
    // Landing server API unavailable; proceed to direct fallback
  }

  // 4. Fallback: Direct GitHub API query
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const ghRes = await fetch('https://api.github.com/repos/badalsahani20/notesify/releases?per_page=10', {
      signal: controller.signal,
      headers: { Accept: 'application/vnd.github.v3+json' },
    });
    clearTimeout(timeout);

    if (ghRes.ok) {
      const ghData = await ghRes.json();
      if (Array.isArray(ghData) && ghData.length > 0) {
        const normalized = mergeReleases(ghData.map(normalizeGitHubRelease));
        saveToCache(normalized);
        return normalized;
      }
    }
  } catch (err) {
    // Network or rate-limit issue; fall back to static snapshot
  }

  // 5. Ultimate safety net: bundled fallback release dataset
  return FALLBACK_RELEASES;
}

function saveToCache(releases: NormalizedRelease[]) {
  const cached: CachedData = {
    timestamp: Date.now(),
    releases,
  };
  inMemoryCache = cached;

  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(cached));
    } catch {
      // Ignore storage quota errors
    }
  }
}
