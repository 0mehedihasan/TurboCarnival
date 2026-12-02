"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Dices, Plus, RotateCw, Trash2, Trophy, Users } from "lucide-react";
import { PALETTE, colorFor, randomInt, textOn } from "@/lib/games";

type Player = { id: string; label: string; color?: string };
type Mode = "team" | "plain";

const STORAGE_KEY = "rrr.dice-draw.v1";
const MAX_PLAYERS = 12;
const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const DEFAULT_PLAYERS: Player[] = [
  { id: "team-1", label: "Velocity" },
  { id: "team-2", label: "SafeTrack" },
  { id: "team-3", label: "RoadGuard" },
];

function newId(): string {
  return `player-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function cleanPlayers(value: unknown): Player[] | null {
  if (!Array.isArray(value)) return null;
  const seen = new Set<string>();
  const players: Player[] = [];
  value.forEach((item, index) => {
    const entry = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const label = typeof entry.label === "string" ? entry.label.slice(0, 40).trim() : "";
    if (!label || seen.has(label.toLowerCase())) return;
    seen.add(label.toLowerCase());
    players.push({
      id: typeof entry.id === "string" && entry.id ? entry.id : `imported-${index}`,
      label,
      color: typeof entry.color === "string" && PALETTE.includes(entry.color) ? entry.color : undefined,
    });
  });
  return players.slice(0, MAX_PLAYERS);
}

function Die({ value, color, label, rolling }: { value: number; color: string; label: string; rolling: boolean }) {
  const ink = textOn(color);
  return (
    <div className="die-wrap">
      <div
        className={`die ${rolling ? "is-rolling" : ""}`}
        style={{ backgroundColor: color, color: ink.color }}
        role="img"
        aria-label={`${label}: ${value}`}
      >
        {Array.from({ length: 9 }, (_, index) => (
          <span key={index} className={PIPS[value].includes(index) ? "pip on" : "pip"} />
        ))}
      </div>
      <span className="die-label">{label}</span>
    </div>
  );
}

export default function DiceDraw({ onExit }: { onExit: () => void }) {
  // Mounted only after a click, so reading storage during the first render is safe.
  const [saved] = useState<Record<string, unknown>>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, unknown>;
    } catch {
      return {}; // fall back to the starter teams if storage is unavailable
    }
  });
  const [players, setPlayers] = useState<Player[]>(() => {
    const stored = cleanPlayers(saved.players);
    return stored && stored.length >= 2 ? stored : DEFAULT_PLAYERS;
  });
  const [mode, setMode] = useState<Mode>(saved.mode === "plain" ? "plain" : "team");
  const [diceCount, setDiceCount] = useState(typeof saved.diceCount === "number" ? Math.max(1, Math.min(6, saved.diceCount)) : 3);
  const [newName, setNewName] = useState("");
  const [values, setValues] = useState<Record<string, number>>({});
  const [plainValues, setPlainValues] = useState<number[]>([]);
  const [round, setRound] = useState(0);
  const [rolling, setRolling] = useState(false);
  const [tick, setTick] = useState(0);
  const intervalRef = useRef<number | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ players, mode, diceCount }));
    } catch {
      // Local storage is optional; the game still works for the current session.
    }
  }, [players, mode, diceCount]);

  useEffect(() => () => {
    if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
  }, []);

  const addNames = () => {
    const names = newName.split(/[,\n]/).map((name) => name.trim()).filter(Boolean);
    if (!names.length) return;
    setPlayers((current) => {
      const seen = new Set(current.map((player) => player.label.toLowerCase()));
      const additions = names
        .filter((name) => !seen.has(name.toLowerCase()))
        .slice(0, MAX_PLAYERS - current.length)
        .map((label) => {
          seen.add(label.toLowerCase());
          return { id: newId(), label };
        });
      return [...current, ...additions];
    });
    setNewName("");
    setRound(0);
    setValues({});
  };

  const removePlayer = (id: string) => {
    setPlayers((current) => current.filter((player) => player.id !== id));
    setRound(0);
    setValues({});
  };

  const cycleColor = (player: Player) => {
    const currentIndex = player.color ? PALETTE.indexOf(player.color) : -1;
    const nextIndex = currentIndex + 1;
    setPlayers((current) =>
      current.map((entry) =>
        entry.id === player.id
          ? { ...entry, color: nextIndex < PALETTE.length ? PALETTE[nextIndex] : undefined }
          : entry,
      ),
    );
  };

  const animate = () => {
    if (reduceMotion) {
      setRolling(false);
      return;
    }
    setRolling(true);
    intervalRef.current = window.setInterval(() => setTick((value) => value + 1), 70);
    timeoutRef.current = window.setTimeout(() => {
      if (intervalRef.current !== null) window.clearInterval(intervalRef.current);
      intervalRef.current = null;
      timeoutRef.current = null;
      setRolling(false);
    }, 950);
  };

  const rollAll = () => {
    if (rolling) return;
    if (mode === "team") {
      if (players.length < 2) return;
      const next: Record<string, number> = {};
      players.forEach((player) => { next[player.id] = randomInt(6) + 1; });
      setValues(next);
    } else {
      setPlainValues(Array.from({ length: diceCount }, () => randomInt(6) + 1));
    }
    setRound((value) => value + 1);
    animate();
  };

  const rollTieBreak = (ids: string[]) => {
    if (rolling || !ids.length) return;
    const next = { ...values };
    ids.forEach((id) => { next[id] = randomInt(6) + 1; });
    setValues(next);
    setRound((value) => value + 1);
    animate();
  };

  const resetRoll = () => {
    setRound(0);
    setValues({});
    setPlainValues([]);
  };

  const playedPlayers = players.filter((player) => values[player.id] !== undefined);
  const highest = playedPlayers.length ? Math.max(...playedPlayers.map((player) => values[player.id])) : 0;
  const leaders = playedPlayers.filter((player) => values[player.id] === highest);
  const standings = [...playedPlayers].sort((a, b) => values[b.id] - values[a.id]);

  return (
    <div className="dice-content">
      <div className="spin-tabs" role="tablist" aria-label="Dice draw modes">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "team"}
          className={`spin-tab ${mode === "team" ? "active" : ""}`}
          disabled={rolling}
          onClick={() => { setMode("team"); resetRoll(); }}
        >
          <Users size={13} /> Team roll
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "plain"}
          className={`spin-tab ${mode === "plain" ? "active" : ""}`}
          disabled={rolling}
          onClick={() => { setMode("plain"); resetRoll(); }}
        >
          <Dices size={13} /> Just roll
        </button>
      </div>

      {mode === "team" ? (
        <>
          <div className="dice-heading">
            <p className="question-tag">ROOYA FESTIVE 2027</p>
            <h2>Fleet <em>Dice</em></h2>
            <p>Highest roll wins. Ties roll again.</p>
          </div>

          <div className="dice-layout">
            <div className="dice-setup">
              <div className="spin-options-label"><span>IN THE DRAW</span><span>{players.length} / {MAX_PLAYERS}</span></div>
              <div className="dice-player-list">
                {players.map((player, index) => (
                  <div className="dice-player-row" key={player.id}>
                    <button
                      type="button"
                      className={`spin-color ${player.color ? "" : "auto"}`}
                      style={{ backgroundColor: colorFor(index, players.length, player.color) }}
                      title="Cycle marker colour"
                      aria-label={`Change marker colour for ${player.label}`}
                      onClick={() => cycleColor(player)}
                    />
                    <span>{player.label}</span>
                    <strong>{round > 0 && !rolling ? values[player.id] : "–"}</strong>
                    <button
                      type="button"
                      className="spin-mini spin-delete"
                      disabled={rolling}
                      aria-label={`Remove ${player.label}`}
                      onClick={() => removePlayer(player.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="spin-add-row">
                <input
                  type="text"
                  value={newName}
                  maxLength={120}
                  placeholder="Add names (comma separated)"
                  aria-label="Names to add"
                  disabled={rolling}
                  onChange={(event) => setNewName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addNames();
                    }
                  }}
                />
                <button type="button" className="secondary-button" onClick={addNames} disabled={!newName.trim() || rolling}>
                  <Plus size={14} /> Add
                </button>
              </div>
            </div>

            <div className="dice-stage">
              {round > 0 ? (
                <>
                  <div className="dice-row" role="status" aria-label="Dice results">
                    {players.map((player, index) => {
                      const face = rolling ? ((tick + index * 3) % 6) + 1 : values[player.id];
                      return <Die key={player.id} value={face} color={colorFor(index, players.length, player.color)} label={player.label} rolling={rolling} />;
                    })}
                  </div>
                  {!rolling && (
                    <motion.div className="dice-result" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                      {leaders.length === 1 ? (
                        <div className="dice-winner">
                          <Trophy size={18} />
                          <span>WINNER</span>
                          <strong>{leaders[0].label}</strong>
                          <small>Round {round} · rolled {highest}</small>
                        </div>
                      ) : (
                        <div className="dice-tie">
                          <span>Tie between {leaders.map((player) => player.label).join(", ")}</span>
                          <button type="button" className="secondary-button" onClick={() => rollTieBreak(leaders.map((player) => player.id))}>
                            <RotateCw size={14} /> Roll tie-break
                          </button>
                        </div>
                      )}
                      <div className="dice-standings">
                        {standings.map((player, index) => (
                          <div className="dice-standing" key={player.id}>
                            <span className="dice-rank">{index + 1}</span>
                            <span>{player.label}</span>
                            <strong>{values[player.id]}</strong>
                          </div>
                        ))}
                      </div>
                      <div className="dice-actions">
                        <button type="button" className="secondary-button" onClick={rollAll}><RotateCw size={14} /> Roll again</button>
                        <button type="button" className="secondary-button" onClick={onExit}><ArrowLeft size={14} /> Back to rally</button>
                      </div>
                    </motion.div>
                  )}
                </>
              ) : (
                <div className="dice-idle">
                  <div className="dice-idle-icons"><Dices size={34} /></div>
                  <p>{players.length < 2 ? "Add at least two names to roll." : "Everyone rolls once. Highest die wins."}</p>
                  <button
                    type="button"
                    className="primary-button spin-button"
                    onClick={rollAll}
                    disabled={rolling || players.length < 2}
                  >
                    <Dices size={17} className={rolling ? "spin-icon" : ""} /> Roll the dice
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className="dice-plain">
          <div className="dice-heading">
            <p className="question-tag">QUICK ROLL</p>
            <h2>Just <em>roll</em></h2>
            <p>Plain dice for a board-game style total.</p>
          </div>
          <div className="dice-count-picker" role="group" aria-label="Number of dice">
            {[1, 2, 3, 4, 5, 6].map((count) => (
              <button
                type="button"
                key={count}
                className={diceCount === count ? "selected" : ""}
                aria-pressed={diceCount === count}
                disabled={rolling}
                onClick={() => { setDiceCount(count); resetRoll(); }}
              >
                {count}
              </button>
            ))}
          </div>
          <div className="dice-row dice-row-plain" role="status" aria-label="Dice results">
            {Array.from({ length: diceCount }, (_, index) => {
              const face = rolling ? ((tick + index * 3) % 6) + 1 : plainValues[index] ?? 1;
              return <Die key={index} value={face} color={colorFor(index, diceCount)} label={`Die ${index + 1}`} rolling={rolling} />;
            })}
          </div>
          {round > 0 && !rolling && (
            <div className="dice-total" role="status">
              <span>TOTAL</span>
              <strong>{plainValues.reduce((sum, value) => sum + value, 0)}</strong>
            </div>
          )}
          <div className="dice-actions">
            <button type="button" className="primary-button spin-button" onClick={rollAll} disabled={rolling}>
              <Dices size={17} className={rolling ? "spin-icon" : ""} /> {round > 0 ? "Roll again" : "Roll the dice"}
            </button>
            <button type="button" className="secondary-button" onClick={onExit}><ArrowLeft size={14} /> Back to rally</button>
          </div>
        </div>
      )}

      <p className="spin-hint dice-fairness">Rolls use unbiased Web Crypto draws. Reduced motion skips the tumble.</p>
    </div>
  );
}
