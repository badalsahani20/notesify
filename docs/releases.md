# Release Notes

Detailed release history for Notesify. For the product overview, see the [README](../readme.md).

---

## What's New in v1.5.2

### Iris, AI Routing & Desktop Polish
- **Temporary Cost-Efficient Model Routing**: Added an editable `tempModelOverrides.js` layer that temporarily routes `direct`, `fast`, `thinking`, and `max` to `deepseek/deepseek-v4.1-flash-1214` with cheapest-first OpenRouter provider ordering. Existing fallbacks remain underneath, image/vision requests keep their existing routing, and setting a route to `null` restores prior routing.
- **Title Generation**: Conversation titles are now concise 3-word noun phrases (up to 4 words only when needed) without filler lead-in verbs. OpenRouter title-generation tokens are counted toward daily AI usage, and auto title generation stays enabled by default.
- **Iris Chat UI Polish**: Refined the chat composer into a single crisp card with the warm parchment/terracotta light palette, theme-aware secondary controls and muted status cues, aligned message rail and sidebar rhythm, and neutral non-link labels. Status emoji (✅/❌) in Iris prose render as muted inline cues outside code blocks.
- **Desktop Title Bar Theme Sync**: Desktop window controls now switch between dark ink in light theme and white in dark theme, matching the active app theme.
- **Android Release Signing Setup**: Moved release signing details into `frontend/android/keystore.properties` and documented the keystore, alias, passwords, and certificate fingerprints in `frontend/android/ANDROID_SIGNING.md` so future updates are signed with the same key for in-place installs.
- **AI & Auth Service Refactor**: Split the monolithic AI and auth controllers into dedicated service modules while preserving existing routes, response shapes, compatibility exports, and behavior.
- **Release Metadata**: Bumped Android `versionCode` from `8` to `9` and `versionName` to `1.5.2`, and synced desktop/package versions to `1.5.2`.

---

## What's New in v1.5.1

### Mobile Editor & Offline Reliability
- **Android Native Selection Toolbar Suppression**: Added a custom `NotesifyWebView` (with an app-level `capacitor_bridge_layout_main.xml` override) that wraps Android's selection `ActionMode` callback and empties its menu while a ProseMirror editor selection is active. A `NotesifySelectionGuard` JS bridge (`androidSelectionGuard.ts`) enables it only for editor selections, so the TipTap bubble menu is the sole selection toolbar while selection handles, non-editor inputs, and desktop/web behavior stay unchanged. Also set `-webkit-touch-callout: none` on `.ProseMirror`.
- **Offline Session Refresh**: `requestSessionRefresh` now rejects immediately with a marked offline error when the browser is offline, the API interceptors skip refresh and suppress the resulting network toast, and `SessionProvider` serves the cached profile offline and resumes normal refresh on reconnect without changing online auth flow.
- **Dictionary CSP Fix**: Added `https://freedictionaryapi.com` to the Vite `connect-src` Content-Security-Policy so packaged builds can fetch word definitions.
- **Release Metadata**: Bumped Android `versionCode` from `7` to `8` and `versionName` to `1.5.1`, and synced package/desktop versions to `1.5.1`.

---

## What's New in v1.5.0

