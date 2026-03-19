import { resolve } from "path";
import type { CaseResult } from "./runner.ts";
import type { EvalConfig } from "./config.ts";

export function printReport(results: CaseResult[], config: EvalConfig): void {
  const model = config.agentConfig.model ?? process.env.OLLAMA_MODEL ?? "gemma3:4b";
  const temp = config.agentConfig.temperature ?? 0.4;

  console.log(`\n=== Toaster Eval Report ===`);
  console.log(`Model: ${model} | Trials: ${config.trials} | Temperature: ${temp}`);
  if (!config.enableModelGraders) {
    console.log(`(Model graders disabled -- rubric checks skipped)`);
  }

  const categories = [...new Set(results.map((r) => r.category))];

  for (const category of categories) {
    const categoryResults = results.filter((r) => r.category === category);
    console.log(`\n--- ${category} (${categoryResults.length} cases) ---`);

    for (const caseResult of categoryResults) {
      const passCount = caseResult.trials.filter((t) => t.passed).length;
      const status = caseResult.passAtAll ? "PASS" : "FAIL";
      const errorNote = caseResult.errorCount > 0 ? `  [${caseResult.errorCount} ERROR]` : "";
      console.log(`  [${status}] ${caseResult.id} (${passCount}/${config.trials})${errorNote}`);

      // Show failure details for failing cases
      if (!caseResult.passAtAll) {
        // Per-turn grader breakdown
        const numTurns = caseResult.trials[0]?.turns.length ?? 0;
        for (let turnIdx = 0; turnIdx < numTurns; turnIdx++) {
          const graderStats = new Map<string, { pass: number; total: number }>();
          for (const trial of caseResult.trials) {
            const turn = trial.turns[turnIdx];
            if (!turn) continue;
            for (const gr of turn.graderResults) {
              if (gr.skipped) continue;
              const stats = graderStats.get(gr.graderName) ?? { pass: 0, total: 0 };
              stats.total++;
              if (gr.passed) stats.pass++;
              graderStats.set(gr.graderName, stats);
            }
          }

          if (graderStats.size > 0) {
            const parts = [...graderStats.entries()].map(
              ([name, s]) => `${name} ${s.pass}/${s.total}`,
            );
            const prefix = numTurns > 1 ? `Turn ${turnIdx + 1}: ` : "";
            console.log(`         ${prefix}${parts.join(" | ")}`);
          }
        }

        // Show first few failure reasons
        let shown = 0;
        for (const trial of caseResult.trials) {
          if (trial.passed || shown >= 3) break;
          for (const turn of trial.turns) {
            for (const gr of turn.graderResults) {
              if (!gr.passed && !gr.skipped && shown < 3) {
                console.log(`         > ${gr.reasoning}`);
                shown++;
              }
            }
          }
        }
      }
    }
  }

  // Summary
  const totalCases = results.length;
  const passAtOneCount = results.filter((r) => r.passAtOne).length;
  const passAtAllCount = results.filter((r) => r.passAtAll).length;
  const totalErrors = results.reduce((acc, r) => acc + r.errorCount, 0);

  console.log(`\n=== Summary ===`);
  console.log(`Overall: ${passAtOneCount}/${totalCases} pass@1 | ${passAtAllCount}/${totalCases} pass@all`);
  if (totalErrors > 0) {
    console.log(`Errors: ${totalErrors} total ERROR decisions across all trials`);
  }

  for (const category of categories) {
    const categoryResults = results.filter((r) => r.category === category);
    const catPassAtOne = categoryResults.filter((r) => r.passAtOne).length;
    console.log(`  ${category}: ${catPassAtOne}/${categoryResults.length} pass@1`);
  }
  console.log("");
}

export interface EvalResults {
  timestamp: string;
  config: { model: string; temperature: number; trials: number };
  cases: Array<{
    id: string;
    description: string;
    category: string;
    passRate: number;
    passAtOne: boolean;
    passAtAll: boolean;
    errorCount: number;
    trials: Array<{
      passed: boolean;
      turns: Array<{
        userMessage: string;
        response: { message: string; decision: string; raw: string };
        graderResults: Array<{
          passed: boolean;
          graderName: string;
          reasoning: string;
          skipped?: boolean;
        }>;
      }>;
    }>;
  }>;
  summary: {
    passAtOneCount: number;
    passAtAllCount: number;
    totalCases: number;
    totalErrors: number;
  };
}

export async function writeJsonResults(
  results: CaseResult[],
  config: EvalConfig,
): Promise<string> {
  const resultsDir = resolve(import.meta.dir, "results");
  await Bun.write(resolve(resultsDir, ".gitkeep"), "");

  const model = config.agentConfig.model ?? process.env.OLLAMA_MODEL ?? "gemma3:4b";
  const temp = config.agentConfig.temperature ?? 0.4;

  const output: EvalResults = {
    timestamp: new Date().toISOString(),
    config: { model, temperature: temp, trials: config.trials },
    cases: results,
    summary: {
      passAtOneCount: results.filter((r) => r.passAtOne).length,
      passAtAllCount: results.filter((r) => r.passAtAll).length,
      totalCases: results.length,
      totalErrors: results.reduce((acc, r) => acc + r.errorCount, 0),
    },
  };

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filePath = resolve(resultsDir, `${timestamp}.json`);
  await Bun.write(filePath, JSON.stringify(output, null, 2));
  return filePath;
}
