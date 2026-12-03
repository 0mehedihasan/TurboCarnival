import assert from "node:assert/strict";
import test from "node:test";
import { standings } from "./event.ts";

test("team total is the sum of each player's best run in each game", () => {
  const teams = [{ id: "a", name: "A" }, { id: "b", name: "B" }, { id: "c", name: "C" }];
  const runs = [
    { id: 1, name: "Sara", score: 300, teamId: "a" },
    { id: 2, name: "sara ", score: 500, teamId: "a" },
    { id: 3, name: "Omar", score: -100, teamId: "a" },
    { id: 4, name: "Sara", score: 450, teamId: "b" },
    { id: 6, name: "Sara", score: 200, teamId: "b", game: "spot" },
    { id: 7, name: "Sara", score: 150, teamId: "b", game: "spot" },
    { id: 5, name: "Old run without a team", score: 9999 },
  ];
  assert.deepEqual(standings(teams, runs).map((t) => [t.id, t.score]), [["b", 650], ["a", 400], ["c", 0]]);
});
