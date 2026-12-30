import { describe, expect, it } from "vitest";
import { estimateTokens, isContextOverflowError, selectRelevantFiles, summarizeConversation } from "./recovery";

describe("automatic AI recovery helpers", () => {
  it("detects context window overflow errors", () => {
    expect(isContextOverflowError(new Error("ContextWindowSizeExceededError: prompt tokens exceed context window size"))).toBe(true);
    expect(isContextOverflowError(new Error("WebGPU device lost"))).toBe(false);
  });
  it("summarizes older conversation and keeps recent turns", () => {
    const history = [
      { role: "user" as const, content: "住民AIを実装する" },
      { role: "assistant" as const, content: "住民データ構造を設計する" },
      { role: "user" as const, content: "道路の経路探索を追加する" },
      { role: "assistant" as const, content: "A*を使う" },
      { role: "user" as const, content: "最新の依頼" }
    ];
    const summary = summarizeConversation(history, 500);
    expect(summary).toContain("最新の依頼");
    expect(summary).toContain("過去の主な依頼");
  });
  it("selects files relevant to the current request and excludes metadata/design", () => {
    const files = [
      { path: "src/residents.ts", content: "resident schedule", reason: "" },
      { path: "src/roads.ts", content: "road pathfinding", reason: "" },
      { path: "design/spec.md", content: "resident", reason: "" },
      { path: "meta/conversation.json", content: "resident", reason: "" }
    ];
    const selected = selectRelevantFiles(files, "resident schedule", 2, 100);
    expect(selected.map(x => x.path)).toContain("src/residents.ts");
    expect(selected.some(x => x.path.startsWith("design/") || x.path.startsWith("meta/"))).toBe(false);
  });
  it("estimates tokens conservatively", () => {
    expect(estimateTokens("a".repeat(320))).toBe(100);
  });
});