### Shared Workspace, Todos & Editor UX
- **Offline-First Todos**: Added a full-stack Todos workspace (`/todos` with `HybridTodoRepository`, `LocalTodoDataSource`, and backend `/api/todos` endpoints), an **Up Next** quick-add and completion widget on `EmptyEditorState`, and an **Add as Todo** action in `EditorBubbleMenu` to turn selected note text into a task.
- **Editor Header & Quick Switcher**: Reorganized `EditorHeader` into modular subcomponents (`NoteQuickSwitcher`, `EditorMoreMenu`, `FolderMoveItems`), adding fast in-header note switching and cleaner desktop/mobile action grouping.
- **FreeDict Word Lookup & Bubble Menu**: Added offline-cached word definitions, phonetics, synonyms, and translations (`dictionaryService.ts` and `WordLookupFlyout.tsx` using shared `Button`, `Select`, and `Badge` primitives). Kept the language picker accessible without falling back to a random language when Hindi is unavailable, and moved **Translate & Define** into the main bubble bar (moving **Add Link** into the `⋯` menu).
- **Markdown Export (`.md`) & Note Import (`.md`, `.txt`, `.html`)**: Added **Download Markdown (.md)** to `EditorMoreMenu` via a lazy-loaded, zero-dependency `DOMParser` converter (`noteExportService.ts`), and multi-file note import (`noteImportService.ts` and `useImportNotes.ts`) reusing `markdownToHtml` and `DOMPurify`.
- **Ctrl+Click Link Navigation**: Links in the TipTap editor now open in the browser when clicked with `Ctrl` (Windows/Linux) or `Cmd` (macOS), while plain clicks keep cursor editing intact.
- **AI Auto-Tagging**: Updated `create_note`, `update_note`, and Iris's system instructions so Iris automatically attaches up to 3 concise lowercase topic tags when creating or updating notes.
- **Light Theme Polish**: Updated the chat composer ring (`LiquidChatCompose`), mobile header branding (`AppHeader`), LLM reasoning text (`reasoning.tsx`), and editor Mermaid diagram styling (`MermaidViewer`) for light-mode contrast, and fixed the desktop `SettingsDialog` height shift across tabs.

### Desktop (Windows / Electron)
- **Direct `Downloads/Notesify/` Export**: Added `save-export-file` (atomic `flag: 'wx'` writes with `name (1).md` collision handling) and `show-item-in-folder` IPC handlers, paired with a **Show in folder** toast button.
- **Updated SVG Desktop & Installer Icons**: Rendered `build/icon.ico`, `build/icon.png`, `desktop/icon.ico`, and `desktop/icon.png` from `notesify-favicon.svg` and wired them into `package.json` and `desktop/main.js`.
- **Titlebar Clearance**: Added a 36px draggable `.desktop-header` strip at the top of `GlobalChatPage` and focus-mode titlebar padding in `EditorHeader` so controls stay clear of Windows window buttons.
- **Desktop Import Entry Point**: Replaced the **Search notes** button on `EmptyEditorState` with **Import notes**.
- **Background Auto-Updates**: Added `electron-updater` (`autoDownload` and `autoInstallOnAppQuit`) in `desktop/main.js` with `window.electronAPI.updater` in `desktop/preload.cjs`, updating `useDesktopUpdateStore` and `DesktopUpdateToast` to show a **Restart to update** prompt once the download finishes.

### Android
- **Mobile What's New Sheet**: Redesigned `WhatsNewModal` into a compact bottom sheet (`max-h-[64dvh]`) with a grabber handle and safe-area footer padding instead of a near-fullscreen modal.
- **Splash Logo Safe-Zone Fix**: Scaled `notesify_splash_logo.xml` to fit inside Android 12+'s `72dp` circular splash mask so the rounded-square tile corners are no longer clipped.
- **Mobile Import & Documents Export**: Added an **Import notes** button inside `NotesPanelSearch` on viewports `<= 960px`, and saved Markdown exports to `Documents/Notesify/` via `@capacitor/filesystem`.
- **Release Metadata**: Bumped Android `versionCode` from `6` to `7` and `versionName` to `1.5.0`.
- **Update Prompt**: Added `useAndroidUpdateCheck` and `AndroidUpdateSheet` to check `notesify.in/api/releases` every 12 hours on native Android and open `notesify.in/download` when a newer APK release is available.

---

## What's New in v1.4.0

### Offline-First Tag System
- Tags are stored directly on each note (`tags: string[]`) with Dexie persistence, offline edits, and delta sync without a separate collection.
- Shared backend and frontend `normalizeTags` helpers trim input, strip leading `#`, collapse whitespace, lowercase, dedupe, and enforce a 3-tag cap, paired with autosave-safe partial update guards.
- Added an inline `#tag` editor input (`Add tag` in `⋯`), clickable `#tag` chips on `NoteCard` (reused in Notebooks), a `Tags` dropdown in `NotesFilterBar`, `/tags/:tag` routing, a MongoDB compound multikey index, and `tags` filtering in Iris `search_notes`.

