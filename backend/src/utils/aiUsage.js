import User from "../models/user.model.js";
import { getStartOfUtcDay } from "./getEffectiveDailyLimit.js";

export async function recordAiUsage(
  userId,
  { model = "default", promptTokens = 0, completionTokens = 0, totalTokens = 0 } = {}
) {
  if (!userId) return;

  const now = new Date();
  const startOfToday = getStartOfUtcDay(now);
  const sanitizedModel = String(model).replace(/[\.\$]/g, "_");

  const effectiveTotal =
    totalTokens > 0 ? totalTokens : (promptTokens + completionTokens);

  // Atomic update: if lastResetAt is before today's UTC boundary OR missing, reset daily stats
  const resetUpdate = await User.findOneAndUpdate(
    {
      _id: userId,
      $or: [
        { "aiUsage.lastResetAt": { $lt: startOfToday } },
        { "aiUsage.lastResetAt": { $exists: false } },
        { aiUsage: { $exists: false } },
      ],
    },
    {
      $set: {
        "aiUsage.dailyCount": 1,
        "aiUsage.dailyTokens": effectiveTotal,
        "aiUsage.dailyInputTokens": promptTokens,
        "aiUsage.dailyOutputTokens": completionTokens,
        "aiUsage.lastResetAt": now,
        [`aiUsage.modelBreakdown.${sanitizedModel}.totalTokens`]: effectiveTotal,
        [`aiUsage.modelBreakdown.${sanitizedModel}.promptTokens`]: promptTokens,
        [`aiUsage.modelBreakdown.${sanitizedModel}.completionTokens`]: completionTokens,
      },
    }
  );

  // If lastResetAt is already today's UTC day, increment atomically
  if (!resetUpdate) {
    await User.findOneAndUpdate(
      { _id: userId },
      {
        $inc: {
          "aiUsage.dailyCount": 1,
          "aiUsage.dailyTokens": effectiveTotal,
          "aiUsage.dailyInputTokens": promptTokens,
          "aiUsage.dailyOutputTokens": completionTokens,
          [`aiUsage.modelBreakdown.${sanitizedModel}.totalTokens`]: effectiveTotal,
          [`aiUsage.modelBreakdown.${sanitizedModel}.promptTokens`]: promptTokens,
          [`aiUsage.modelBreakdown.${sanitizedModel}.completionTokens`]: completionTokens,
        },
      }
    );
  }
}
