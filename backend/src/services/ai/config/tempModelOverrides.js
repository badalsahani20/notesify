// TEMPORARY cheap-model routing layer.
// Edit the two maps below to test cheap models per route without changing the
// router. Set a route to null to fall back to the existing routing.
//
// Routes:
//   direct   -> no tier / "direct"
//   fast     -> modelTier "fast"
//   thinking -> modelTier "thinking"
//   max      -> modelTier "pro" or "max"

export const TEMP_ROUTE_MODEL_OVERRIDES = {
  direct: "deepseek/deepseek-v4.1-flash-1214",
  fast: "deepseek/deepseek-v4.1-flash-1214",
  thinking: "deepseek/deepseek-v4.1-flash-1214",
  max: "deepseek/deepseek-v4.1-flash-1214",
};

// Cheapest healthy OpenRouter endpoints first (prompt price, then completion),
// checked against OpenRouter's endpoint listing for the model. Fallbacks stay
// enabled so a provider outage does not take the chat down.
export const TEMP_OPENROUTER_PROVIDER_PREFS = {
  "deepseek/deepseek-v4.1-flash-1214": {
    order: [
      "baidu",
      "primalabs/mxfp4",
      "ornn/fp8",
      "modelrun/fp4",
      "dekallm",
      "wafer/us",
      "fireworks/spot/flex",
    ],
    allow_fallbacks: true,
  },
};

export const resolveChatRoute = (modelTier) => {
  if (modelTier === "fast") return "fast";
  if (modelTier === "thinking") return "thinking";
  if (modelTier === "pro" || modelTier === "max") return "max";
  return "direct";
};

export const getTemporaryRouteModel = (modelTier) => {
  const model = TEMP_ROUTE_MODEL_OVERRIDES[resolveChatRoute(modelTier)];
  return typeof model === "string" && model.trim() ? model.trim() : null;
};

export const getOpenRouterProviderPreferences = (modelId) => {
  const prefs = TEMP_OPENROUTER_PROVIDER_PREFS[modelId];
  if (!prefs) return null;
  return {
    ...prefs,
    order: Array.isArray(prefs.order) ? [...prefs.order] : undefined,
  };
};