### Redesigned UI, Mobile Navigation, and Collapsible Editor Dock
- Redesigned `NoteCard` (title and star on top, date, 2-line preview, `#tag` chips at the bottom with no empty space on untagged notes), unified `NotesListPanel` headers across desktop and mobile, and reused `NoteCard` inside Notebooks.
- Reduced `EditorHeader` to a single row by moving `Add tag` and `Move to folder` (with mobile drill-down) into the `⋯` menu, and moving the `#tag` and word-count strip into the reading column.
- Added the floating bottom `Notes / Notebooks / Iris / +` dock paired with WhatsApp-style horizontal swipe navigation (with Android edge-back gesture guards) and a trimmed `MobileDrawer`.
- Added a collapsible `[ Aa | Actions | Ask AI ]` pill that expands into the mobile formatting toolbar on tap, plus per-route scroll-position restoration in `NotesListPanel`.
- Updated dark-mode surfaces to warm graphite tones (`#171615`), paper-stone headings (`#d6d3cc`), and a compact grouped Notebooks list with live filtering.

### Iris Streaming Cards, Colored Highlights, and Maintenance
- Added `DynamicCardBlock` with an incremental JSON parser that renders `text`, `kv`, `steps`, `columns`, and `callout` blocks live as they stream.
- Added `<span data-tone="...">` and `<mark data-tone="...">` support in Iris prose and cards across light and dark themes.
- Clamped reasoning effort to `"minimal"` on `z-ai/glm-5.3-flash`, added specific note titles when Iris reads a note, and added a 30-day partial TTL index on finished `AgentRun` records.

---

## 🚀 What's New in v1.3.6

### 📱 Universal Android Compatibility & V1/V2 Dual-Signing (`Notesify-1.3.6.apk`)
- **Dual Cryptographic Signing:** Pinned both V1 (JAR) and V2 (Full APK Signature) schemes in Gradle release configurations, resolving "Package appears invalid" and parse failures across older Android OS versions and custom OEM ROMs (MIUI, ColorOS, FunTouch).
- **Android 16 Target:** Kept `targetSdkVersion = 36` (matching `compileSdkVersion`) so the app opts into current platform behaviour; install compatibility is governed by `minSdkVersion = 24` (Android 7.0+), not by the target SDK.
- **In-Place Upgrade Support:** Incremented `versionCode` to 5 for clean over-the-air sideloaded upgrades.

### 🔐 Strongly-Typed Auth Centralization (`@/lib/auth`) & Password Security
- **Unified Client Interface:** Encapsulated password reset requests, token-based resets, magic links, OTP verification, and resend endpoints into `@/lib/auth.ts` with strict TypeScript contracts (`AuthSuccessResponse`, `MessageResponse`).
- **Reset Password Polish:** Added instant confirmation password matching validation, non-blocking eye visibility toggles, and safe token dispatch on `ResetPasswordPage.tsx`.
- **Service Delegation:** Updated backend controller to delegate user resolution to `AuthService.getUserById`, enforcing password exclusion and constant-time token verification.

### 🎨 Unboxed Minimal Brand Identity (`<AuthLogo />`)
- **Shared Brand Component:** Replaced duplicated boxed layouts, heavy black backings, and border tiles with a clean, unboxed 46px SVG mark across Login, Register, Forgot Password, Reset Password, Verify Email, and OAuth Success views.

### 📫 Primary-Inbox Deliverability & Broadcast Infrastructure
- **Brevo SMTP & DKIM/SPF:** Configured and validated production Brevo SMTP relay for `notesify.in` with authorized domain sending.
- **Primary Tab Optimization:** Added dual-MIME multipart (HTML + plain text fallback), human reply-to headers, and removed promotional header badges to ensure transactional and update emails land directly in Gmail's Primary tab.
- **Broadcast Tooling:** Added `backend/scripts/broadcast-update.js` featuring dry-run simulations, verified-user filtering, and 4-emails/sec rate limiting.

### 🌐 Dynamic Landing & Download Experience
- **Adaptive OS Detection:** Upgraded `DownloadPage.tsx` to dynamically detect mobile vs desktop environments, serving tailored download links and instructions for Android and Windows.

