/** Event data shared by the homepage and the games, saved in this browser. */
import { useMemo, useSyncExternalStore } from "react";

export type Team = { id: string; name: string };
export type Run = { id: number; name: string; score: number; teamId?: string; game?: "spot" }; // no game = Fleet Frenzy

const TEAMS_KEY = "rrr.teams.v1";
const RUNS_KEY = "fleet-frenzy-leaderboard";
const DEFAULT_TEAMS: Team[] = [
  { id: "team-1", name: "Velocity" },
  { id: "team-2", name: "SafeTrack" },
  { id: "team-3", name: "RoadGuard" },
];
const NO_RUNS: Run[] = [];

const CHANGED = "rrr-event-change";
const unsaved = new Map<string, string>(); // used when storage is full or blocked, so the session still works

function read(key: string): string | null {
  try {
    return unsaved.get(key) ?? window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  try {
    window.localStorage.setItem(key, raw);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, raw);
  }
  window.dispatchEvent(new Event(CHANGED));
}
function parse<T>(raw: string | null, fallback: T[]): T[] {
  try {
    const value = JSON.parse(raw ?? "null");
    return Array.isArray(value) ? value : fallback;
  } catch {
    return fallback;
  }
}
function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", onChange); // other tabs
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}
function useList<T>(key: string, fallback: T[]): T[] {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  return useMemo(() => parse(raw, fallback), [raw, fallback]);
}

export const useTeams = () => useList(TEAMS_KEY, DEFAULT_TEAMS);
export const useRuns = () => useList(RUNS_KEY, NO_RUNS);
export const saveTeams = (teams: Team[]) => write(TEAMS_KEY, teams);
export const addRun = (run: Run) => write(RUNS_KEY, [...parse(read(RUNS_KEY), NO_RUNS), run]);
export const clearRuns = () => write(RUNS_KEY, []);

/** Team total = each player's best run in each game, so replaying can only help the team. */
export function standings(teams: Team[], runs: Run[]) {
  return teams
    .map((team) => {
      const best = new Map<string, number>();
      for (const run of runs) {
        if (run.teamId !== team.id) continue;
        const player = `${run.game ?? ""}|${run.name.trim().toLowerCase()}`;
        best.set(player, Math.max(best.get(player) ?? -Infinity, run.score));
      }
      return { ...team, score: [...best.values()].reduce((sum, score) => sum + score, 0) };
    })
    .sort((a, b) => b.score - a.score);
}
