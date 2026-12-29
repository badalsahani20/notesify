import agentRunService from "./agent/agentRunService.js";
import { irisAgent } from "./agent/irisAgent.js";
import { resolveChatContext } from "./chatContextResolver.js";
import {
  clearPendingInteractionAsync,
  persistChatTurn,
  resolveChatSession,
  savePendingInteraction,
} from "./chatSession.service.js";
import { checkDailyQuota } from "./quota.service.js";
import { irisStreamHandler } from "./stream/irisStreamHandler.js";
import { openSseConnection, writeSseError } from "./stream/sse.js";
import { buildChatAttachmentContext } from "../chatAttachment.service.js";
import { uploadImageToCloudinary } from "../imageUpload.service.js";
import { recordAiUsage } from "../../utils/aiUsage.js";
import { parseIrisResponse } from "../../utils/parseIrisResponse.js";

export const handleChatTurn = async ({ user, body = {}, res }) => {
  const {
    message,
    imageBase64,
    pdfContext,
    chatAttachmentId,
    stream,
    modelTier,
    useReasoning,
    enableWeb,
    chatMode,
  } = body;

  if ((!message || !message.trim()) && !imageBase64 && !chatAttachmentId) {
    return res
      .status(400)
      .json({ success: false, message: "Message or Image is required" });
  }

  // 1. Check daily token quota before doing ANY session creation or processing
  const quotaResult = await checkDailyQuota(user._id);
  if (!quotaResult.allowed) {
    return res.status(429).json({
      success: false,
      code: quotaResult.code || "AI_TOKEN_LIMIT_EXCEEDED",
      message: quotaResult.message,
      used: quotaResult.used,
      limit: quotaResult.limit,
      tier: quotaResult.tier,
    });
  }

  // 2. Resolve session & history
  const sessionData = await resolveChatSession({ userId: user._id, body });
  const { isGlobalChat, history, activeSessionId, activeSession } = sessionData;

  // If the user sends a new message while an interaction was pending,
  // treat the previous interaction as skipped/abandoned and clear it.
  if (activeSession && activeSession.pendingInteraction) {
    const abandonedRunId = activeSession.pendingInteraction.runId;
    if (abandonedRunId) {
      void agentRunService
        .cancelRun({
          runId: abandonedRunId,
          userId: user._id,
        })
        .catch((cancelErr) => {
          console.warn("⚠️ [IrisRun] Failed to cancel abandoned run:", cancelErr.message);
        });
    }
    activeSession.pendingInteraction = null;
    clearPendingInteractionAsync(activeSession._id);
  }

  const activeAttachmentBundleId =
    chatAttachmentId || sessionData.activeAttachmentBundle || null;
  const attachmentContext = activeAttachmentBundleId
    ? await buildChatAttachmentContext({
        bundleId: activeAttachmentBundleId,
        userId: user._id,
      })
    : "";
  const modelPdfContext = [pdfContext, attachmentContext].filter(Boolean).join("\n\n");

  if (isGlobalChat && body.sessionId && !sessionData.session) {
    return res
      .status(404)
      .json({ success: false, message: "Session not found" });
  }

  // 2. Open SSE early so the browser isn't waiting blind
  const isStreaming = !!stream;
  // Web tools are always available; the model decides whether to use them.
  // An explicit `enableWeb: false` still disables them.
  const shouldSearchWeb = enableWeb !== false;

  if (isStreaming) {
    openSseConnection(res, activeSessionId);
  }

  // Trigger background Cloudinary upload if an unhosted image/data URI was sent
  let cloudinaryUploadPromise = null;
  if (imageBase64 && typeof imageBase64 === "string" && !/^https?:\/\//i.test(imageBase64)) {
    cloudinaryUploadPromise = uploadImageToCloudinary(imageBase64);
  }

  // 3. Resolve chat context. This happens after SSE starts, so convert any
  // setup failure into an SSE error instead of letting Express destroy the socket.
  let resolvedContext;
  try {
    resolvedContext = await resolveChatContext({
      user,
      body,
      sessionData,
    });
  } catch (err) {
    console.error("❌ Chat context resolution failed:", err);
    if (isStreaming) {
      writeSseError(res, "Unable to prepare the chat context");
      res.end();
      return;
    }
    throw err;
  }

  const {
    effectiveHistory,
    sessionSummary,
    noteContext,
    noteFetched,
    finalSystemPrompt,
    taskContext,
    currentMode,
    isNoteScoped,
    activeNoteId,
    tools,
  } = resolvedContext;

  const effectiveReasoning = useReasoning === true || useReasoning === "true";

  let runId = null;

  if (activeSessionId) {
    try {
      const run = await agentRunService.createRun({
        conversationId: activeSessionId,
        userId: user._id,
        input: {
          message,
          hasImage: Boolean(imageBase64),
          chatMode: currentMode,
        },
        agentState: {
          currentRound: 0,
          history: effectiveHistory,
          summary: sessionSummary || "",
          systemPrompt: finalSystemPrompt,
          noteContext,
          activeNoteId,
          chatMode: currentMode,
          useReasoning: effectiveReasoning,
          enableWeb: shouldSearchWeb,
          extraMessages: [],
          noteFetched,
          isNoteScoped,
          tools,
          pdfContext: modelPdfContext,
        },
      });

      // Keep the id immediately. If starting the run fails, we can still mark
      // the queued record as failed instead of leaving it stuck forever.
      runId = run.runId;

      console.info("[IrisRun] created", {
        runId,
        conversationId: activeSessionId,
        userId: String(user._id),
        scope: isNoteScoped ? "note" : "global",
        activeNoteId: activeNoteId || null,
      });

      const startedRun = await agentRunService.startRun({
        runId,
        userId: user._id,
      });

      if (!startedRun) {
        throw new Error("Unable to start agent run");
      }
    } catch (err) {
      console.error("❌ Agent run setup failed:", err);

      if (runId) {
        await agentRunService.markFailed({
          runId,
          userId: user._id,
          error: err.message,
        });
      }

      if (isStreaming) {
        writeSseError(res, "Unable to start the AI run");
        res.end();
        return;
      }
      throw err;
    }
  }

  let finalReply = "";
  let toolCalls = [];
  let pdfContextToEmit = pdfContext || "";

  try {
    const agentResult = await irisAgent.run({
      message,
      history: effectiveHistory,
      summary: sessionSummary || body.summary || "",
      noteContext,
      noteFetched,
      systemPrompt: finalSystemPrompt,
      taskContext,
      pdfContext: modelPdfContext,
      imageBase64,
      stream: isStreaming,
      modelTier,
      useReasoning: effectiveReasoning,
      enableWeb: shouldSearchWeb,
      chatMode: currentMode,
      tools,
      isNoteScoped,
      userId: user._id,
      activeNoteId,
      res,

      // Stream handler invocation
      streamAiResponse: (stream, response, noteFetchedFlag, userId) =>
        irisStreamHandler.handle({
          stream,
          res: response,
          noteFetched: noteFetchedFlag,
          userId,
          fallbackNoteId: activeNoteId,
        }),
      executeServerTool: (toolName, args, userId, fallbackNoteId) =>
        irisStreamHandler.executeServerTool(
          toolName,
          args,
          userId,
          fallbackNoteId || activeNoteId,
        ),
    });

    if (runId && agentResult.status === "waiting_for_user") {
      const interaction = {
        ...agentResult.interaction,
        runId,
      };

      console.info("[IrisInteraction] checkpoint created", {
        runId,
        interactionId: interaction.interactionId,
        checkpointId: interaction.checkpointId,
        conversationId: activeSessionId,
        questionCount: interaction.questions?.length ?? 0,
      });

      const checkpoint = {
        checkpointId: interaction.checkpointId,
        interactionId: interaction.interactionId,
        type: interaction.type,
        toolName: "ask_question",
        toolArguments: {
          purpose: interaction.purpose,
          questions: interaction.questions,
        },
        assistantReply: agentResult.finalReply,
        toolCalls: agentResult.toolCalls,
      };

      const waitingRun = await agentRunService.markWaitingForUser({
        runId,
        userId: user._id,
        checkpoint,
      });

      if (!waitingRun) {
        throw new Error("Unable to pause agent run");
      }

      await savePendingInteraction({
        session: activeSession,
        sessionId: activeSessionId,
        userId: user._id,
        interaction,
      });
    }

    if (runId && agentResult.status === "completed") {
      await agentRunService.markCompleted({
        runId,
        userId: user._id,
        finalReply: agentResult.finalReply,
        toolCalls: agentResult.toolCalls,
      });
    }

    finalReply = agentResult.finalReply;
    toolCalls = agentResult.toolCalls;
    // Do not send the extracted folder text back over SSE. The browser keeps
    // only the bundle id; the server resolves it again for future turns.
    pdfContextToEmit = pdfContext || "";

    // Record token usage atomically in MongoDB
    if (agentResult.tokenUsage) {
      void recordAiUsage(user._id, {
        model: agentResult.model,
        ...agentResult.tokenUsage,
      }).catch((err) => console.error("Failed to record AI token usage:", err));
    }

    // Resolve Cloudinary URL if uploaded in background
    let persistedImageUrl = imageBase64;
    if (cloudinaryUploadPromise) {
      try {
        const uploadedUrl = await cloudinaryUploadPromise;
        if (uploadedUrl && /^https?:\/\//i.test(uploadedUrl)) {
          persistedImageUrl = uploadedUrl;
        }
      } catch (uploadErr) {
        console.warn(
          "⚠️ [Cloudinary] Resolution failed before persistence:",
          uploadErr.message,
        );
      }
    }

    // Persist before closing the SSE response. If this fails, the client gets
    // a proper SSE error event instead of a half-closed chunked response.
    if (isGlobalChat && activeSessionId) {
      await persistChatTurn({
        message,
        finalReply,
        imageBase64: persistedImageUrl,
        sessionId: activeSessionId,
        session: activeSession,
        summary: sessionSummary,
        toolCalls,
        attachmentBundleId: activeAttachmentBundleId,
        userId: user._id,
      });
    }
  } catch (err) {
    console.error("❌ Controller error:", err);

    if (runId) {
      await agentRunService.markFailed({
        runId,
        userId: user._id,
        error: err.message,
      });
    }

    if (isStreaming) {
      writeSseError(res, "The AI request could not be completed");
    } else {
      throw err;
    }
  } finally {
    if (isStreaming && !res.writableEnded) {
      if (pdfContextToEmit) {
        res.write(
          `data: ${JSON.stringify({ type: "metadata", pdfContext: pdfContextToEmit })}\n\n`,
        );
      }
      res.end();
    }
  }

  if (isStreaming) return;

  // 8. Static JSON response
  res.status(200).json({
    success: true,
    data: {
      reply: finalReply,
      segments: parseIrisResponse(finalReply),
      history: [
        ...history,
        { role: "user", content: message },
        { role: "assistant", content: finalReply, toolCalls },
      ],
      sessionId: activeSessionId,
      pdfContext: pdfContextToEmit,
      chatMode: activeSession?.chatMode || chatMode || "casual",
    },
  });
};
