# Minimal Iris learning project — plan (not started yet)

Status: **planned, intentionally deferred**. When we pick this up in a later session, read this file first.

## Goal

Rebuild only the core Iris loop as a tiny standalone project so the fundamental flow is easy to see and explain again:

1. Frontend sends a user message to the backend.
2. Backend calls an LLM with tool definitions and `stream: true`.
3. Backend relays text tokens to the frontend over SSE as they arrive.
4. Backend accumulates streamed `tool_calls` deltas, executes a tool server-side, appends the assistant tool-call message and the `role: "tool"` result, then calls the LLM again.
5. Loop ends when the model returns a normal answer (or a max-rounds guard trips).

Scope is deliberately limited to **LLM call + SSE response on the frontend + tool calls**. Everything else in Notesify's Iris is out of scope.

## How we'll work together

- Build it **piece by piece**, not as one dump of files.
- For each piece: explain **what** it does, **why** it's needed, and **how** it maps back to the real Iris code (`backend/src/services/ai/agent/irisAgent.js`, `backend/src/services/ai/stream/irisStreamHandler.js`, `backend/src/utils/sseParser.js`, `frontend/src/utils/consumeAiChatStream.ts`).
- Default teaching mode: I explain the step and guide; you implement it. If you get stuck, show me the error/code and I'll help fix it. If you prefer, we can switch to me implementing a step while you review.
- We verify each step before moving on. The project should be runnable with a mock mode so we can test the loop without spending API credits.

## Proposed minimal structure (when we start)

```
minimal-iris/
  package.json          # zero dependencies, "type": "module"
  .env.example          # OPENROUTER_API_KEY, MODEL, PORT
  server.js             # static frontend + POST /api/chat SSE endpoint
  src/
    sseParser.js        # buffer chunks -> parsed `data:` JSON events
    llm.js              # OpenRouter streaming call + tool-call delta accumulation
    tools.js            # 1-2 toy tools + JSON schemas (e.g. calculate, get_time)
    agent.js            # bounded tool loop
  public/
    index.html
    app.js              # fetch POST + ReadableStream SSE parsing + DOM updates
    style.css
  README.md             # run instructions + flow diagram
```

Zero npm dependencies keeps the mechanics visible: Node's built-in HTTP server and `fetch`, vanilla HTML/JS on the frontend.

## Step-by-step path

### Step 0 — Big-picture map (no code)
Trace a single message through the real project and the minimal version. Explain the two directions of streaming:
- **Provider → backend:** OpenRouter SSE chunks with `choices[0].delta.content` and `choices[0].delta.tool_calls`.
- **Backend → browser:** our own SSE events (`text_delta`, `tool_start`, `tool_result`, `done`, `error`).

### Step 1 — Static frontend + SSE endpoint skeleton
- Node HTTP server serves `public/`.
- `POST /api/chat` validates JSON body, sets `text/event-stream` headers, writes one `data: {"type":"text_delta","text":"hello"}\n\n`, then `done`.
- Frontend `fetch` + `response.body.getReader()` + `TextDecoder`, split on `\n\n`.
- Lesson: SSE wire format, why `res.flushHeaders()`/no buffering, `fetch` streaming vs `EventSource` (POST body needs fetch).

### Step 2 — Call the LLM without streaming
- Add `src/llm.js` calling OpenRouter `/api/v1/chat/completions` (`stream: false`).
- Return content. Keep API key server-side.
- Lesson: message roles (`system`, `user`, `assistant`, `tool`), model selection, error handling.

### Step 3 — Stream LLM tokens through to the browser
- Switch LLM request to `stream: true` and `stream_options: { include_usage: true }`.
- Add `src/sseParser.js` to buffer partial lines across network chunks—the same responsibility as `backend/src/utils/sseParser.js`.
- Forward only `delta.content` to the frontend as `text_delta`.
- Lesson: why chunks split mid-JSON, why state (buffer) lives in a parser object, and how our SSE protocol differs from OpenRouter's.

### Step 4 — Accumulate tool calls from deltas
- Add one toy tool (`calculate`) with OpenAI-style JSON schema in `tools`.
- While streaming, collect `delta.tool_calls` by `index`: first chunk carries `id` + `function.name`, later chunks append `function.arguments` fragments.
- After the stream ends, `JSON.parse` the accumulated arguments. Do **not** emit/execute until JSON is complete.
- Lesson: why tool calls arrive fragmented, why server-side buffer/state is needed before execution.

### Step 5 — Close the agentic loop
- Add `src/agent.js` with `MAX_ROUNDS`.
- When tool calls exist:
  1. Execute tool server-side in `src/tools.js`.
  2. Emit `tool_start` and `tool_result` SSE events for the UI.
  3. Append `{ role: "assistant", content, tool_calls: [...] }` and `{ role: "tool", tool_call_id, content: JSON.stringify(result) }` to `messages`.
  4. Call the LLM again with the updated `messages`.
- Stop when the model answers with no tool calls; guard against infinite loops.
- Lesson: the model does not call your function—it asks the backend to; the loop + appended messages are what make it "agentic".

### Step 6 — Frontend tool cards + multi-turn history
- Render text deltas into an assistant bubble and `tool_start`/`tool_result` into small cards (mirrors Iris visual tool cards, simplified).
- Keep short conversation history client-side and send it with each new user message.
- Lesson: separating transient stream state from final messages, like `useGlobalChatStore.ts` does in the real app.

### Step 7 — Mock mode + verification
- Add `MOCK=1` scripted responses (first round emits a `calculate` tool call, tool result returns, next round streams a final answer) so the whole loop can be tested with no API key.
- Run the server, hit `/api/chat`, confirm event order: `text_delta`/tool events/`done`.
- Lesson: deterministic contract tests for streaming loops.

### Step 8 — Side-by-side comparison with real Iris
- Map each minimal file to its real counterpart:
  - `src/sseParser.js` → `backend/src/utils/sseParser.js`
  - `src/llm.js` → `backend/src/services/ai/transport/openRouterClient.js`
  - `src/agent.js` → `backend/src/services/ai/agent/irisAgent.js`
  - `src/tools.js` → `backend/src/services/ai/tools/toolExecutor.js`
  - stream relay/tool delta parsing → `backend/src/services/ai/stream/irisStreamHandler.js`
  - frontend SSE reader → `frontend/src/utils/consumeAiChatStream.ts`
- Identify what the real app adds: context/history compaction, quotas, auth, persistence, provider routing, client-side tools/approvals, citations, visual blocks, benchmark/telemetry, mobile/sync specifics.
- Lesson: complexity is layers on top of the same small core, each with a reason and a failure that motivated it.

## Non-goals

- Notes, MongoDB, Dexie, auth, quotas, compaction, provider fallback, web search/fetch, client-side tools, mobile/desktop, React/Vite, TypeScript, visual blocks, prompt caching.
- Do not modify the production Iris implementation while building this.

## Definition of done

- `node server.js` runs with zero dependencies.
- A chat message streams tokens to the browser over SSE.
- Asking a math question triggers `calculate`, executes it server-side, emits tool events, and returns a final streamed answer.
- Mock mode verifies the full loop without an API key.
- Each step has a short explanation of why it exists and how it maps to real Iris.

## Resume prompt for a future session

> Read `docs/minimal-iris-learning-plan.md` and continue at Step N. Teach/guide me through that step, explain why and how, and let me implement it; help when I get stuck.