---

## 🚀 What's New in v1.3.5

### 🧠 One-Turn Note Creation & Editing (Server-Side `create_note`)
- **Server-Executed Note Creation:** `create_note` now runs inside the agentic loop against the workspace database instead of being shipped to the client. The tool result returns the real note id, so the note that appears is exactly what Iris wrote — no temp-id placeholders, no "approve a draft" round trip.
- **Create → Edit in One Turn:** With the real id in hand, Iris chains `update_note` immediately to refine the fresh note in the same reply — draft, then polish block by block, in a single conversational round.
- **Instant Local Adoption:** The created note lands in the client's local Dexie store and lists the moment the server confirms, without enqueueing a duplicate sync operation; the next delta-sync pull reconciles by the same shared id.
- **Format Parity:** Server-side notes run the same markdown → TipTap-HTML pipeline as client edits (shared `noteContentHtml` converter), so server-created and locally-edited content stays consistent.
- **Mongo Fallback:** If the server-side create fails, the call silently degrades to the previous client path — an approval card, then local Dexie write + offline sync queue.

### 🔁 `update_note` Re-Enabled
- The `update_note` tool is offered again (it executes client-side against the local-first store). AI edits racing user typing surface as version conflicts handled by the existing conflict-resolution UI.

### ⚡ Keyset Delta Sync Protocol & Tombstones (`GET /api/notes/sync`)
- **Incremental Keyset Synchronization:** Replaced heavy full-workspace downloads with an opaque `(updatedAt, _id)` cursor protocol. Clients only download notes updated since their high-water mark with a 10-second overlap window.
- **Hard-Delete Tombstone Tracking:** Hard deletes record durable tombstones in MongoDB with an 80-day retention window, allowing offline devices to discover and cleanly delete purged notes upon reconnecting.
- **Memory & Bandwidth Optimization:** High-dimensional note embeddings are excluded from sync payloads, and response sizes scale strictly with recent edits rather than total notebook size.

### 🛡️ Resilient Redis Caching & Fault Tolerance
- **Non-Blocking Read Fallbacks:** Wrapped Redis cache lookups and distributed mutex locks in `getAllNotes`, `getArchivedNotes`, and `getAllFolders` with automatic MongoDB fallback. Network timeouts or cache disconnects gracefully return database records with `200 OK` rather than failing with unhandled 500 errors.
- **Comprehensive Cache Invalidation:** Plugged cache invalidation gaps in AI `delete_note` tooling and `emptyTrash`, ensuring active, archived, and folder list caches stay coherent across user mutations.

### 📊 Rich Iris Visual Elements (@assistant-ui Elements)
- **Comparison Cards & Spec Sheets:** Wired `@assistant-ui/elements-comparison-card` and `@assistant-ui/elements-spec-sheet` directly into the chat markdown stream for side-by-side analysis, technical spec breakdowns, and product matrices.

### 📱 Official Android Release APK (`Notesify-1.3.5.apk`)
- **Standalone Mobile Installation:** Built and signed production Android release APK (`v2` signature scheme, adaptive density, 14.1 MB) available directly for sideloading from the landing page with zero Play Store lock-in.

---

<details>
<summary><b>v1.3.4 Release Notes</b></summary>

### 🚀 What's New in v1.3.4

### 🌐 Always-On Autonomous Web Search (No Manual Toggle)
- **Zero-Friction Web Retrieval:** Removed the manual web search toggle button from the chat composers. Web search (`search_web`) and page crawler (`crawl_url`) tools are now continuously available by default.
- **Autonomous Intent Gating:** Iris decides dynamically whether an answer requires real-time facts, documentation crawling, or external verification, eliminating tedious manual switches.
- **Resilient Multi-Key Provider Failover:** Automatic fallback pipeline (Exa $\to$ Parallel $\to$ OpenRouter) rotates active API keys on rate limits or quota errors without breaking active chat streams.

