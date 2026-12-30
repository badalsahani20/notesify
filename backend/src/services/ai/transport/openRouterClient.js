import { getOpenRouterApiKey } from "../config/aiModels.js";
import { getOpenRouterProviderPreferences } from "../config/tempModelOverrides.js";

export const executeOpenRouter = async (
  modelId,
  messages,
  stream = false,
  includeReasoning = null,
  maxTokens = 5000,
  tools = null,
  maxToolCalls = null,
  reasoningMaxTokens = 1500,
  onUsage = null
) => {
  const apiKey = getOpenRouterApiKey();

  if (!apiKey) throw new Error("No OpenRouter API Key found");


  const isGlm = modelId.toLowerCase().includes("glm");
  const isDeepseek = modelId.toLowerCase().includes("deepseek");
  const isTencentBinaryReasoning = modelId === "tencent/hy4.1-flash";

  const bodyPayload = {
    model: modelId,
    messages: messages,
    stream: stream,
    max_tokens: maxTokens,
    cache_control: { type: "ephemeral" },
  };
  
  if (stream) {
    bodyPayload.stream_options = { include_usage: true };
  }

  const temporaryProviderPrefs = getOpenRouterProviderPreferences(modelId);

  if (temporaryProviderPrefs) {
    bodyPayload.provider = temporaryProviderPrefs;
  } else if (isGlm) {
    bodyPayload.provider = {
      order: [
        "relace",
        "wafer/us",
        "wafer/nvfp4",
        "open-inference/fp4",
        "gmicloud/fp8",
      ],
      allow_fallbacks: true,
    };
  } else if (isDeepseek) {
    // Cheapest healthy OpenRouter endpoints first by prompt, then completion
    // price. Sail Research stays late as a fallback for its tiny cache-read
    // price.
    bodyPayload.provider = {
      order: [
        "wafer/us",
        "ambient/fp4",
        "cohere/fp8",
        "primalabs",
        "pearl-research/fp4",
        "modelrun/fp4",
        "hyperbolic/fp8",
        "fireworks/spot/flex",
        "sail-research/fp4/us",
        "sail-research/fp4",
      ],
      allow_fallbacks: true,
    };
  }

  let reasoningEffort = null;
  if (typeof includeReasoning === "string") {
    reasoningEffort = includeReasoning.toLowerCase();
  } else if (includeReasoning && typeof includeReasoning === "object" && includeReasoning.effort) {
    reasoningEffort = includeReasoning.effort.toLowerCase();
  }

  const isReasoningMandatory = modelId === "z-ai/glm-5.3-flash";

  if (isTencentBinaryReasoning) {
    // Tencent Hy4.1 Flash only supports reasoning ON ("high") or OFF ("none").
    const disableReasoning =
      includeReasoning === false ||
      reasoningEffort === "none" ||
      reasoningEffort === "minimal" ||
      reasoningEffort === "low";

    if (disableReasoning) {
      bodyPayload.include_reasoning = false;
      bodyPayload.reasoning = { effort: "none" };
    } else {
      bodyPayload.include_reasoning = true;
      bodyPayload.reasoning = { effort: "high" };
    }
  } else if (includeReasoning === false || reasoningEffort === "none") {
    if (isReasoningMandatory) {
      // Reasoning-mandatory endpoints reject effort: "none" with 400; clamp to minimal
      bodyPayload.include_reasoning = true;
      bodyPayload.reasoning = { effort: "minimal" };
    } else {
      // Explicitly disable reasoning (e.g. for grammar checking or fast deterministic tasks)
      bodyPayload.include_reasoning = false;
      bodyPayload.reasoning = { effort: "none" };
    }
  } else if (reasoningEffort) {
    // OpenRouter standardized effort levels: "minimal" | "low" | "medium" | "high" | "max"
    bodyPayload.include_reasoning = true;
    bodyPayload.reasoning = { effort: reasoningEffort };
  } else {
    // Native adaptive reasoning: allow the model to scale its own thinking tokens
    // up to a safe token ceiling without forcing artificial effort levels.
    bodyPayload.include_reasoning = true;
    bodyPayload.reasoning = { max_tokens: reasoningMaxTokens };
  }

  if (tools) {
    bodyPayload.tools = tools;
  }

  if (maxToolCalls !== null && maxToolCalls !== undefined) {
    bodyPayload.max_tool_calls = maxToolCalls;
  }

  console.log(
    `🤖 [OpenRouter] Executing model: "${modelId}" | Stream: ${stream} | Reasoning: ${JSON.stringify(bodyPayload.reasoning || false)} | Tools: ${tools?.map(t => t.type || t.function?.name).join(", ") || "none"} | MaxToolCalls: ${maxToolCalls ?? "default"}`
  );

  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": process.env.SITE_URL || process.env.BACKEND_URL || "https://notesify.in",
        "X-Title": process.env.SITE_NAME || "Notesify AI Assistant",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(bodyPayload),
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    console.warn(`❌ [OpenRouter] Model "${modelId}" returned ${response.status}:`, JSON.stringify(errorData));
    throw new Error(
      `OpenRouter returned ${response.status}: ${JSON.stringify(errorData)}`
    );
  }

  if (stream) {
    console.log(`✅ [OpenRouter] Stream connected successfully for model: "${modelId}"`);
    return response.body;
  }

  // background tasks (generating a title, summarizing past history, generating tags).
  const data = await response.json();
  const choice = data.choices?.[0];
  const content = choice?.message?.content;

  if (data.error) {
    console.warn(`❌ [OpenRouter] Model "${modelId}" error:`, data.error);
    throw new Error(
      `OpenRouter model error: ${data.error.message ?? JSON.stringify(data.error)}`
    );
  }

  if (!content) throw new Error(`OpenRouter (${modelId}) returned no content`);

  if (
    typeof content === "string" &&
    content.startsWith("Error") &&
    content.includes("model output error")
  ) {
    console.warn(`❌ [OpenRouter] Model "${modelId}" output error string detected`);
    throw new Error(
      `Model output error (${modelId}): ${content.slice(0, 300)}`
    );
  }

  let usage = null;
  if (data?.usage) {
    const cachedTokens = data.usage.prompt_tokens_details?.cached_tokens ?? 0;
    const promptTokens = data.usage.prompt_tokens || 0;
    const completionTokens = data.usage.completion_tokens || 0;
    usage = {
      promptTokens,
      completionTokens,
      totalTokens: data.usage.total_tokens || promptTokens + completionTokens,
      cachedTokens,
    };
    console.log(
      `📊 [OpenRouter Usage] Prompt tokens: ${promptTokens} (Cached: ${cachedTokens}), Completion tokens: ${completionTokens}`
    );
  }

  if (typeof onUsage === "function") {
    onUsage({ model: modelId, provider: "openrouter", usage });
  }

  console.log(`✅ [OpenRouter] Successfully generated response via model: "${modelId}"`);
  return content;
};
