import { jest } from "@jest/globals";
import { DEFAULT_CHAT_MODEL, DEFAULT_CHAT_MODEL_II } from "../../src/services/ai/config/aiModels.js";
import {
  getOpenRouterProviderPreferences,
  getTemporaryRouteModel,
  resolveChatRoute,
} from "../../src/services/ai/config/tempModelOverrides.js";

const { classifyChatIntent } = await import(
  "../../src/services/ai/router/modelRouter.js"
);

const DEFAULT_CHAT = DEFAULT_CHAT_MODEL || "z-ai/glm-5.3-flash";
const FAST_CHAT = DEFAULT_CHAT_MODEL_II || DEFAULT_CHAT;
const TEMP_MODEL = "deepseek/deepseek-v4.1-flash-1214";

describe("modelRouter", () => {
  beforeEach(() => {
    jest.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("maps model tiers to the temporary direct/fast/thinking/max routes", () => {
    expect(resolveChatRoute(null)).toBe("direct");
    expect(resolveChatRoute("direct")).toBe("direct");
    expect(resolveChatRoute("fast")).toBe("fast");
    expect(resolveChatRoute("thinking")).toBe("thinking");
    expect(resolveChatRoute("pro")).toBe("max");
    expect(resolveChatRoute("max")).toBe("max");
  });

  it("routes ordinary chat through the temporary direct override when set", () => {
    expect(classifyChatIntent(null)).toBe(
      getTemporaryRouteModel(null) || DEFAULT_CHAT,
    );
  });

  it("honours fast tier without image through the temporary override when set", () => {
    expect(classifyChatIntent(null, "fast")).toBe(
      getTemporaryRouteModel("fast") || FAST_CHAT,
    );
  });

  it("honours pro/max tier without image through the temporary max override when set", () => {
    const expected = getTemporaryRouteModel("pro") || DEFAULT_CHAT;

    expect(classifyChatIntent(null, "pro")).toBe(expected);
    expect(classifyChatIntent(null, "max")).toBe(expected);
  });

  it("routes fast tier with an attached image to the vision model", () => {
    expect(classifyChatIntent("data:image/png;base64,abc", "fast")).toBe(
      DEFAULT_CHAT,
    );
  });

  it("honours thinking tier without image through the temporary override when set", () => {
    expect(classifyChatIntent(null, "thinking")).toBe(
      getTemporaryRouteModel("thinking") || FAST_CHAT,
    );
  });

  it("routes thinking tier with an attached image to the vision model", () => {
    expect(classifyChatIntent("data:image/png;base64,abc", "thinking")).toBe(
      DEFAULT_CHAT,
    );
  });

  it("routes an attached image to the default chat model when no tier is passed", () => {
    expect(classifyChatIntent("data:image/png;base64,abc")).toBe(DEFAULT_CHAT);
  });

  it("uses the free Nemotron 3 Ultra model for the temporary routes", () => {
    const nemotronFree = "nvidia/nemotron-3-ultra-550b-a55b:free";
    expect(getTemporaryRouteModel("direct")).toBe(nemotronFree);
    expect(getTemporaryRouteModel("fast")).toBe(nemotronFree);
    expect(getTemporaryRouteModel("thinking")).toBe(nemotronFree);
    expect(getTemporaryRouteModel("max")).toBe(nemotronFree);

    expect(classifyChatIntent(null)).toBe(nemotronFree);
    expect(classifyChatIntent(null, "fast")).toBe(nemotronFree);
    expect(classifyChatIntent(null, "thinking")).toBe(nemotronFree);
    expect(classifyChatIntent(null, "pro")).toBe(nemotronFree);
    expect(classifyChatIntent(null, "max")).toBe(nemotronFree);

    const prefs = getOpenRouterProviderPreferences(TEMP_MODEL);
    expect(prefs).toMatchObject({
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
    });
  });
});
