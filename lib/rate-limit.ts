import "server-only";

// In-memory limits to protect Claude credits. Each serverless instance keeps its own counters,
// so these are a speed bump, not a wall; Supabase will make them authoritative later.
const HOUR = 60 * 60 * 1000;
export const DUELS_PER_HOUR = 5;
export const CASTS_PER_HOUR = 60;

const buckets = new Map<string, number[]>();

/** Records a hit and returns false if `key` already used `limit` hits in the last hour. */
export function allow(key: string, limit: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < HOUR);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 10_000) buckets.clear(); // crude memory cap
  return true;
}

// Turns already played per duel id, so an old token can't be replayed for extra turns.
const duelTurns = new Map<string, number>();

/** True if turn `turn` (0-based) of `duelId` was already played. */
export function turnPlayed(duelId: string, turn: number): boolean {
  return (duelTurns.get(duelId) ?? 0) > turn;
}

/** Marks turn `turn` of `duelId` as played (call only after it succeeded). */
export function markTurn(duelId: string, turn: number) {
  if (duelTurns.size > 10_000) duelTurns.clear();
  duelTurns.set(duelId, Math.max(duelTurns.get(duelId) ?? 0, turn + 1));
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}
