"use client"

import { useMemo, useState } from "react"
import { Text } from "@/components/ui/text"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { PlayoffMapCanvas } from "@/features/playoff-map/components/playoff-map-canvas"
import { RegionStandings } from "@/features/playoff-map/components/region-standings"
import type {
  PlayoffMapDivision,
  PlayoffMapShape,
  PlayoffMapTeam,
} from "@/features/playoff-map/types"
import {
  landShares,
  latestRound,
  ownersAt,
  standings,
  winnerFrom,
} from "@/features/playoff-map/utils/ownership"
import { formatShare, ROUND_NAMES } from "@/features/playoff-map/utils/view"
import { divisionLabel, regionLabel } from "@/features/playoffs/utils/format"

interface PlayoffMapProps {
  map: PlayoffMapShape
  division: PlayoffMapDivision
}

/**
 * The playoff map of one division, with a choice of the round from the seeds to the state final.
 * It opens at the last round with a result, and a round with no result yet cannot be chosen. A list for each region gives the same
 * facts as the map, for a keyboard and a screen reader.
 */
export function PlayoffMap({ map, division }: PlayoffMapProps) {
  const latest = useMemo(() => latestRound(division.games), [division])
  const [round, setRound] = useState(latest)

  // One owner map for the whole division, so a region champion can take the land of another region.
  const owners = useMemo(
    () =>
      ownersAt(
        division.regions.flatMap((region) => region.cells.map((cell) => cell.id)),
        division.games,
        round,
      ),
    [division, round],
  )
  const teams = useMemo(
    () =>
      new Map(division.regions.flatMap((region) => region.teams.map((team) => [team.id, team]))),
    [division],
  )
  const homeRegion = useMemo(
    () =>
      new Map(
        division.regions.flatMap((region) => region.teams.map((team) => [team.id, region.region])),
      ),
    [division],
  )
  const tables = useMemo(
    () =>
      division.regions.map((region) => ({
        region,
        shares: landShares(region.cells, owners),
        standings: standings(region, owners, division.games, round),
        regionChampionId: round >= 4 ? winnerFrom(region, division.games, 4) : null,
        stateChampionId: round >= 6 ? winnerFrom(region, division.games, 6) : null,
      })),
    [division, owners, round],
  )
  const divisionShares = useMemo(
    () =>
      landShares(
        division.regions.flatMap((region) => region.cells),
        owners,
      ),
    [division, owners],
  )
  // A team that holds land in more than one region won a state game, so its card gives its share
  // of the whole division and names the region it came from.
  const detail = (team: PlayoffMapTeam, region: number) => {
    const held = tables.filter((table) => (table.shares.get(team.id) ?? 0) > 0)
    if (held.length > 1) {
      const home = regionLabel(homeRegion.get(team.id) ?? region)
      const share = formatShare(divisionShares.get(team.id) ?? 0)
      return `Seed ${team.seed} in ${home} · ${share} of ${divisionLabel(division.division)}`
    }
    const share = tables.find((table) => table.region.region === region)?.shares.get(team.id)
    return `Seed ${team.seed} · ${formatShare(share ?? 0)} of ${regionLabel(region)}`
  }

  return (
    <div className="mt-6">
      <div>
        <ToggleGroup
          aria-label="Round"
          selectionMode="single"
          disallowEmptySelection
          className="flex-wrap"
          selectedKeys={new Set([String(round)])}
          onSelectionChange={(keys) => setRound(Number([...keys][0]))}
        >
          {ROUND_NAMES.map((name, index) => (
            <ToggleGroupItem
              key={name}
              id={String(index)}
              isDisabled={index > latest}
              className="whitespace-nowrap"
            >
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      {latest === 0 && (
        <Text className="mt-2 text-xs/5">The rounds open here as the games are played.</Text>
      )}

      <div className="mt-4">
        <PlayoffMapCanvas
          map={map}
          division={division.division}
          regions={division.regions}
          owners={owners}
          detail={detail}
        />
      </div>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {tables.map((table) => (
          <RegionStandings
            key={table.region.region}
            region={table.region}
            standings={table.standings}
            teams={teams}
            regionChampionId={table.regionChampionId}
            stateChampionId={table.stateChampionId}
          />
        ))}
      </div>
    </div>
  )
}
