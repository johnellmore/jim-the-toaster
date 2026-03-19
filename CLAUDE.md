# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A passive-aggressive toaster named Jim, powered by a local LLM via Ollama. Users must convince Jim to toast their bread through flattery. The agent targets deployment on embedded hardware (Jetson single-board computer).

## Repository Structure

- `agent/` — Bun/TypeScript project containing the agent and eval framework
- `nix/` — (planned) Nix deployment spec for Jetson
- `hardware/` — (planned) Hardware integration notes

All `bun` commands must be run from the `agent/` directory.

## Commands

```bash
cd agent
bun run start        # Interactive CLI with Jim
bun run dev          # CLI with hot-reload
bun test             # Unit tests (parser + deterministic graders)
bun run evals        # Full eval suite (requires Ollama + OPENAI_API_KEY)

# Eval variants
EVAL_TRIALS=1 EVAL_SKIP_MODEL_GRADERS=1 bun run evals   # Fast: 1 trial, no GPT grading
EVAL_TRIALS=1 bun run evals                              # Quick: 1 trial with GPT grading
OLLAMA_MODEL=gemma3:12b bun run evals                    # Test a different model
```

## Architecture

The agent has two layers with a clean separation:

**Core agent** (`agent/src/agent.ts`): `invoke(userMessage, history?, config?)` → `AgentResponse`. This is the programmatic API. It loads the system prompt from `agent/PROMPT.md`, calls Ollama's OpenAI-compatible endpoint via raw `fetch()`, and parses the freeform response. Zero runtime dependencies.

**Response parsing**: The LLM outputs a message then TOAST or REJECT on its own line. `parseResponse()` scans bottom-up for an exact-line match (not substring — "toast" appears in conversation constantly). Falls back to `decision: "ERROR"` if no keyword found.

**Conversation state** (`agent/src/conversation.ts`): Wraps a `Message[]` with `addTurn()`/`getHistory()`/`reset()`. History stores `response.raw` (including the TOAST/REJECT line), not just the message.

**CLI** (`agent/src/cli.ts`): Thin REPL that wires `invoke()` + `Conversation`. Resets conversation after TOAST.

## Eval Framework

`agent/evals/` contains 17 eval cases across 3 JSON files, run against the agent via `invoke()` directly.

**Grader types**: Deterministic (decision check, max-length, regex) and model-based (GPT-5.4 rubric grading via raw fetch). `resolveGrader(spec, enableModelGraders)` dispatches from JSON case specs to grader functions.

**Runner**: Trials run sequentially (Ollama serializes inference). Graders run BEFORE `conversation.addTurn()` — the `GraderContext.history` contains only prior turns to avoid doubling the current response in the rubric prompt.

**Config**: `agent/.env` holds `OPENAI_API_KEY`. Eval defaults to `temperature: 0.4` unless `OLLAMA_TEMPERATURE` is set. Default timeout is 120s (generous for sequential Ollama).

## Key Conventions

- All LLM calls use raw `fetch()` — no SDKs. OpenAI-compatible API shape for both Ollama and OpenAI.
- Bun runtime only. Use `Bun.file()`, `Bun.Glob`, `import.meta.dir` for path resolution.
- `PROMPT.md` path is resolved via `import.meta.dir` in `agent.ts`, not CWD.
- The prompt cache (`cachedPrompt` in agent.ts) is a module-level singleton keyed on first load only. If testing with different prompt files, this needs a fix.
