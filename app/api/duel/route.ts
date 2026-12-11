import { randomUUID } from "node:crypto";
import { newDuel } from "../../../lib/game";
import { encodeDuel } from "../../../lib/duel-token";
import { allow, clientIp, DUELS_PER_HOUR } from "../../../lib/rate-limit";

export const dynamic = "force-dynamic";

// POST /api/duel — starts a duel. Body (optional): { playerName }. Returns { duel, token }.
export async function POST(req: Request) {
  if (!allow(`duel:${clientIp(req)}`, DUELS_PER_HOUR)) {
    return Response.json({ error: "You've started too many duels. Rest your wand and try again in a bit." }, { status: 429 });
  }
  const body = await req.json().catch(() => ({}));
  const duel = newDuel(randomUUID(), typeof body?.playerName === "string" ? body.playerName : undefined);
  return Response.json({ duel, token: encodeDuel(duel) });
}
