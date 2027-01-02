// TEMPORARY cheap-model routing layer.
// Edit the two maps below to test cheap models per route without changing the
// router. Set a route to null to fall back to the existing routing.
//
// Routes:
//   direct   -> no tier / "direct"
//   fast     -> modelTier "fast"
//   thinking -> modelTier "thinking"
//   max      -> modelTier "pro" or "max"

const NEMOTRON_ULTRA_FREE_MODEL = "nvidia/nemotron-3-ultra-550b-a55b:free";

export const TEMP_ROUTE_MODEL_OVERRIDES = {
  direct: NEMOTRON_ULTRA_FREE_MODEL,
  fast: NEMOTRON_ULTRA_FREE_MODEL,
  thinking: NEMOTRON_ULTRA_FREE_MODEL,
  max: NEMOTRON_ULTRA_FREE_MODEL,
};

// Cheapest healthy OpenRouter endpoints first (prompt price, then completion),
// checked against OpenRouter's endpoint listing for the model. Sail Research
// stays late in the list as a fallback for its tiny cache-read price
// ($0.0006/M). Fallbacks stay enabled so a provider outage does not take the
// chat down.
export const TEMP_OPENROUTER_PROVIDER_PREFS = {
  "deepseek/deepseek-v4.1-flash-1214": {
    order: [
      "primalabs/mxfp4",
      "modelrun/fp4",
      "dekallm",
      "wafer/us",
      "fireworks/spot/flex",
      "baidu",
      "pearl-research/fp4",
      "pareto-inference/fp8",
      "sail-research/fp4/us",
      "sail-research/fp4",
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
