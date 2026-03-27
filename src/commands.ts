import type { SlashCommand, RespondFn } from "@slack/bolt";
import {
  getOrCreatePlayer,
  updatePlayer,
  recordMatch,
  getLeaderboard,
} from "./db";
import { calculateEloChange } from "./elo";

/** Parse a Slack user mention like <@U12345> or <@U12345|name> into a user ID */
function parseUserMention(text: string): string | null {
  const match = text.match(/^<@(U[A-Z0-9]+)(?:\|[^>]*)?>/);
  return match?.[1] ?? null;
}

/** Parse the command text into winners and losers */
function parseMatch(text: string): {
  winners: string[];
  losers: string[];
} | null {
  const parts = text.trim().split(/\s+/);
  const vsIndex = parts.findIndex((p) => p.toLowerCase() === "vs");

  if (vsIndex === -1) return null;

  const winnerTokens = parts.slice(0, vsIndex);
  const loserTokens = parts.slice(vsIndex + 1);

  if (winnerTokens.length === 0 || loserTokens.length === 0) return null;

  const winners = winnerTokens.map(parseUserMention).filter(Boolean) as string[];
  const losers = loserTokens.map(parseUserMention).filter(Boolean) as string[];

  if (winners.length !== winnerTokens.length || losers.length !== loserTokens.length) {
    return null;
  }

  // Validate: 1v1 or 2v2
  if (
    !(winners.length === 1 && losers.length === 1) &&
    !(winners.length === 2 && losers.length === 2)
  ) {
    return null;
  }

  return { winners, losers };
}

export async function handleKickerCommand(
  command: SlashCommand,
  respond: RespondFn
) {
  const text = command.text.trim();

  if (text === "leaderboard" || text === "") {
    return handleLeaderboard(respond);
  }

  return handleMatch(text, respond);
}

async function handleLeaderboard(respond: RespondFn) {
  const players = await getLeaderboard();

  if (players.length === 0) {
    await respond("No games have been played yet. Log a match first!");
    return;
  }

  const lines = players.map((p, i) => {
    const rank = i + 1;
    const medal = rank === 1 ? ":first_place_medal:" : rank === 2 ? ":second_place_medal:" : rank === 3 ? ":third_place_medal:" : `${rank}.`;
    return `${medal}  <@${p.user_id}>    Elo: *${Math.round(p.elo)}*    ${p.wins}W - ${p.losses}L`;
  });

  await respond({
    response_type: "in_channel",
    text: `:trophy: *Kicker Leaderboard*\n\n${lines.join("\n")}`,
  });
}

async function handleMatch(text: string, respond: RespondFn) {
  const parsed = parseMatch(text);

  if (!parsed) {
    await respond(
      "Usage:\n`/kicker @winner vs @loser`\n`/kicker @winner1 @winner2 vs @loser1 @loser2`\n`/kicker leaderboard`\n\nThe team listed *before* `vs` is the winning team."
    );
    return;
  }

  const { winners, losers } = parsed;

  // Check for duplicates
  const allPlayers = [...winners, ...losers];
  if (new Set(allPlayers).size !== allPlayers.length) {
    await respond("A player can't be on both teams!");
    return;
  }

  const winnerData = await Promise.all(winners.map(getOrCreatePlayer));
  const loserData = await Promise.all(losers.map(getOrCreatePlayer));

  const eloChange = calculateEloChange(
    winnerData.map((p) => p.elo),
    loserData.map((p) => p.elo)
  );

  await Promise.all([
    ...winners.map((id) => updatePlayer(id, eloChange, true)),
    ...losers.map((id) => updatePlayer(id, -eloChange, false)),
  ]);

  await recordMatch(winners, losers, eloChange);

  const winnersStr = winners.map((id) => `<@${id}>`).join(" & ");
  const losersStr = losers.map((id) => `<@${id}>`).join(" & ");

  const updatedPlayers = await Promise.all(
    allPlayers.map(getOrCreatePlayer)
  );

  const winnerNewElos = winners.map((id) => {
    const p = updatedPlayers.find((pl) => pl.user_id === id)!;
    return `<@${id}> ${Math.round(p.elo)}`;
  });
  const loserNewElos = losers.map((id) => {
    const p = updatedPlayers.find((pl) => pl.user_id === id)!;
    return `<@${id}> ${Math.round(p.elo)}`;
  });

  await respond({
    response_type: "in_channel",
    text: [
      `:soccer: *Match recorded!*`,
      ``,
      `:trophy: ${winnersStr}  defeated  ${losersStr}`,
      ``,
      `:chart_with_upwards_trend: ${winnerNewElos.join(", ")} *(+${eloChange})*`,
      `:chart_with_downwards_trend: ${loserNewElos.join(", ")} *(-${eloChange})*`,
    ].join("\n"),
  });
}
