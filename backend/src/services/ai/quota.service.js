import User from "../../models/user.model.js";
import {
  getEffectiveDailyLimits,
  getStartOfUtcDay,
} from "../../utils/getEffectiveDailyLimit.js";

/**
 * Returns the user's daily AI token quota status.
 * Resets counters lazily when the stored usage belongs to a previous UTC day.
 */
export async function checkDailyQuota(userId) {
  const now = new Date();
  const startOfToday = getStartOfUtcDay(now);

  const user = await User.findById(userId).select("plan aiUsage");
  if (!user) {
    return {
      allowed: false,
      code: "USER_NOT_FOUND",
      reason: "User not found",
    };
  }

  const limits = getEffectiveDailyLimits(user);

  const isNewDay =
    !user.aiUsage?.lastResetAt || user.aiUsage.lastResetAt < startOfToday;
  const effectiveTokens = isNewDay ? 0 : user.aiUsage?.dailyTokens || 0;
  const effectiveCount = isNewDay ? 0 : user.aiUsage?.dailyCount || 0;

  if (effectiveTokens >= limits.tokenLimit) {
    return {
      allowed: false,
      code: "AI_TOKEN_LIMIT_EXCEEDED",
      message: `Daily AI token limit reached (used ${effectiveTokens.toLocaleString()} of ${limits.tokenLimit.toLocaleString()} tokens today). Resets at 00:00 UTC.`,
      used: effectiveTokens,
      limit: limits.tokenLimit,
      tier: limits.tier,
    };
  }

  return {
    allowed: true,
    used: effectiveTokens,
    count: effectiveCount,
    limit: limits.tokenLimit,
    tier: limits.tier,
  };
}
