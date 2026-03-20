import { resolve } from "path";
import type { AgentConfig } from "../src/types.ts";

export interface EvalConfig {
  trials: number;
  agentConfig: Partial<AgentConfig>;
  casesDir: string;
  enableModelGraders: boolean;
}

export function buildConfig(): EvalConfig {
  return {
    trials: parseInt(process.env.EVAL_TRIALS ?? "3", 10),
    agentConfig: {
      ...(process.env.OLLAMA_TEMPERATURE ? {} : { temperature: 0.4 }),
      timeout: 120_000,
    },
    casesDir: resolve(import.meta.dir, "cases"),
    enableModelGraders: process.env.EVAL_SKIP_MODEL_GRADERS !== "1",
  };
}
