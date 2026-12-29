// Set up SSE headers and fire the keep-alive comment with continuous heartbeat
export const openSseConnection = (res, activeSessionId) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Expose-Headers", "X-Session-Id");
  if (activeSessionId) {
    res.setHeader("X-Session-Id", activeSessionId.toString());
  }
  res.write(": keep-alive\n\n");

  const keepAliveTimer = setInterval(() => {
    if (res.writableEnded || res.destroyed) {
      clearInterval(keepAliveTimer);
      return;
    }
    try {
      res.write(": keep-alive\n\n");
    } catch {
      clearInterval(keepAliveTimer);
    }
  }, 4000);

  res.on("close", () => clearInterval(keepAliveTimer));
  res.on("finish", () => clearInterval(keepAliveTimer));
};

export const writeSseError = (res, message = "AI service unavailable") => {
  if (res.writableEnded || res.destroyed) return;

  try {
    res.write(`data: ${JSON.stringify({ type: "error", message })}\n\n`);
  } catch (writeError) {
    console.error("❌ Failed to write SSE error:", writeError.message);
  }
};
