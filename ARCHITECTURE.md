# Notesify architecture cheat sheet

Notesify's six main engineering systems: why each one is built the way it is, what broke in production or testing after the first pass, and what I would change if I rebuilt it today.

## 1. Offline-first storage, delta sync, and conflict resolution

Relevant files: `frontend/src/database/`, `frontend/src/services/SyncService.ts`, `frontend/src/services/ConflictResolutionService.ts`, `frontend/src/components/notes/NoteConflictModal.tsx`, `frontend/src/components/notes/MergeNoteEditor.tsx`, `backend/src/services/deltaSync.service.js`, `backend/src/services/tombstone.service.js`.

### Why I built it this way

The Electron desktop app and Capacitor Android app need to open and edit notes when the user has no connection. Notes, folders, and todos live in IndexedDB via Dexie (`frontend/src/database/database.ts`), and the UI reads from local state first. Writes go into a local mutation queue (`SyncOperation`) and replay sequentially through `SyncEngine.processQueue()` with a single-flight lock (`isProcessing`) once connectivity returns.

To avoid re-downloading the entire collection on every sync, `GET /api/notes/sync` uses a keyset cursor encoded in base64url over `(updatedAt, _id)` alongside a server high-water mark (`deltaSync.service.js`). Hard deletes write tombstone records in MongoDB (`deletedNote.model.js`) with a 90-day TTL so offline clients learn about deletions without keeping soft-deleted rows forever. Updates also carry a `version` field for optimistic concurrency control: a stale write returns `409 Conflict` instead of silently overwriting newer edits. When a conflict fires, `SyncService` snapshots the local draft, opens a side-by-side diff (`NoteDiffViewer` and `MergeNoteEditor`), and broadcasts the event over `BroadcastChannel("notesify_conflicts")` so other open tabs stay in sync.

### What broke when I first built it

1. **Full pulls missed deletes and archives.** The first sync implementation pulled the active notes list on every sync, so it never saw archived or trashed notes and had no way to detect hard deletes. Switching to keyset delta sync with tombstones fixed that, and carrying a single `highWaterMark` across pagination pages prevented a note edited mid-pagination from falling behind the cursor.
2. **Offline repository edge cases.** Early offline creates generated temporary client IDs that collided or drifted during reconciliation, which required preserving stable note IDs across `HybridNoteRepository.ts` and `RemoteNoteDataSource.ts`.
3. **Autosave vs. conflict resolution.** Concurrent autosaves could overwrite the conflicted local draft while the user was still looking at the diff modal, so the local draft now gets snapshotted when the `409` arrives. On the Electron desktop build, the window drag region on `EditorHeader.tsx` also swallowed clicks in the conflict resolution modal until the drag region bounds were fixed.

### What I would change if I rebuilt it today

Optimistic concurrency with whole-document `version` checks works well for single-user multi-device editing, because conflicts are rare and the diff modal handles them cleanly. If I ever add real-time multi-user collaboration, whole-note diffs will not scale. I would store TipTap/ProseMirror documents as CRDT state (Yjs) or operational transforms on the server instead of HTML strings with a scalar version counter. I would also add a formal state machine for `SyncEngine` instead of boolean flags (`isProcessing`, `isPulling`).

## 2. Iris AI agent loop, model routing, and context compaction

Relevant files: `backend/src/services/ai/chatService.js`, `backend/src/services/ai/router/modelRouter.js`, `backend/src/services/ai/chatContextResolver.js`, `backend/src/services/ai/tools/chatTools.js`, `backend/src/services/ai/tools/toolExecutor.js`, `backend/src/services/ai/search/`.

### Why I built it this way

I wanted Iris to route across providers (OpenRouter, Google Gemini, and Groq) instead of locking into one vendor. `modelRouter.js` maps explicit user tiers (`fast`, `thinking`, `pro`) and image attachments to configured models (for example, `inclusionai/ling-3.0-flash` with a 260k window for fast text requests, and `z-ai/glm-5.3-flash` with a 1M window for thinking, pro, and vision requests). Identical inline assist requests are hashed with SHA-256 and cached in MongoDB before hitting a model.

