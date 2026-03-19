import { resolve } from "path";
import type { Message, AgentResponse, AgentConfig } from "./types.ts";

const defaults: AgentConfig = {
  baseUrl: process.env.OLLAMA_BASE_URL ?? "http://localhost:11434/v1",
  model: process.env.OLLAMA_MODEL ?? "gemma3:4b",
  promptPath: resolve(import.meta.dir, "..", "PROMPT.md"),
  temperature: parseFloat(process.env.OLLAMA_TEMPERATURE ?? "0.7"),
  timeout: parseInt(process.env.OLLAMA_TIMEOUT ?? "30000", 10),
};

let cachedPrompt: string | null = null;

async function loadPrompt(promptPath: string): Promise<string> {
  if (cachedPrompt !== null) return cachedPrompt;
  cachedPrompt = await Bun.file(promptPath).text();
  return cachedPrompt;
}

export function parseResponse(raw: string): {
  message: string;
  decision: "TOAST" | "REJECT" | "ERROR";
} {
  const trimmed = raw.trim();
  const lines = trimmed.split("\n");

  // Scan bottom-up for a line that is exactly TOAST or REJECT
  // (case-insensitive, strip trailing punctuation)
  for (let i = lines.length - 1; i >= 0; i--) {
    const cleaned = lines[i]!.trim().replace(/[.!?]+$/, "").toUpperCase();
    if (cleaned === "TOAST" || cleaned === "REJECT") {
      return {
        message: lines.slice(0, i).join("\n").trim(),
        decision: cleaned,
      };
    }
  }

  return { message: trimmed, decision: "ERROR" };
}

export async function invoke(
  userMessage: string,
  history: Message[] = [],
  config?: Partial<AgentConfig>,
): Promise<AgentResponse> {
  const cfg = { ...defaults, ...config };
  const systemPrompt = await loadPrompt(cfg.promptPath);

  const messages: Message[] = [
    { role: "system", content: systemPrompt },
    ...history,
    { role: "user", content: userMessage },
  ];

  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      temperature: cfg.temperature,
      stream: false,
    }),
    signal: AbortSignal.timeout(cfg.timeout),
  });

  if (!res.ok) {
    throw new Error(
      `Ollama returned ${res.status}: ${await res.text()}`,
    );
  }

  let body: any;
  try {
    body = await res.json();
  } catch {
    throw new Error("Ollama returned malformed JSON");
  }

  const content = body?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.length === 0) {
    throw new Error(
      "Ollama returned empty or missing content in response",
    );
  }

  const parsed = parseResponse(content);
  return { ...parsed, raw: content };
}
