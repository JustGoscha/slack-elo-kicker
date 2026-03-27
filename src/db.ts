import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export interface Player {
  user_id: string;
  elo: number;
  wins: number;
  losses: number;
}

export async function getOrCreatePlayer(userId: string): Promise<Player> {
  const { data } = await supabase
    .from("players")
    .select("*")
    .eq("user_id", userId)
    .single();

  if (data) return data as Player;

  const { data: newPlayer } = await supabase
    .from("players")
    .insert({ user_id: userId, elo: 1000, wins: 0, losses: 0 })
    .select()
    .single();

  return newPlayer as Player;
}

export async function updatePlayer(
  userId: string,
  eloDelta: number,
  won: boolean
) {
  const player = await getOrCreatePlayer(userId);

  await supabase
    .from("players")
    .update({
      elo: player.elo + eloDelta,
      wins: player.wins + (won ? 1 : 0),
      losses: player.losses + (won ? 0 : 1),
    })
    .eq("user_id", userId);
}

export async function recordMatch(
  winners: string[],
  losers: string[],
  eloChange: number
) {
  await supabase.from("matches").insert({
    winners,
    losers,
    elo_change: eloChange,
  });
}

export async function getLeaderboard(): Promise<Player[]> {
  const { data } = await supabase
    .from("players")
    .select("*")
    .gt("wins", 0)
    .order("elo", { ascending: false });

  // Filter to only include players that have at least one game
  return ((data as Player[]) || []).filter((p) => p.wins + p.losses > 0);
}