Iris runs inside a bounded tool-calling loop with schema-validated tools: `search_notes`, `get_note_content`, `create_note`, `update_note`, `ask_question`, `save_memory`, `search_web`, and `crawl_url`. `create_note` runs server-side so it can return the real MongoDB ID and let Iris chain `update_note` in the same turn, while the client immediately adopts the server-created note into Dexie without queuing a duplicate sync write. If server-side creation fails, it falls back to a client approval card. Web search (`searchAdapter.js`) sits behind a provider-agnostic adapter for Exa and Parallel with multi-key rotation on `401`/`402`/`403`/`429` responses, and `crawl_url` (`webFetch.js`) uses a native HTTP fetcher that blocks localhost, private IP ranges, and non-HTTP(S) schemes across every redirect hop, capped at 2 MB and 12k characters.

For long conversations, `chatContextResolver.js` uses a sliding watermark with hysteresis instead of truncating by turn count. Budgets scale to the routed model's window and the user's plan (`free`: 18k high / 10k low, `pro`: 100k / 64k, `enterprise`: 200k / 130k), and older turns are compacted into a running technical summary. Static prompt prefixes and the tool list carry `cache_control` breakpoints so repeat turns reuse ephemeral prompt caching.

### What broke when I first built it

1. **Per-turn compaction thrashing.** Early on, the compaction check counted the entire stored message history instead of only the unsummarized tail. Once a session crossed the watermark once, the summarizer ran on almost every subsequent turn for tiny deltas. Tracking `lastSummarizedSeq` and `lastSummarizedMessageId`, adding a `2000` token `MIN_COMPACTION_DELTA_TOKENS` floor, and re-reading the committed checkpoint after concurrent compaction stopped the thrashing.
2. **Groq and Gemini stripping provider-specific tools.** Relying on `openrouter:web_fetch` broke whenever traffic fell back to Groq or Gemini, because those transports strip provider-specific tool definitions. Moving `crawl_url` to a native SSRF-guarded fetcher in `webFetch.js` made web fetching transport-independent.
3. **Quota exhaustion and stale sessions.** Before adding daily token limits, per-user concurrency guards, and STT abuse prevention, a few runaway loops could burn quota quickly. Contextual `chatMode` routing and quiz persistence across page refreshes also broke in early builds until session metadata was persisted to MongoDB.

### What I would change if I rebuilt it today

`chatService.js` and `toolExecutor.js` grew organically as new tools and visual blocks were added. If I started fresh, I would model the agent loop as an explicit state machine with a typed event bus separating tool execution, persistence, and SSE serialization, instead of passing callbacks and mutable state objects through nested helpers. I would also unify the client-side tool approval protocol with the server-side tool execution path earlier instead of retrofitting fallback approval cards later.

## 3. SSE streaming and Android WebView scroll performance

Relevant files: `frontend/src/utils/consumeAiChatStream.ts`, `frontend/src/store/useGlobalChatStore.ts`, `frontend/src/components/chat/GlobalChatMessages.tsx`, `frontend/src/components/chat/IrisMessageBody.tsx`, `docs/android-webview-scroll-jank.md`.

### Why I built it this way

Streaming LLM responses straight into React component state on every SSE chunk re-renders the entire message list dozens of times per second. In Notesify, historical messages live in stored chat state while the active token stream writes into a transient store (`useGlobalChatStore.ts`). `consumeAiChatStream.ts` paces incoming tokens through a `requestAnimationFrame`-aligned reveal buffer (`REVEAL_LAG_MS = 48`, `MAX_CHARS_PER_FRAME = 96`, `MIN_EMIT_INTERVAL_MS = 16`) so text reveals smoothly at 60 Hz or 120 Hz without committing multiple state updates in the same frame.

