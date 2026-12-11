import { createClient } from "@supabase/supabase-js";

// Browser-safe client: uses the public URL and publishable key from .env
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
);
