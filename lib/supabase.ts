import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import { setupURLPolyfill } from "react-native-url-polyfill";

console.log("EXPO_PUBLIC_SUPABASE_URL", process.env.EXPO_PUBLIC_SUPABASE_URL);
console.log(
  "EXPO_PUBLIC_SUPABASE_ANON_KEY",
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
);

setupURLPolyfill();

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY",
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/**
 * Increments `public.users.civic_score` by `points` for `userId` (read + update).
 *
 * For a race-free increment under concurrency, prefer a Postgres RPC and call
 * `supabase.rpc('increment_civic_score', { user_id: userId, points })` instead.
 */
export async function updateCivicScore(
  userId: string,
  points: number,
): Promise<void> {
  const { data: row, error: readError } = await supabase
    .from("users")
    .select("civic_score")
    .eq("id", userId)
    .maybeSingle();

  if (readError) {
    throw readError;
  }
  if (row == null) {
    throw new Error(`No user found for id: ${userId}`);
  }

  const raw = row.civic_score;
  const current =
    typeof raw === "number" ? raw : raw != null ? Number(raw) : 0;
  if (Number.isNaN(current)) {
    throw new Error("Invalid civic_score on user row");
  }

  const { error: writeError } = await supabase
    .from("users")
    .update({ civic_score: current + points })
    .eq("id", userId);

  if (writeError) {
    throw writeError;
  }
}