While streaming, `MarkdownCodeBlock.tsx` and `IrisVisualBlock.tsx` intercept fenced Mermaid diagrams and structured visual blocks (like `ComparisonCard`, `SpecSheet`, and `DynamicCardBlock`) so incomplete syntax does not crash the renderer or flash broken SVGs before the closing fence arrives.

### What broke when I first built it

1. **Re-render churn on long threads.** Before isolating the active stream from stored messages, every incoming chunk re-rendered Markdown and syntax-highlighted code blocks across the entire conversation history, causing visible typing lag.
2. **120 Hz scroll jank in the Capacitor Android WebView.** The chat panel felt smooth on desktop Chrome but stuttered badly on a 120 Hz Android phone (8.3 ms frame budget). Auditing with DevTools turned up a stack of compositor mistakes: `.gpu-scroll` used `transform: translateZ(0)` and `will-change: scroll-position` (which forced WebView to re-rasterize a giant layer instead of using threaded scrolling), `content-visibility: auto` on variable-height chat rows caused layout jumps, scroll listeners called React `setState` on every frame, `backdrop-filter` sat over scrolling content, and the animated composer border animated a CSS custom property (`--lmi-angle`) inside a `conic-gradient`, forcing a main-thread repaint on every single frame. Replacing `--lmi-angle` with a compositor-only `transform: rotate()` and stripping the fake GPU hints restored smooth 120 Hz scrolling.

### What I would change if I rebuilt it today

I would virtualize long chat threads from day one using a lightweight virtualizer that measures heights cleanly, and I would enforce a strict CSS rule in code review: only animate `transform` and `opacity` in components that sit inside or near scroll containers.

## 4. Upstash Redis caching and resilience

Relevant files: `backend/config/redis.js`, `backend/src/controllers/notes.controller.js`, `backend/src/controllers/folder.controller.js`, `backend/src/controllers/trash.controller.js`, `docs/redis-caching-and-delta-sync.md`.

### Why I built it this way

Notesify uses Upstash Redis over REST (`@upstash/redis`) instead of a persistent TCP Redis connection, which fits serverless and PaaS deployments without connection-pool exhaustion. Redis handles three jobs: caching per-user note and folder list endpoints (`notes:<userId>`, `notes:archive:<userId>`, `folders:<userId>`) with a 3600-second TTL and a 5-second `NX` lock (`lock:notes:<userId>`) to prevent cache stampedes; caching public shared notes (`shared_note:<slug>`); and storing short-lived Google OAuth state (`oauth_state:<state>`, 300s) and desktop PKCE authorization codes (`authorization_code:<code>`, 60s).

### What broke when I first built it

1. **Three cache invalidation gaps.** An audit of all mutation paths turned up three places where Redis stayed stale for up to an hour: `deleteFolder` cleared `folders:<userId>` but left `notes:<userId>`, `notes:archive:<userId>`, and `shared_note:<slug>` cached (so a publicly shared note inside a deleted folder stayed readable from Redis); and `restoreFolder` cleared `notes:<userId>` and `folders:<userId>` while forgetting `notes:archive:<userId>`.
2. **Outage blast radius.** Originally, only `getSharedNote` wrapped `redis.get` in `try/catch`. The main list endpoints (`getAllNotes`, `getArchivedNotes`, `getAllFolders`) called Redis outside a `try/catch`, so an Upstash timeout or outage turned a cache miss into a `500` error instead of falling back to MongoDB. Commit `2220f33` wrapped note and folder cache reads and invalidations with database fallbacks and async error guards.

### What I would change if I rebuilt it today

I would put all Redis reads, writes, and invalidations behind a single cache helper with built-in `try/catch` fallbacks and key-prefix versioning from the start, instead of repeating the lock-and-retry pattern in multiple controllers. I would also stop caching per-user list endpoints in Redis altogether once delta sync is the primary path for authenticated clients, leaving Redis strictly for public share pages, rate limiting, and short-lived OAuth PKCE state.

## 5. Multi-device auth, refresh rotation, and desktop PKCE OAuth

