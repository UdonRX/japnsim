export type ConversationTurn = { role: "user" | "assistant"; content: string; };
export type RecoveryFile = { path: string; content: string; reason: string };

export function isContextOverflowError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /ContextWindowSizeExceededError|prompt tokens exceed context window|context window.*exceed|maximum context length|too many tokens|input is too long/i.test(message);
}

export function estimateTokens(text: string): number {
  // Conservative fallback for mixed Japanese/English when a tokenizer is unavailable.
  return Math.ceil(text.length / 3.2);
}

export function summarizeConversation(history: ConversationTurn[], maxChars = 900): string {
  if (!history.length) return "過去の会話履歴なし";
  const older = history.slice(0, -4);
  const recent = history.slice(-4);
  const bullets: string[] = [];
  if (older.length) {
    const userRequests = older.filter(x => x.role === "user").slice(-6);
    bullets.push("過去の主な依頼: " + userRequests.map(x => x.content.replace(/\s+/g, " ").slice(0, 110)).join(" / "));
    const assistantNotes = older.filter(x => x.role === "assistant").slice(-3);
    if (assistantNotes.length) bullets.push("過去の決定・結果: " + assistantNotes.map(x => x.content.replace(/\s+/g, " ").slice(0, 90)).join(" / "));
  }
  if (recent.length) bullets.push("直近の会話:\n" + recent.map(x => (x.role === "user" ? "ユーザー: " : "AI: ") + x.content.replace(/\s+/g, " ").slice(0, 180)).join("\n"));
  const result = bullets.join("\n");
  return result.length > maxChars ? result.slice(0, maxChars - 1) + "…" : result;
}

export function selectRelevantFiles(files: RecoveryFile[], request: string, maxFiles = 3, maxCharsPerFile = 1400): RecoveryFile[] {
  const candidates = files.filter(f => !f.path.startsWith("design/") && !f.path.startsWith("meta/"));
  if (!candidates.length) return [];
  const terms = Array.from(new Set((request.toLowerCase().match(/[a-z0-9_./-]{2,}|[\u3040-\u30ff\u3400-\u9fff]{2,}/g) ?? []).filter(x => x.length > 1)));
  const ranked = candidates.map((file, index) => {
    const haystack = (file.path + "\n" + file.content).toLowerCase();
    const score = terms.reduce((sum, term) => sum + (haystack.includes(term) ? (file.path.toLowerCase().includes(term) ? 5 : 1) : 0), 0);
    return { file, score, index };
  }).sort((a, b) => b.score - a.score || a.index - b.index);
  return ranked.slice(0, maxFiles).map(({ file }) => ({ ...file, content: file.content.slice(0, maxCharsPerFile) }));
}
