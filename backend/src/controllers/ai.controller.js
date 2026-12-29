import catchAsync from "../utils/catchAsync.js";
import { recordAiUsage } from "../utils/aiUsage.js";
import { checkDailyQuota } from "../services/ai/quota.service.js";
import { handleAiAssist } from "../services/ai/assistChat.service.js";
import { handleChatTurn } from "../services/ai/chatTurn.service.js";
import { handleInteractionAnswer } from "../services/ai/chatInteraction.service.js";
import {
  deleteChatSession,
  getChatSessionView,
  listChatSessions,
  saveSessionToolResult,
} from "../services/ai/chatSession.service.js";
import { createChatAttachmentBundle } from "../services/chatAttachment.service.js";
import { getDynamicPrompts } from "../services/ai/config/dynamicPrompts.js";

export { recordAiUsage, checkDailyQuota };

export const aiAssistController = catchAsync(async (req, res) =>
  handleAiAssist({ user: req.user, body: req.body, res }),
);

export const uploadChatAttachmentController = catchAsync(async (req, res) => {
  const files = Array.isArray(req.files) ? req.files : [];
  const bundle = await createChatAttachmentBundle({
    files,
    userId: req.user._id,
    name: req.body.folderName || files[0]?.originalname || "Uploaded documents",
  });

  res.status(201).json({ success: true, data: { bundle } });
});

// Main chat controller
export const chatWithAiController = catchAsync(async (req, res) =>
  handleChatTurn({ user: req.user, body: req.body, res }),
);

// GET /api/ai/chat/session/:sessionId — load messages for a specific session
export const getChatSessionController = catchAsync(async (req, res) => {
  const session = await getChatSessionView({
    userId: req.user._id,
    sessionId: req.params.sessionId,
  });

  if (!session) {
    return res
      .status(404)
      .json({ success: false, message: "Session not found" });
  }

  res.status(200).json({ success: true, data: session });
});

// DELETE /api/ai/sessions/:sessionId — delete one global chat session
export const deleteChatSessionController = catchAsync(async (req, res) => {
  const deletedId = await deleteChatSession({
    userId: req.user._id,
    sessionId: req.params.sessionId,
  });

  if (!deletedId) {
    return res
      .status(404)
      .json({ success: false, message: "Chat session not found" });
  }

  res.status(200).json({
    success: true,
    data: { sessionId: deletedId },
  });
});

// GET /api/ai/sessions — sidebar: paginated session metadata (no messages)
export const getAllSessionsController = catchAsync(async (req, res) => {
  const data = await listChatSessions({
    userId: req.user._id,
    query: req.query,
  });

  res.status(200).json({ success: true, data });
});

// GET /api/public/prompts — dynamic quick prompts for the chat empty state
export const getDynamicPromptsController = catchAsync(async (req, res) => {
  res.status(200).json({
    success: true,
    data: getDynamicPrompts(),
  });
});

export const reportToolResultController = catchAsync(async (req, res) => {
  const { sessionId, toolCallId, tool, status, data, error } = req.body;
  if (!sessionId) {
    return res
      .status(400)
      .json({ success: false, message: "sessionId is required" });
  }

  const updated = await saveSessionToolResult({
    userId: req.user._id,
    sessionId,
    toolCallId,
    tool,
    status,
    data,
    error,
  });

  if (updated === null) {
    return res
      .status(404)
      .json({ success: false, message: "Session not found" });
  }

  return res.json({ success: true, updated });
});

export const answerInteractionController = catchAsync(async (req, res) =>
  handleInteractionAnswer({
    user: req.user,
    interactionId: req.params.interactionId,
    answer: req.body?.answer,
    res,
  }),
);