Relevant files: `backend/src/services/auth.service.js`, `backend/src/controllers/auth.controller.js`, `backend/src/models/user.model.js`, `frontend/src/lib/api.ts`.

### Why I built it this way

Authentication uses short-lived JWT access tokens paired with rotating refresh tokens stored as hashed entries on the MongoDB user document (`user.model.js`). For the Electron desktop app, a standard browser cookie redirect cannot easily hand tokens back to a `file://` or custom-protocol desktop window, so desktop Google OAuth uses a PKCE flow backed by Redis: the backend stores `oauth_state:<state>` (300s TTL) and issues a one-time `authorization_code:<code>` (60s TTL) that the desktop client exchanges for tokens.

### What broke when I first built it

1. **Multi-device refresh race wiped all sessions.** The original `refreshAccessToken` implementation treated any missing or already-rotated refresh token as token theft and immediately wiped `user.refreshToken = []` with a `403`. In practice, two open browser tabs or a phone and laptop waking up offline often sent the same refresh token concurrently. The first request rotated it; the second request arrived milliseconds later, triggered reuse detection, and logged out every device the user owned. Changing that branch (commit `47ad297`) to reject only the stale request with `401` without wiping other tokens fixed multi-device stability.
2. **Desktop PKCE and offline refresh.** Early desktop login builds failed the PKCE exchange until `auth.controller.js` and `api.ts` aligned the redirect and token-exchange paths, and offline startup needed special handling so an expired access token while offline would not kick the user out of their local Dexie workspace.

### What I would change if I rebuilt it today

Storing an unbounded or array-based `refreshToken` list inside the `User` document couples auth session management to user profile writes. I would move refresh tokens into a dedicated `RefreshSession` collection (or token family table) with `familyId`, `deviceId`, and `replacedAt` timestamps. That would allow real token-family reuse detection with a short grace window (for example, 10 to 15 seconds for concurrent tab refreshes) while still revoking a compromised family without touching other devices.

## 6. Cross-platform delivery (Electron, Android, and transactional email)

Relevant files: `desktop/`, `frontend/android/app/build.gradle`, `frontend/src/utils/shareUtils.ts`, `backend/src/services/mail.service.js`.

### Why I built it this way

The same React + Vite + TypeScript frontend builds for three targets: the web app (`app.notesify.in`), the Windows desktop app (Electron 33 packaged with `electron-builder` NSIS), and the Android app (Capacitor 8). Keeping one codebase across all three meant avoiding platform-specific UI forks while isolating native hooks (desktop auto-updates, Android share sheet, native status bar) behind thin platform checks.

For transactional email (verification OTPs, password resets, and welcome notes), `mail.service.js` started with Nodemailer over SMTP (`smtp.gmail.com` and Brevo SMTP).

### What broke when I first built it

1. **Render blocked outbound SMTP ports.** Email verification worked locally and then timed out in production on Render, which blocks outbound SMTP ports (`465`/`587`). I added `sendMailViaApi` in `mail.service.js` (commit `8046c80`) to send through Brevo's HTTPS REST API over port 443, and made registration email sending non-blocking so a slow mail provider never hangs the signup spinner.
2. **Electron `file://` share links.** In the packaged Electron app, `window.location.origin` resolved to `file://`, so copying a public note share link produced a broken `file://...` URL until `shareUtils.ts` explicitly resolved the web origin.
3. **Android signing and SDK targeting.** Standalone APK distribution outside the Play Store required configuring v2 APK signing with a release keystore in `frontend/android/app/build.gradle` and restoring `targetSdk 36`.

### What I would change if I rebuilt it today

I would skip SMTP entirely for cloud-hosted backends and start with an HTTPS transactional email API (with a background job queue and retry policy instead of fire-and-forget async calls). On the client build pipeline, I would also validate environment variables (like public web origin and API base URL) at build time with a strict schema so a missing env var cannot silently produce `file://` or `localhost` URLs in a release artifact.