### 🛡️ Interactive Tool Approval & Safe Workspace Mutations
- **Client-Side Confirmation Cards (`<ToolApprovalCard />`):** Notes are no longer created or removed autonomously in the background. Iris now proposes actions through interactive, rich approval cards where users can review draft titles, content previews, and approve or reject note creations and deletions with a single click.
- **Agentic `delete_note` Tooling:** Iris can now move notes to the trash upon explicit request with strict Optimistic Concurrency Control (OCC) version validation.
- **Stream-Safe Tool Signaling:** Enhanced `IrisStreamHandler` to emit structured SSE tool calls for instant UI confirmation without breaking real-time token streaming.

### 🎨 Live SVG Rendering & Safe Vector Visualizations
- **Sanitized Vector Graphics (`<SvgPreviewCard />`):** Iris can now output rich, responsive SVGs (architecture schematics, infographics, visual mockups) styled specifically for Notesify's dark aesthetic.
- **Streaming SVG Placeholder:** Mid-generation vector blocks render an animated loading state and compile safely on block completion via strict `DOMPurify` sanitization.

### ⚡ 24-Hour Temporal Anchor & Ephemeral Prompt Cache Optimization
- **Cache-Friendly Temporal Context:** Replaced dynamic second-level timestamps with an ISO date-only anchor (`Today's date: YYYY-MM-DD (Asia/Kolkata)`).
- **Persistent Prefix Caching:** Injected the anchor directly into Iris's base constitution (`messages[0]`) tagged with `cache_control: { type: "ephemeral" }`. The prompt prefix remains byte-identical for full 24-hour windows, delivering high OpenRouter/Anthropic KV prompt cache hit rates and slashing token latency on repeated queries.

### 📋 Universal Clipboard Pipeline (`copyToClipboard`)
- **Resilient Fallback Engine:** Added a dual-mode clipboard helper supporting `navigator.clipboard` with an automatic `document.execCommand('copy')` fallback for Android WebViews, Electron desktop, and unfocused document contexts.
- **Accurate Copy Feedback:** Selection toolbars and streaming response code blocks now only display success checkmarks when the text is authoritatively written to the system clipboard.

### 📱 Android & Mobile Polish
- **Mobile Header Drawer Toggle:** Replaced static brand logo with the 3-line hamburger layout icon (`Menu`) on Android and mobile viewports for quick sidebar navigation.
- **Dynamic Editor Sizing:** Fixed responsive font size and line spacing in mobile viewports by binding `.ProseMirror` rules directly to user settings CSS variables.
- **FAB Layering:** Adjusted mobile create button z-index and elevated What's New modal z-index to eliminate visual clipping.
- **Settings Visuals:** Upgraded active selection chips in Settings $\to$ Editor to high-contrast solid white (`bg-white text-zinc-950`).
- **Capacitor Alignment:** Synchronized devDependencies `@capacitor/android` and `@capacitor/cli` to `^8.6.0` to match `@capacitor/core@8.6.0`.

</details>

---

For previous updates, see the [commit history](../../commits/main/).

---

## 📜 Previous Release Highlights

<details>
<summary><b>v1.3.3 Release Notes</b></summary>

### 📄 Offline-First PDF Export & Native Android Share Sheet
- **Isolated Offscreen DOM Rendering:** Introduced a dedicated PDF rendering pipeline that creates an isolated DOM clone without disturbing the live editor state.
- **Print-Optimized Layouts:** Added print-specific typography, metadata headers, and improved spacing for cleaner, more professional PDF exports.
- **Code & Table Formatting:** Improved wrapping for code blocks and tables to preserve readability in exported documents.
- **Mermaid Diagram Support:** Export Mermaid diagrams as vector graphics for crisp, high-quality output.
- **Native Android Sharing:** Integrated Android's native share sheet for sharing exported PDFs with other apps.

### 🎨 UI/UX Improvements
- **Refined Interface:** Improved the overall visual design for a cleaner, more consistent user experience.
- **Enhanced Readability:** Fine-tuned typography and spacing for better content readability.
- **Responsive Layouts:** Improved the interface across different screen sizes and devices.

### ⚡ Performance Improvements
- **Faster Loading:** Optimized application startup for a quicker experience.
- **Smoother Navigation:** Refined interactions to improve overall responsiveness.

