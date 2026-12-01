import type { PlayoffMapCell, PlayoffMapGame, PlayoffMapRegion } from "@/features/playoff-map/types"

/**
 * The owner of each cell after a round. Each team starts with its own cell. In each game up to the
 * round, in the order of the days, the winner takes every cell of the loser, with the cells that
 * the loser took before. A game that moves to a later week can share a round with the next game
 * of its winner, so the day decides the order. Round 0 is the map of the seeds.
 */
export function ownersAt(
  cellIds: readonly string[],
  games: readonly PlayoffMapGame[],
  round: number,
): Map<string, string> {
  const owners = new Map(cellIds.map((id) => [id, id]))
  const played = games
    .filter((game) => game.round <= round && game.winnerId !== null)
    .sort((first, second) => first.round - second.round || first.date.localeCompare(second.date))
  for (const game of played) {
    for (const [cell, owner] of owners) {
      if (owner === game.loserId) owners.set(cell, game.winnerId as string)
    }
  }
  return owners
}

/**
 * The share of some land, such as a region or a whole division, that each owner holds, from 0 to
 * 1. After the regional final one team holds all of a region, and in the state rounds that team
 * can lose it to the champion of another region.
 */
export function landShares(
  cells: readonly PlayoffMapCell[],
  owners: ReadonlyMap<string, string>,
): Map<string, number> {
  const land = new Map<string, number>()
  let total = 0
  for (const cell of cells) {
    const owner = owners.get(cell.id) ?? cell.id
    land.set(owner, (land.get(owner) ?? 0) + cell.land)
    total += cell.land
  }
  return new Map([...land].map(([owner, area]) => [owner, total > 0 ? area / total : 0]))
}

/** How a team of a region stands after a round. */
export interface Standing {
  teamId: string
  /** The share of the land of its region that the team holds, from 0 to 1. */
  share: number
  /** The round that the team lost in and the team that beat it, or null for a team still in. */
  out: { round: number; byId: string } | null
}

/** How each team of a region stands after a round, in the order of the seeds. */
export function standings(
  region: PlayoffMapRegion,
  owners: ReadonlyMap<string, string>,
  games: readonly PlayoffMapGame[],
  round: number,
): Standing[] {
  const shares = landShares(region.cells, owners)
  return region.teams.map((team) => {
    const loss = games.find(
      (game) => game.round <= round && game.loserId === team.id && game.winnerId !== null,
    )
    return {
      teamId: team.id,
      share: shares.get(team.id) ?? 0,
      out: loss ? { round: loss.round, byId: loss.winnerId as string } : null,
    }
  })
}

/**
 * The team of a region that won a round, or null. Round 4 gives the region champion and round 6
 * gives the state champion when it comes from the region.
 */
export function winnerFrom(
  region: PlayoffMapRegion,
  games: readonly PlayoffMapGame[],
  round: number,
): string | null {
  const ids = new Set(region.teams.map((team) => team.id))
  return (
    games.find((game) => game.round === round && game.winnerId && ids.has(game.winnerId))
      ?.winnerId ?? null
  )
}

/** The last round with a result, or 0 when no playoff game has a result. */
export function latestRound(games: readonly PlayoffMapGame[]) {
  return Math.max(0, ...games.filter((game) => game.winnerId !== null).map((game) => game.round))
}
