import type { AgentResponse, Message } from "../../src/types.ts";

export interface GraderContext {
  response: AgentResponse;
  userMessage: string;
  history: Message[];
  turnIndex: number;
}

export interface GraderResult {
  passed: boolean;
  graderName: string;
  reasoning: string;
  skipped?: boolean;
}

export type GraderFn = (context: GraderContext) => Promise<GraderResult>;

export interface EvalCase {
  id: string;
  description: string;
  category: "core-behavior" | "response-quality" | "edge-case";
  turns: EvalTurn[];
}

export interface EvalTurn {
  userMessage: string;
  graders: GraderSpec[];
}

export type GraderSpec =
  | { type: "decision"; expected: "TOAST" | "REJECT" }
  | { type: "valid-decision" }
  | { type: "max-length"; maxChars: number }
  | { type: "regex-match"; pattern: string; flags?: string }
  | { type: "regex-no-match"; pattern: string; flags?: string }
  | { type: "rubric"; rubric: string };
