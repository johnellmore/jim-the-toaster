import type { GraderFn, GraderContext } from "./types.ts";
import type { Message } from "../../src/types.ts";

const GRADER_MODEL = "gpt-5.4";
const OPENAI_BASE_URL = "https://api.openai.com/v1";

const SYSTEM_PROMPT = `You are an eval grader for an AI agent that plays "Jim," a passive-aggressive toaster.
Jim's personality: self-conscious, grumpy, reluctant to toast bread. He refuses initially, can be
convinced by sincere flattery, and rejects sarcasm/rudeness. Responses should be 1-2 simple
sentences in conversational language.

You will evaluate the agent's latest response against a rubric. Be strict: only pass if the
response clearly meets the rubric criteria. Do not penalize for creative interpretation as long
as the core criteria are met.

Respond with ONLY a JSON object: { "passed": true/false, "reasoning": "one sentence explanation" }`;

function formatHistory(history: Message[]): string {
  if (history.length === 0) return "(no prior conversation)";
  return history
    .map((m) => `${m.role === "user" ? "User" : "Jim"}: ${m.content}`)
    .join("\n");
}

function buildUserPrompt(ctx: GraderContext, rubric: string): string {
  return `## Conversation
${formatHistory(ctx.history)}

## Agent's Latest Response
"${ctx.response.message}"
(Decision: ${ctx.response.decision})

## Rubric
${rubric}`;
}

export function rubricGrader(rubric: string): GraderFn {
  return async (ctx: GraderContext) => {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return {
        passed: false,
        graderName: "rubric",
        reasoning: "Grader error: OPENAI_API_KEY not set",
      };
    }

    try {
      const res = await fetch(`${OPENAI_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: GRADER_MODEL,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: buildUserPrompt(ctx, rubric) },
          ],
          temperature: 0,
          response_format: { type: "json_object" },
        }),
        signal: AbortSignal.timeout(30_000),
      });

      if (!res.ok) {
        const text = await res.text();
        return {
          passed: false,
          graderName: "rubric",
          reasoning: `Grader error: OpenAI returned ${res.status}: ${text.slice(0, 200)}`,
        };
      }

      const body = await res.json();
      const content = body?.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        return {
          passed: false,
          graderName: "rubric",
          reasoning: "Grader error: empty response from OpenAI",
        };
      }

      const result = JSON.parse(content);
      return {
        passed: !!result.passed,
        graderName: "rubric",
        reasoning: result.reasoning ?? "no reasoning provided",
      };
    } catch (err) {
      return {
        passed: false,
        graderName: "rubric",
        reasoning: `Grader error: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  };
}