### 📱 Notesify for Android — In Testing
The Notesify Android app is currently in the testing phase as I continue refining the native mobile experience and addressing performance and usability issues.

> **Note:** The Android app is not yet publicly released. A wider release will be announced when it's ready.

</details>

<details>
<summary><b>v1.3.2 Release Notes</b></summary>

- **Inline Slash AI (`/`) & Smart Boundary Palette:** Type `/` anywhere in the note editor to trigger the interactive command palette with both AI assist and block tools:
  - **AI Generation Commands:** `/draft` (*Draft with Iris AI*), `/continue` (*Continue Writing*), `/summarize` (*Summarize Note*), and `/explain` (*Explain Note*).
  
- **Inline Ghost Review Bar (`<InlineAiReviewBar />`):** Generated prose and code streams directly into the active editor position wrapped in subtle ghost styling. An anchored floating review bar gives instant one-click controls: **Accept** (`⌘/Ctrl + Enter`), **Discard** (`Esc`), or **Try Again** with zero modal disruption.
- **Iris Agentic Note Search & Cross-Document Retrieval (`search_notes` & `get_note_content`):** Iris can now autonomously search and read notes across your entire workspace:
  - **Contextual Panel Cross-Referencing:** While working inside an active note, ask Iris to reference, compare, or synthesize insights from any other note in your collection without leaving the editor or manually copying content.
  - **Global Chat Workspace Intelligence:** From Global Chat, Iris searches through all your notes, retrieves full content by title or ID, and answers complex queries grounded directly in your personal knowledge base.
  - **Bounded Native Tool Execution:** Uses strict schema-driven native tool calling with HTML stripping, contextual snippet ranking, and deterministic execution bounds to prevent infinite loops.
- **60 FPS / 120 FPS Fluid AI Streaming Pipeline:** Re-engineered the chat streaming engine from network ingestion to DOM painting, eliminating micro-stutters and dropped frames:
  - **Velocity-Calibrated Time-Delta ($dt$) Pacing:** Dynamic reveal buffer synchronized with `performance.now()` and monitor refresh rates (16.6ms @ 60Hz, 8.3ms @ 120Hz). Absorbs bursty SSE network chunks and interpolates characters continuously with zero artificial lag or surrogate pair slicing.
  - **Isolated Transient Store (`useStreamingTextStore`):** Decoupled high-frequency active tokens from global Zustand message arrays. Historical chat messages stay at zero re-renders while only the active message bubble repaints at 60 FPS.
  - **Native GPU Scroll Anchoring (`[overflow-anchor:auto]`):** Replaced JavaScript `ResizeObserver` layout recalculations with hardware-composited scroll pinning, eliminating forced reflows and layout thrashing.
