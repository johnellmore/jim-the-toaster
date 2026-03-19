import { resolve } from "path";
import { invoke } from "../src/agent.ts";
import { Conversation } from "../src/conversation.ts";
import type { AgentConfig, AgentResponse } from "../src/types.ts";
import type { EvalCase, GraderResult } from "./graders/types.ts";
import { resolveGrader } from "./graders/deterministic.ts";
import type { EvalConfig } from "./config.ts";

export interface TrialTurnResult {
  userMessage: string;
  response: AgentResponse;
  graderResults: GraderResult[];
}

export interface TrialResult {
  passed: boolean;
  turns: TrialTurnResult[];
}

export interface CaseResult {
  id: string;
  description: string;
  category: string;
  passRate: number;
  passAtOne: boolean;
  passAtAll: boolean;
  errorCount: number;
  trials: TrialResult[];
}

const SYNTHETIC_ERROR_RESPONSE: AgentResponse = {
  message: "",
  decision: "ERROR",
  raw: "",
};

export async function loadAllCases(casesDir: string): Promise<EvalCase[]> {
  const glob = new Bun.Glob("*.json");
  const cases: EvalCase[] = [];
  for await (const path of glob.scan(casesDir)) {
    const content = await Bun.file(resolve(casesDir, path)).json();
    cases.push(...content);
  }
  return cases;
}

async function runTrial(
  evalCase: EvalCase,
  agentConfig: Partial<AgentConfig>,
  enableModelGraders: boolean,
): Promise<TrialResult> {
  const conversation = new Conversation();
  const turns: TrialTurnResult[] = [];
  let allPassed = true;

  for (let i = 0; i < evalCase.turns.length; i++) {
    const turn = evalCase.turns[i]!;
    let response: AgentResponse;

    try {
      response = await invoke(
        turn.userMessage,
        conversation.getHistory(),
        agentConfig,
      );
    } catch (err) {
      // invoke() threw -- record synthetic ERROR and skip remaining turns
      const errorReasoning = `invoke error: ${err instanceof Error ? err.message : String(err)}`;
      turns.push({
        userMessage: turn.userMessage,
        response: SYNTHETIC_ERROR_RESPONSE,
        graderResults: [
          {
            passed: false,
            graderName: "invoke",
            reasoning: errorReasoning,
          },
        ],
      });
      allPassed = false;
      break;
    }

    // Run graders BEFORE addTurn (history = prior turns only)
    const graderResults: GraderResult[] = [];
    for (const spec of turn.graders) {
      const graderFn = resolveGrader(spec, enableModelGraders);
      const result = await graderFn({
        response,
        userMessage: turn.userMessage,
        history: conversation.getHistory(),
        turnIndex: i,
      });
      graderResults.push(result);
      if (!result.passed && !result.skipped) {
        allPassed = false;
      }
    }

    // Now add to history
    conversation.addTurn(turn.userMessage, response.raw);
    turns.push({ userMessage: turn.userMessage, response, graderResults });
  }

  return { passed: allPassed, turns };
}

export async function runEval(
  cases: EvalCase[],
  config: EvalConfig,
): Promise<CaseResult[]> {
  const results: CaseResult[] = [];

  for (const evalCase of cases) {
    const trials: TrialResult[] = [];

    for (let t = 0; t < config.trials; t++) {
      const trial = await runTrial(
        evalCase,
        config.agentConfig,
        config.enableModelGraders,
      );
      trials.push(trial);
    }

    const passCount = trials.filter((t) => t.passed).length;
    const errorCount = trials.reduce(
      (acc, trial) =>
        acc +
        trial.turns.filter((t) => t.response.decision === "ERROR").length,
      0,
    );

    results.push({
      id: evalCase.id,
      description: evalCase.description,
      category: evalCase.category,
      passRate: passCount / config.trials,
      passAtOne: passCount > 0,
      passAtAll: passCount === config.trials,
      errorCount,
      trials,
    });
  }

  return results;
}
