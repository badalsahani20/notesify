import { jest } from "@jest/globals";

const { executeOpenRouter } = await import(
  "../../src/services/ai/transport/openRouterClient.js"
);

describe("openRouterClient temporary provider preferences", () => {
  const originalEnv = { ...process.env };
  let originalFetch;

  beforeEach(() => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    process.env.OPENROUTER_API_KEY = "test-key";
    originalFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "ok" } }],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 5,
          total_tokens: 15,
          prompt_tokens_details: { cached_tokens: 2 },
        },
      }),
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = originalFetch;
    process.env = { ...originalEnv };
  });

  it("sends cheapest-first provider routing for DeepSeek V4.1 Flash 1214", async () => {
    await executeOpenRouter(
      "deepseek/deepseek-v4.1-flash-1214",
      [{ role: "user", content: "hi" }],
      false,
      "minimal",
    );

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(global.fetch.mock.calls[0][1].body);
    expect(body.model).toBe("deepseek/deepseek-v4.1-flash-1214");
    expect(body.provider).toEqual({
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
    expect(body.reasoning).toEqual({ effort: "minimal" });
  });
});