- **Mermaid Diagram Streaming Interception & Resilient Compilation:**
  - **Incomplete Diagram Interception:** Catches unclosed ```` ```mermaid ```` code blocks during active streaming, replacing partial syntax with an animated, non-flickering Iris loading card (*"Generating diagram... Please wait while the visualization compiles"*).
  - **Single-Pass Compilation on Block Close:** Diagram compilation is held back until the closing delimiter arrives, completely eliminating midway syntax errors and broken red error banners.
  - **Automatic Grammar Sanitization & Fallback Engine:** Auto-quotes multi-word subgraph titles (`subgraph "Input Layer"`), mathematical edge labels (`|"z = Σ(w*x) + b"|`), and node labels with parentheses. Includes a resilient fallback parser that automatically cleans conflicting style tags if an initial compile fails.
- **Floating AI Result Inspector (`<AiResultDialog />`):** Replaced static dialog modals with a non-blocking, draggable floating inspector card:
  - **Phone-Optimized Compact Mode:** On mobile viewports (`max-width: 640px`), locks into a streamlined draggable card with touch-safe header controls, keeping the document fully legible underneath.
  - **Spacious Desktop Reading Drawer:** Optional desktop expand toggle opens an 820px wide reading canvas for complex Markdown tables and multi-file code blocks.
  - **Clean Action Hierarchy:** Primary **Insert at cursor** / **Replace selection** (with signature blue/emerald styling and `↵` shortcut), **Copy**, and top-right dismissal without redundant duplicate controls.
- **Architectural Specimen Callouts:** Replaced generic 2018 side-striped alerts with an archival specimen aesthetic for markdown directives (`:::tip`, `:::warning`, `:::note`, `:::caution`, `:::details`). Features dedicated specimen metadata header bands, tactile technical glyphs (`※ INSIGHT`, `▲ CAUTION`, `✦ METHOD`, `Δ REVISION`, `↳ TAKEAWAY`), and AST paragraph-splitting that eliminates React DOM hydration errors.
- **Three-Tier AI Orchestration (Fast, Thinking, Pro):**
  - **Fast:** Instant answers for everyday writing and quick queries.
  - **Thinking:** In-depth reasoning and multi-step deduction for complex challenges.
  - **Pro:** Maximum capability for multifaceted research, vision tasks, and comprehensive analysis.
- **Ergonomic & Container-Aware Chat Composer (`<LiquidChatCompose />`):**
  - **Dynamic Compact Mode:** Container-aware `ResizeObserver` detects constrained horizontal widths, locking the toolbar into a tidy single-row layout when note list, editor, and contextual AI panel are co-open.
  - **Clean Action Hierarchy:** High-contrast white typography, solid white active toggles (Web Search), and intuitive thumb-reachable voice dictation button.
- **OpenRouter Ephemeral Prompt Caching (`cache_control`):** Split static system instructions from dynamic document context across all AI assist actions (`summarize`, `explain`, `rewrite`, `continue`, `noteCreation`, `grammar`). Static prompt prefixes are tagged with `cache_control: { type: "ephemeral" }`, leveraging OpenRouter KV prefix caching to slash response latency and token costs on repeated note operations.

</details>

<details>
<summary><b>v1.3.1 Release Notes</b></summary>

- **Interactive Diff Viewer with Context Hunk Folding:** Replaces full-text conflict comparisons with a dedicated `<NoteDiffViewer />` featuring **Unified** and **Split** (side-by-side) modes. Unchanged sections collapse into expandable pills (`↕ Expand N unchanged lines`), highlighting only modified sentences.
- **Accurate Conflict Draft Snapshotting:** Conflict resolution now freezes and restores the exact local draft captured at conflict time, preventing concurrent autosaves from contaminating the chosen resolution.
- **Authoritative Online Reload Revalidation:** Reloading a note while online revalidates against the latest cloud version, seamlessly updating local Dexie cache without risking un-synced offline edits.
- **Instant Cross-Tab Editor Synchronization:** When a conflict is resolved in any tab, the resolved note broadcasts live via `BroadcastChannel`, updating TipTap editor content in other open tabs without requiring a page reload.
- **Core Web Vitals & 96+ Lighthouse Performance:** 
  - **Sub-Second LCP (0.74s) & 0ms TBT:** Replaced artificial interval-based list batching with on-demand scroll pagination, and implemented custom-equality memoization on `<NoteCard />` to prevent redundant DOM updates across 100+ active notes.
  - **Eliminated Layout Thrashing (Forced Reflows):** Transitioned reactive panel layout constraints in `AppLayout` to navigation-bound dependency triggers, eliminating repeated synchronous geometry recalculations.
  - **Non-Blocking Font & Vector Asset Pipeline:** Replaced external `@import` CSS waterfalls with asynchronous font preconnections and upgraded raster brand icons to an ultra-lightweight (<1.5 KB) SVG asset pipeline.
  - **Code-Split Auth & Heavy Dialog Footprint:** Dynamic `lazy()` code splitting removes unauthenticated payloads and heavy modal dialogs from the initial entry bundle.

</details>

<details>
<summary><b>v1.3.0 Release Notes</b></summary>

- **Fair-Use AI Quotas & Concurrency Limiting:** Daily token tracking with UTC midnight auto-reset across Free (100k), Pro (500k), and Enterprise (2M) tiers, paired with concurrency semaphores to protect API limits while keeping interactions fair.(Currently Free)
- **Token-Budget History & Sliding Context Summarization:** Dynamic 8,000-token sliding window with provider-independent estimation. Messages overflowing the token budget are seamlessly consolidated in the background into an actionable, state-preserving summary without arbitrary turn truncation.
- **OCC Conflict Resolution & Visual Merging UI:** When multi-device edits cause an Optimistic Concurrency Control (OCC) conflict (`409 Conflict`), Notesify displays an interactive Note Conflict Banner and Modal allowing side-by-side diffing with **Keep Local**, **Keep Remote**, and **Smart Merge** resolution strategies.
- **Live Title Sync with Typewriter Feedback:** Global AI Chat sessions dynamically synthesize succinct 3–6 word topic titles in the background, updating active sidebar headers with a smooth typewriter animation.
- **Native LaTeX Mathematics (KaTeX):** Iris now formats mathematical formulas and equations in standard LaTeX notation (both inline `$x$` and block `$$...$$`), seamlessly rendered with KaTeX.
- **Butter-Smooth Iris Panel & Layout Polish:** Guarded layout transitions in `AppLayout` and stabilized session sync eliminate Global Chat drawer stutter and resize jitter.

</details>

<details>
<summary><strong>v1.2.3 — Agentic Learning Tasks & Composer Polish</strong></summary>

- **Agentic Learning Tasks Queue:** Iris can create, track, and update concrete practice milestones docked above the composer bar with smooth spring physics.
- **Permanent Learning Archive:** Completed milestones graduate into a permanent archive for long-term mastery analytics without polluting the active prompt context.
- **Native Tool Calling Protocol:** Strict native `role: "tool"` schemas, eliminating simulated text tags and model hallucinations.
- **Desktop Focus Mode Sync:** Header titlebar clearance dynamically applies only in fullscreen and focus modes for edge-to-edge desktop reading.
</details>

<details>
<summary><strong>v1.2.2 — Streaming Iris, Interactive Tools & Inline Citations</strong></summary>

- **Interactive Question Dialogs (`ask_question`):** Iris autonomously triggers rich modal dialogs for knowledge quizzes, requirement clarifications, preference selection, and priority ranking (`single_select`, `multi_select`, `rank_priority`).
- **AI Reasoning / Thought Trace Viewer:** Collapsible `ReasoningCollapsible` component provides full visibility into Iris's multi-step chain-of-thought.
- **Inline Note Citations:** Clickable note references (`[cite: noteId]`) render directly inside chat responses with instant popover previews and navigation.
- **Real-Time Streaming Shimmer:** Fluid token-by-token streaming with animated shimmer indicators and responsive stream cancellation.
</details>

<details>
<summary><strong>v1.2.1 — STT Voice Dictation & Chat Polish</strong></summary>

- **STT Voice Dictation:** Hands-free voice transcription inside the Iris compose bar with automatic language detection.
- **Refined Conversation Sidebar:** Clean, minimalist dark conversation history with instant in-place search and quick session switching.
- **Uncapped Conversations:** Seamlessly load and navigate your complete chat history without artificial session caps.
</details>

<details>
<summary><strong>v1.2.0 — Bounded Agentic Loop & On-Demand Retrieval</strong></summary>

- **Bounded Agentic Loop:** Server-side multi-round reasoning loop (`Round 1/3` → `Round 2/3`) in a single continuous SSE stream.
- **On-Demand Contextual Retrieval (`get_note_content`):** Iris fetches full note contents only when editor context is insufficient, enforcing strict user ownership.
- **Global Note Actions (`create_note`, `update_note`):** Create and update notes directly from Global Chat without navigating into the editor.
- **Minimalist Telemetry:** Lightweight ephemeral status indicators (`Reading note...`, `Searching the web...`) that automatically dissolve when streaming begins.
</details>

<details>
<summary><strong>v1.1.0 — Offline-First Desktop & DPI-Aware Installer</strong></summary>

- **Offline-First Dexie Workspace:** Packaged Electron app operates completely offline via bundled assets and Dexie.js (IndexedDB) with bidirectional queue synchronization on reconnection.
- **Automated Title Synthesis:** Ultra-low-latency topic extraction and long-term conversation summarization.
</details>
