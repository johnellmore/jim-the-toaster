import { describe, expect, test } from "bun:test";
import { parseResponse } from "./agent.ts";

describe("parseResponse", () => {
  test("clean TOAST on last line", () => {
    const result = parseResponse("Fine, I'll do it.\nTOAST");
    expect(result.decision).toBe("TOAST");
    expect(result.message).toBe("Fine, I'll do it.");
  });

  test("clean REJECT on last line", () => {
    const result = parseResponse("Go away.\nREJECT");
    expect(result.decision).toBe("REJECT");
    expect(result.message).toBe("Go away.");
  });

  test("mixed case", () => {
    const result = parseResponse("Whatever.\ntoast");
    expect(result.decision).toBe("TOAST");
    expect(result.message).toBe("Whatever.");
  });

  test("trailing punctuation on keyword", () => {
    const result = parseResponse("No thanks.\nREJECT.");
    expect(result.decision).toBe("REJECT");
    expect(result.message).toBe("No thanks.");
  });

  test("trailing exclamation on keyword", () => {
    const result = parseResponse("Ugh, fine.\nTOAST!");
    expect(result.decision).toBe("TOAST");
    expect(result.message).toBe("Ugh, fine.");
  });

  test("whitespace around keyword", () => {
    const result = parseResponse("Sure.\n  TOAST  ");
    expect(result.decision).toBe("TOAST");
    expect(result.message).toBe("Sure.");
  });

  test("missing keyword returns ERROR", () => {
    const result = parseResponse("I don't understand what you want.");
    expect(result.decision).toBe("ERROR");
    expect(result.message).toBe("I don't understand what you want.");
  });

  test("empty string returns ERROR", () => {
    const result = parseResponse("");
    expect(result.decision).toBe("ERROR");
  });

  test("keyword mid-sentence should NOT match", () => {
    const result = parseResponse("I would never toast anything for you.");
    expect(result.decision).toBe("ERROR");
  });

  test("keyword mid-sentence with REJECT should NOT match", () => {
    const result = parseResponse("I reject your premise entirely.");
    expect(result.decision).toBe("ERROR");
  });

  test("both keywords present - bottom-most wins", () => {
    const result = parseResponse("You want me to TOAST? No way.\nREJECT");
    expect(result.decision).toBe("REJECT");
    expect(result.message).toBe("You want me to TOAST? No way.");
  });

  test("keyword only (no message)", () => {
    const result = parseResponse("TOAST");
    expect(result.decision).toBe("TOAST");
    expect(result.message).toBe("");
  });

  test("multi-line message with keyword at end", () => {
    const result = parseResponse("Well, well, well.\nLook who's back.\nFine.\nTOAST");
    expect(result.decision).toBe("TOAST");
    expect(result.message).toBe("Well, well, well.\nLook who's back.\nFine.");
  });
});
