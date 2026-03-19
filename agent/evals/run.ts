import { buildConfig } from "./config.ts";
import { loadAllCases, runEval } from "./runner.ts";
import { printReport, writeJsonResults } from "./report.ts";

const config = buildConfig();

// Startup validation
if (config.enableModelGraders && !process.env.OPENAI_API_KEY) {
  console.error(
    "Error: OPENAI_API_KEY is required when model graders are enabled.\n" +
      "Set OPENAI_API_KEY or run with EVAL_SKIP_MODEL_GRADERS=1 to disable model-based grading.",
  );
  process.exit(1);
}

const cases = await loadAllCases(config.casesDir);
console.log(`Loaded ${cases.length} eval cases. Running ${config.trials} trial(s) each...`);

const results = await runEval(cases, config);
printReport(results, config);

const jsonPath = await writeJsonResults(results, config);
console.log(`Results written to ${jsonPath}`);

const allPassed = results.every((r) => r.passAtOne);
process.exit(allPassed ? 0 : 1);
