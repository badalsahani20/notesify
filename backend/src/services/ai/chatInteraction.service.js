import agentRunService from "./agent/agentRunService.js";
import { irisAgent } from "./agent/irisAgent.js";
import { irisStreamHandler } from "./stream/irisStreamHandler.js";
import { openSseConnection } from "./stream/sse.js";
import {
  claimPendingInteraction,
  clearPendingInteraction,
  persistChatTurn,
  revertPendingInteractionToPending,
  setNextPendingInteraction,
} from "./chatSession.service.js";

export const handleInteractionAnswer = async ({
  user,
  interactionId,
  answer,
  res,
}) => {
  if (
    answer === undefined ||
    answer === null ||
    (typeof answer === "string" && !answer.trim())
  ) {
    return res.status(400).json({
      success: false,
      message: "answer is required",
    });
  }

  const conversation = await claimPendingInteraction({
    userId: user._id,
    interactionId,
    answer,
  });

  if (!conversation) {
    console.warn("[IrisInteraction] answer rejected: not pending", {
      interactionId,
      userId: String(user._id),
    });
    return res.status(409).json({
      success: false,
      message: "Interaction is no longer pending",
    });
  }

  const claimedInteraction = conversation.pendingInteraction;
  const runId = claimedInteraction.runId;
  const answerContent =
    typeof claimedInteraction.answer === "string"
      ? claimedInteraction.answer
      : JSON.stringify(claimedInteraction.answer);
  const run = await agentRunService.getRun({
    runId,
    userId: user._id,
  });

  console.info("[IrisInteraction] answer claimed", {
    interactionId,
    runId,
    conversationId: String(conversation._id),
    answerLength: answerContent.length,
    runStatus: run?.status || "missing",
  });

  if (!run || run.status !== "waiting_for_user") {
    await revertPendingInteractionToPending({
      userId: user._id,
      conversationId: conversation._id,
      interactionId,
      onlyIfResuming: true,
    });

    return res.status(409).json({
      success: false,
      message: "Agent run is no longer waiting for this interaction",
    });
  }

  const resumedRun = await agentRunService.resumeRun({
    runId,
    userId: user._id,
  });

  if (!resumedRun) {
    console.warn("[IrisInteraction] resume rejected: already resumed", {
      interactionId,
      runId,
    });
    return res.status(409).json({
      success: false,
      message: "Interaction is already being resumed",
    });
  }

  console.info("[IrisInteraction] run resumed", {
    interactionId,
    runId,
  });

  openSseConnection(res, conversation._id);

  const state = run.agentState || {};
  const checkpoint = run.checkpoint || {};
  const toolCallId = claimedInteraction.interactionId;
  const originalMessage = run.input?.message || "";

  const initialExtraMessages = [
    {
      role: "user",
      content: originalMessage,
    },
    {
      role: "assistant",
      content: checkpoint.assistantReply || null,
      tool_calls: [
        {
          id: toolCallId,
          type: "function",
          function: {
            name: "ask_question",
            arguments: JSON.stringify(checkpoint.toolArguments || {}),
          },
        },
      ],
    },
    {
      role: "tool",
      tool_call_id: toolCallId,
      name: "ask_question",
      content: JSON.stringify({ answer: claimedInteraction.answer }),
    },
  ];

  let finalReply = "";
  let toolCalls = [];

  try {
    const agentResult = await irisAgent.run({
      message: originalMessage,
      history: state.history || [],
      summary: state.summary || "",
      noteContext: state.noteContext || "",
      noteFetched: Boolean(state.noteFetched),
      systemPrompt: state.systemPrompt || "",
      pdfContext: state.pdfContext || "",
      stream: true,
      useReasoning: Boolean(state.useReasoning),
      enableWeb: state.enableWeb !== false,
      chatMode: state.chatMode || "casual",
      tools: state.tools || null,
      isNoteScoped: Boolean(state.isNoteScoped),
      userId: user._id,
      activeNoteId: state.activeNoteId || null,
      res,
      initialExtraMessages,
      startRound: 1,
      includeCurrentMessage: false,
      streamAiResponse: (stream, response, noteFetched, userId) =>
        irisStreamHandler.handle({
          stream,
          res: response,
          noteFetched,
          userId,
          fallbackNoteId: state.activeNoteId || null,
        }),
      executeServerTool: (toolName, args, userId, fallbackNoteId) =>
        irisStreamHandler.executeServerTool(
          toolName,
          args,
          userId,
          fallbackNoteId || state.activeNoteId || null,
        ),
    });

    finalReply = agentResult.finalReply || "";
    toolCalls = agentResult.toolCalls || [];

    if (agentResult.status === "waiting_for_user") {
      const nextInteraction = {
        ...agentResult.interaction,
        runId,
      };

      console.info("[IrisInteraction] next checkpoint created", {
        previousInteractionId: interactionId,
        nextInteractionId: nextInteraction.interactionId,
        runId,
        questionCount: nextInteraction.questions?.length ?? 0,
      });

      const nextCheckpoint = {
        checkpointId: nextInteraction.checkpointId,
        interactionId: nextInteraction.interactionId,
        type: nextInteraction.type,
        toolName: "ask_question",
        toolArguments: {
          purpose: nextInteraction.purpose,
          title: nextInteraction.title,
          questions: nextInteraction.questions,
        },
        assistantReply: agentResult.finalReply,
        toolCalls: agentResult.toolCalls,
      };

      const waitingRun = await agentRunService.markWaitingForUser({
        runId,
        userId: user._id,
        checkpoint: nextCheckpoint,
      });

      if (!waitingRun) {
        throw new Error("Unable to pause resumed agent run");
      }

      await persistChatTurn({
        message: answerContent,
        finalReply,
        imageBase64: null,
        sessionId: conversation._id,
        session: conversation,
        summary: state.summary || "",
        toolCalls,
        userId: user._id,
      });

      await setNextPendingInteraction({
        userId: user._id,
        conversationId: conversation._id,
        interactionId,
        interaction: nextInteraction,
      });
    } else {
      console.info("[IrisRun] resumed run completed", {
        interactionId,
        runId,
        responseLength: finalReply.length,
        toolCallCount: toolCalls.length,
      });
      await agentRunService.markCompleted({
        runId,
        userId: user._id,
        finalReply,
        toolCalls: [...(run.toolCalls || []), ...toolCalls],
      });

      await persistChatTurn({
        message: answerContent,
        finalReply,
        imageBase64: null,
        sessionId: conversation._id,
        session: conversation,
        summary: state.summary || "",
        toolCalls,
        userId: user._id,
      });

      await clearPendingInteraction({
        userId: user._id,
        conversationId: conversation._id,
        interactionId,
      });
    }
  } catch (err) {
    console.error("[IrisInteraction] resume failed", {
      interactionId,
      runId,
      error: err.message,
    });

    await agentRunService.markFailed({
      runId,
      userId: user._id,
      error: err.message,
    });

    await revertPendingInteractionToPending({
      userId: user._id,
      conversationId: conversation._id,
      interactionId,
    });

    res.write(
      `data: ${JSON.stringify({ type: "error", message: "Unable to resume interaction" })}\n\n`,
    );
  } finally {
    res.end();
  }
};
