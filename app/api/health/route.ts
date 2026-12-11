import Anthropic from "@anthropic-ai/sdk";
import { getClaude, CLAUDE_MODEL } from "../../../lib/claude";

export const dynamic = "force-dynamic";

// GET /api/health — checks that Supabase and Claude are both reachable.
// Local development only: in production it would let anyone spend your Claude credits.
export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return new Response("Not found", { status: 404 });
  }
  const [supabase, anthropic] = await Promise.all([checkSupabase(), checkClaude()]);
  const ok = supabase.ok && anthropic.ok;
  return Response.json({ ok, supabase, claude: anthropic }, { status: ok ? 200 : 500 });
}

async function checkSupabase() {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
      cache: "no-store",
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

async function checkClaude() {
  try {
    const msg = await getClaude().messages.create({
      model: CLAUDE_MODEL,
      max_tokens: 1024,
      output_config: { effort: "low" },
      messages: [{ role: "user", content: "Reply with one short sentence: a wizard's battle cry." }],
    });
    if (msg.stop_reason === "refusal") return { ok: false, error: "refusal" };
    const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    return { ok: true, model: msg.model, reply: text };
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return { ok: false, error: "Invalid ANTHROPIC_API_KEY" };
    if (err instanceof Anthropic.APIError) return { ok: false, status: err.status, error: err.message };
    return { ok: false, error: String(err) };
  }
}
