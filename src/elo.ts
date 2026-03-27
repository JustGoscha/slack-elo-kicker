const K = 32;

/**
 * Calculate expected score for player A against player B.
 */
function expectedScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/**
 * Calculate Elo change for a match.
 * For team games, uses average team Elo.
 * Returns the positive delta (winners gain this, losers lose this).
 */
export function calculateEloChange(
  winnersElo: number[],
  losersElo: number[]
): number {
  const avgWinner =
    winnersElo.reduce((a, b) => a + b, 0) / winnersElo.length;
  const avgLoser =
    losersElo.reduce((a, b) => a + b, 0) / losersElo.length;

  const expected = expectedScore(avgWinner, avgLoser);
  const delta = Math.round(K * (1 - expected));

  return delta;
}
