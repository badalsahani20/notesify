import Notes from "../../models/notes.model.js";
import AiAssistCache from "../../models/aiAssistCache.model.js";
import { runAiAssist } from "./assistService.js";
import { checkDailyQuota } from "./quota.service.js";
import { recordAiUsage } from "../../utils/aiUsage.js";
import { hashText } from "../../utils/hashText.js";
import { SseStreamParser } from "../../utils/sseParser.js";

const upsertAssistCache = async ({
  userId,
  note,
  action,
  sourceType,
  inputHash,
  response,
}) =>
  AiAssistCache.findOneAndUpdate(
    {
      user: userId,
      note: note?._id || null,
      action,
      sourceType,
      inputHash,
    },
    {
      user: userId,
      note: note?._id || null,
      action,
      sourceType,
      inputHash,
      noteUpdatedAt: note?.updatedAt || new Date(),
      response,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );

const recordAssistUsage = ({ userId, sourceText, suggestionText }) => {
  const promptTokens = Math.ceil((sourceText?.length || 0) / 3.8);
  const completionTokens = Math.ceil((suggestionText?.length || 0) / 3.8);
  void recordAiUsage(userId, {
    model: "ai-assist",
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
  }).catch((err) => console.error("Failed to record assist usage:", err));
};

export const handleAiAssist = async ({ user, body = {}, res }) => {
  const { noteId, action, selectedText, noteText, stream } = body;

  if (!action) {
    return res
      .status(400)
      .json({ success: false, message: "action is required" });
  }

  // 1. Resolve Note and Source Text
  let note = null;
  // noteId is null when the note hasn't been saved yet (stateless mode for new notes)
  if (noteId && noteId !== "new") {
    note = await Notes.findOne({ _id: noteId, user: user._id });
    if (!note) {
      return res
        .status(404)
        .json({ success: false, message: "Note not found" });
    }
  }

  const hasSelection = Boolean(selectedText && selectedText.trim());
  const sourceType = hasSelection ? "selection" : "note";
  const sourceText =
    (noteText && noteText.trim()) ||
    (selectedText && selectedText.trim()) ||
    (note ? note.content : "");

  if (!sourceText || !sourceText.trim()) {
    return res
      .status(400)
      .json({ success: false, message: "Text is required for AI assist" });
  }

  const inputHash = hashText(sourceText);

  // 2. Check Cache First (skip non-cacheable actions like "continue")
  const isCacheableAction = action !== "continue";
  const cached = isCacheableAction
    ? await AiAssistCache.findOne({
        user: user._id,
        note: note?._id || null,
        action,
        sourceType,
        inputHash,
      }).lean()
    : null;

  if (cached?.response) {
    return res.status(200).json({
      success: true,
      cached: true,
      data: {
        ...cached.response,
        sourceType,
      },
    });
  }

  // 2. Check daily token quota
  const rateLimitResult = await checkDailyQuota(user._id);
  if (!rateLimitResult.allowed) {
    return res.status(429).json({
      success: false,
      code: rateLimitResult.code || "AI_TOKEN_LIMIT_EXCEEDED",
      message: rateLimitResult.message,
      used: rateLimitResult.used,
      limit: rateLimitResult.limit,
      tier: rateLimitResult.tier,
    });
  }

  // 3. Call AI Service (Stream or Static)
  let result;
  result = await runAiAssist({
    action,
    text: sourceText,
    stream: !!stream,
  });

  if (stream) {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    let finalSuggestion = "";
    const parser = new SseStreamParser();
    const responseDecoder = new TextDecoder();

    try {
      for await (const chunk of result) {
        let chunkText = "";

        if (typeof chunk.text === "function") {
          // Gemini Path
          chunkText = chunk.text();
          res.write(
            `data: ${JSON.stringify({ choices: [{ delta: { content: chunkText } }] })}\n\n`,
          );
          finalSuggestion += chunkText;
        } else {
          // OpenRouter Path
          const rawChunkText = responseDecoder.decode(chunk, { stream: true });
          res.write(rawChunkText);

          // Use parser to safely reconstruct fragmented lines for backend caching
          const events = parser.processChunk(chunk);
          for (const data of events) {
            if (data.type === "error" || data.error) {
              const errorMsg =
                data.message || data.error?.message || "AI model error";
              throw new Error(errorMsg);
            }

            finalSuggestion += data.choices?.[0]?.delta?.content || "";
          }
        }
      }

      if (!finalSuggestion.trim()) {
        throw new Error("AI model returned an empty response");
      }

      // Save the streamed result to cache after completion (skip non-cacheable actions)
      if (isCacheableAction) {
        await upsertAssistCache({
          userId: user._id,
          note,
          action,
          sourceType,
          inputHash,
          response: {
            action,
            suggestion: finalSuggestion,
            original: sourceText,
          },
        });
      }

      // Record token usage on successful completion
      recordAssistUsage({
        userId: user._id,
        sourceText,
        suggestionText: finalSuggestion,
      });
    } catch (err) {
      console.error("AI Assist Stream Error:", err.message);
      res.write(
        `data: ${JSON.stringify({ type: "error", message: err.message })}\n\n`,
      );
    } finally {
      res.end();
    }
    return;
  }

  // 🛡️ Static Path
  if (isCacheableAction) {
    await upsertAssistCache({
      userId: user._id,
      note,
      action,
      sourceType,
      inputHash,
      response: {
        action: result.action,
        suggestion: result.suggestion,
        original: result.original || "",
      },
    });
  }

  // Record token usage on successful static generation
  recordAssistUsage({
    userId: user._id,
    sourceText,
    suggestionText: result?.suggestion,
  });

  res.status(200).json({
    success: true,
    cached: false,
    data: {
      ...result,
      sourceType,
    },
  });
};
