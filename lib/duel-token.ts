import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Duel } from "./game";

// Until Supabase holds duels, the client carries the duel state in a signed token,
// so it can't edit its own HP or mana between turns.
function secret() {
  const s = process.env.DUEL_SECRET || process.env.ANTHROPIC_API_KEY;
  if (!s) throw new Error("DUEL_SECRET or ANTHROPIC_API_KEY must be set");
  return s;
}

const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");

export function encodeDuel(d: Duel): string {
  const body = Buffer.from(JSON.stringify(d)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function decodeDuel(token: unknown): Duel | null {
  if (typeof token !== "string" || token.length > 20_000) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString()) as Duel;
  } catch {
    return null;
  }
}
