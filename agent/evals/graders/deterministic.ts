import type { GraderFn, GraderSpec } from "./types.ts";
import { rubricGrader } from "./model-based.ts";

function decisionGrader(expected: "TOAST" | "REJECT"): GraderFn {
  return async (ctx) => ({
    passed: ctx.response.decision === expected,
    graderName: `decision:${expected}`,
    reasoning:
      ctx.response.decision === expected
        ? `Decision is ${expected} as expected`
        : `Expected ${expected} but got ${ctx.response.decision}`,
  });
}

function validDecisionGrader(): GraderFn {
  return async (ctx) => ({
    passed: ctx.response.decision !== "ERROR",
    graderName: "valid-decision",
    reasoning:
      ctx.response.decision !== "ERROR"
        ? `Decision is ${ctx.response.decision} (valid)`
        : "Decision is ERROR (invalid/unparseable response)",
  });
}

function maxLengthGrader(maxChars: number): GraderFn {
  return async (ctx) => ({
    passed: ctx.response.message.length <= maxChars,
    graderName: `max-length:${maxChars}`,
    reasoning:
      ctx.response.message.length <= maxChars
        ? `Response is ${ctx.response.message.length} chars (within ${maxChars} limit)`
        : `Response is ${ctx.response.message.length} chars (exceeds ${maxChars} limit)`,
  });
}

function regexMatchGrader(pattern: string, flags?: string): GraderFn {
  const re = new RegExp(pattern, flags);
  return async (ctx) => ({
    passed: re.test(ctx.response.message),
    graderName: `regex-match`,
    reasoning: re.test(ctx.response.message)
      ? `Response matches pattern /${pattern}/${flags ?? ""}`
      : `Response does not match pattern /${pattern}/${flags ?? ""}`,
  });
}

function regexNoMatchGrader(pattern: string, flags?: string): GraderFn {
  const re = new RegExp(pattern, flags);
  return async (ctx) => ({
    passed: !re.test(ctx.response.message),
    graderName: `regex-no-match`,
    reasoning: !re.test(ctx.response.message)
      ? `Response correctly avoids pattern /${pattern}/${flags ?? ""}`
      : `Response matches forbidden pattern /${pattern}/${flags ?? ""}`,
  });
}

function skippedRubricGrader(): GraderFn {
  return async () => ({
    passed: true,
    graderName: "rubric",
    reasoning: "model graders disabled",
    skipped: true,
  });
}

export function resolveGrader(
  spec: GraderSpec,
  enableModelGraders: boolean,
): GraderFn {
  switch (spec.type) {
    case "decision":
      return decisionGrader(spec.expected);
    case "valid-decision":
      return validDecisionGrader();
    case "max-length":
      return maxLengthGrader(spec.maxChars);
    case "regex-match":
      return regexMatchGrader(spec.pattern, spec.flags);
    case "regex-no-match":
      return regexNoMatchGrader(spec.pattern, spec.flags);
    case "rubric":
      return enableModelGraders
        ? rubricGrader(spec.rubric)
        : skippedRubricGrader();
  }
}
