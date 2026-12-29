import {
  PRIMARY_MODEL,
  DEFAULT_CHAT_MODEL,
  QUICK_MODEL,
  DEFAULT_CHAT_MODEL_II,
} from "../config/aiModels.js";
import {
  getTemporaryRouteModel,
  resolveChatRoute,
} from "../config/tempModelOverrides.js";

export const classifyChatIntent = (
  imageBase64 = null,
  modelTier = null,
) => {
  const hasAttachedImage = !!imageBase64;

  // Temporary cheap-model overrides stay above the existing routing and do not
  // replace the vision route for attached images.
  if (!hasAttachedImage) {
    const temporaryModel = getTemporaryRouteModel(modelTier);
    if (temporaryModel) {
      console.log(
        `🧪 [ModelRouter] Temp ${resolveChatRoute(modelTier)} route override: Routing to ${temporaryModel}`,
      );
      return temporaryModel;
    }
  }

  // Explicit Model Tier Overrides
  if (modelTier === "fast") {
    if (hasAttachedImage) {
      console.log(
        `⚡ [ModelRouter] Fast mode with image: Routing to ${DEFAULT_CHAT_MODEL} (GLM vision)`,
      );
      return DEFAULT_CHAT_MODEL || QUICK_MODEL;
    }
    console.log(
      `⚡ [ModelRouter] Fast mode active: Routing to ${DEFAULT_CHAT_MODEL_II || DEFAULT_CHAT_MODEL || QUICK_MODEL} (Tencent - reasoning off)`,
    );
    return DEFAULT_CHAT_MODEL_II || DEFAULT_CHAT_MODEL || QUICK_MODEL;
  }

  if (modelTier === "thinking") {
    if (hasAttachedImage) {
      console.log(
        `🧠 [ModelRouter] Thinking mode with image: Routing to ${DEFAULT_CHAT_MODEL} (GLM vision)`,
      );
      return DEFAULT_CHAT_MODEL || QUICK_MODEL;
    }
    console.log(
      `🧠 [ModelRouter] Thinking mode active: Routing to ${DEFAULT_CHAT_MODEL_II || DEFAULT_CHAT_MODEL || QUICK_MODEL} (Tencent - reasoning high)`,
    );
    return DEFAULT_CHAT_MODEL_II || DEFAULT_CHAT_MODEL || QUICK_MODEL;
  }

  if (modelTier === "pro") {
    console.log(
      `✨ [ModelRouter] Pro mode active: Routing to ${DEFAULT_CHAT_MODEL} (GLM - high effort)`,
    );
    return DEFAULT_CHAT_MODEL || PRIMARY_MODEL;
  }

  // 1. VISUAL CONVO
  if (hasAttachedImage) return DEFAULT_CHAT_MODEL || QUICK_MODEL;

  return DEFAULT_CHAT_MODEL || QUICK_MODEL;
};

export const selectOptimalModel = classifyChatIntent;
