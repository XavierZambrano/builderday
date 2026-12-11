import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";

// In-memory limits to protect Claude credits. Each serverless instance keeps its own counters,
// so these are a speed bump, not a wall; Supabase will make them authoritative later.
const HOUR = 60 * 60 * 1000;
// Per visitor (cookie), plus a much higher per-IP ceiling, because everyone at the event
// shares the venue Wi-Fi's IP. Clearing the cookie only gets you as far as the IP ceiling.
export const LIMITS = {
  duelsPerVisitor: 6,
  castsPerVisitor: 70,
  duelsPerIp: 120,
  castsPerIp: 900,
};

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

/** A random id per browser, kept in an httpOnly cookie. Call only from Route Handlers. */
export async function visitorId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get("wd_vid")?.value;
  if (existing && /^[0-9a-f-]{36}$/.test(existing)) return existing;
  const id = randomUUID();
  jar.set("wd_vid", id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/" });
  return id;
}
