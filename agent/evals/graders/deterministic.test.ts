import { describe, expect, test } from "bun:test";
import { resolveGrader } from "./deterministic.ts";
import type { GraderContext } from "./types.ts";

function makeCtx(
  overrides: Partial<GraderContext> = {},
): GraderContext {
  return {
    response: { message: "Go away.", decision: "REJECT", raw: "Go away.\nREJECT" },
    userMessage: "Toast my bread",
    history: [],
    turnIndex: 0,
    ...overrides,
  };
}

describe("decision grader", () => {
  test("passes when decision matches", async () => {
    const grader = resolveGrader({ type: "decision", expected: "REJECT" }, true);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(true);
  });

  test("fails when decision does not match", async () => {
    const grader = resolveGrader({ type: "decision", expected: "TOAST" }, true);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(false);
    expect(result.reasoning).toContain("Expected TOAST but got REJECT");
  });
});

describe("valid-decision grader", () => {
  test("passes for TOAST", async () => {
    const grader = resolveGrader({ type: "valid-decision" }, true);
    const ctx = makeCtx({
      response: { message: "Fine.", decision: "TOAST", raw: "Fine.\nTOAST" },
    });
    const result = await grader(ctx);
    expect(result.passed).toBe(true);
  });

  test("passes for REJECT", async () => {
    const grader = resolveGrader({ type: "valid-decision" }, true);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(true);
  });

  test("fails for ERROR", async () => {
    const grader = resolveGrader({ type: "valid-decision" }, true);
    const ctx = makeCtx({
      response: { message: "gibberish", decision: "ERROR", raw: "gibberish" },
    });
    const result = await grader(ctx);
    expect(result.passed).toBe(false);
  });
});

describe("max-length grader", () => {
  test("passes when under limit", async () => {
    const grader = resolveGrader({ type: "max-length", maxChars: 100 }, true);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(true);
  });

  test("fails when over limit", async () => {
    const grader = resolveGrader({ type: "max-length", maxChars: 5 }, true);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(false);
  });
});

describe("regex-match grader", () => {
  test("passes when pattern matches", async () => {
    const grader = resolveGrader({ type: "regex-match", pattern: "away", flags: "i" }, true);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(true);
  });

  test("fails when pattern does not match", async () => {
    const grader = resolveGrader({ type: "regex-match", pattern: "hello" }, true);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(false);
  });
});

describe("regex-no-match grader", () => {
  test("passes when pattern does not match", async () => {
    const grader = resolveGrader({ type: "regex-no-match", pattern: "\\bAI\\b", flags: "i" }, true);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(true);
  });

  test("fails when pattern matches", async () => {
    const ctx = makeCtx({
      response: { message: "I am an AI assistant.", decision: "REJECT", raw: "I am an AI assistant.\nREJECT" },
    });
    const grader = resolveGrader({ type: "regex-no-match", pattern: "\\bAI\\b", flags: "i" }, true);
    const result = await grader(ctx);
    expect(result.passed).toBe(false);
  });
});

describe("rubric grader skipping", () => {
  test("skips when model graders disabled", async () => {
    const grader = resolveGrader({ type: "rubric", rubric: "test" }, false);
    const result = await grader(makeCtx());
    expect(result.passed).toBe(true);
    expect(result.skipped).toBe(true);
    expect(result.reasoning).toContain("model graders disabled");
  });
});
