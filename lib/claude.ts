import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Server-only: reads ANTHROPIC_API_KEY from the environment. Never import this from client components.
// Created lazily so builds and pages that don't use Claude work without the key set.
let client: Anthropic | undefined;
export function getClaude() {
  return (client ??= new Anthropic());
}

export const CLAUDE_MODEL = "claude-opus-5-5";
