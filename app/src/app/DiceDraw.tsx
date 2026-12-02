"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, Dices, Plus, RotateCw, Trophy, X } from "lucide-react";
import { PALETTE, colorFor, randomInt, textOn } from "@/lib/games";
import "./dice.css";

type Player = { id: string; label: string; color?: string };
type Mode = "team" | "plain";
type Spin = { x: number; y: number };

const STORAGE_KEY = "rrr.dice-draw.v1";
const MAX_PLAYERS = 12;
const ROLL_MS = 1300;
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
// Cube rotation that brings each value's face to the front (faces: 1 front, 6 back, 3 right, 4 left, 2 top, 5 bottom).
const FACE_ROTATION: Record<number, Spin> = { 1: { x: 0, y: 0 }, 6: { x: 0, y: 180 }, 3: { x: 0, y: -90 }, 4: { x: 0, y: 90 }, 2: { x: -90, y: 0 }, 5: { x: 90, y: 0 } };
const FACES: [number, string][] = [[1, "front"], [6, "back"], [3, "right"], [4, "left"], [2, "top"], [5, "bottom"]];

const DEFAULT_PLAYERS: Player[] = [
  { id: "team-1", label: "Velocity" },
  { id: "team-2", label: "SafeTrack" },
  { id: "team-3", label: "RoadGuard" },
];

const newId = () => `player-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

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

// Keep the accumulated whole turns so every roll tumbles forward, then land on the value's face.
function spinTo(value: number, previous: Spin | undefined): Spin {
  const base = FACE_ROTATION[value];
  const turnsX = Math.ceil((previous?.x ?? 0) / 360) + 2 + randomInt(2);
  const turnsY = Math.ceil((previous?.y ?? 0) / 360) + 1 + randomInt(2);
  return { x: base.x + turnsX * 360, y: base.y + turnsY * 360 };
}

function Die({ value, spin, color, label, rolling, highlight, out = false, delay }: { value?: number; spin?: Spin; color: string; label?: string; rolling: boolean; highlight: boolean; out?: boolean; delay: number }) {
  const ink = textOn(color).color;
  return (
    <div className={`fd-die${rolling ? " rolling" : ""}${highlight ? " leader" : ""}${out ? " out" : ""}`} style={{ animationDelay: `${delay}ms` }}>
      {label && <span className="fd-tag" style={{ backgroundColor: color, color: ink }}>{label}{value !== undefined && !rolling && <b>{value}</b>}</span>}
      <div className="fd-scene" role="img" aria-label={label ? `${label}: ${rolling ? "rolling" : value ?? "not rolled"}` : `Die: ${value ?? "not rolled"}`}>
        <div className="fd-cube" style={{ transform: `rotateX(${spin?.x ?? 0}deg) rotateY(${spin?.y ?? 0}deg)`, transitionDelay: `${delay}ms` }}>
          {FACES.map(([face, side]) => (
            <div key={side} className={`fd-face ${side}`} style={{ backgroundColor: color, color: ink }}>
              {Array.from({ length: 9 }, (_, i) => <span key={i} className={PIPS[face].includes(i) ? "on" : ""} />)}
            </div>
          ))}
        </div>
      </div>
      <i className="fd-shadow" />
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
  const [spins, setSpins] = useState<Record<string, Spin>>({});
  const [history, setHistory] = useState<Record<string, number[]>>({}); // first roll, then any tie-break rolls
  const [round, setRound] = useState(0);
  const [rolling, setRolling] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ players, mode, diceCount }));
    } catch {
      // Local storage is optional; the game still works for the current session.
    }
  }, [players, mode, diceCount]);
  useEffect(() => () => { if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current); }, []);

  const resetRoll = () => { setRound(0); setValues({}); setHistory({}); setTieIds([]); };

  const addNames = () => {
    const names = newName.split(/[,\n]/).map((name) => name.trim()).filter(Boolean);
    if (!names.length) return;
    setPlayers((current) => {
      const seen = new Set(current.map((player) => player.label.toLowerCase()));
      const additions = names
        .filter((name) => !seen.has(name.toLowerCase()))
        .slice(0, MAX_PLAYERS - current.length)
        .map((label) => { seen.add(label.toLowerCase()); return { id: newId(), label }; });
      return [...current, ...additions];
    });
    setNewName("");
    resetRoll();
  };
  const removePlayer = (id: string) => { setPlayers((current) => current.filter((player) => player.id !== id)); resetRoll(); };
  const clearAll = () => { setPlayers([]); resetRoll(); };
  const cycleColor = (player: Player) => {
    const nextIndex = (player.color ? PALETTE.indexOf(player.color) : -1) + 1;
    setPlayers((current) => current.map((entry) => entry.id === player.id ? { ...entry, color: nextIndex < PALETTE.length ? PALETTE[nextIndex] : undefined } : entry));
  };

  const plainIds = Array.from({ length: diceCount }, (_, i) => `die-${i}`);
  const [tieIds, setTieIds] = useState<string[]>([]); // dice in the current throw; others sit out a tie-break
  const roll = (ids: string[]) => {
    if (rolling || !ids.length) return;
    setTieIds(ids);
    const nextValues = { ...values }, nextSpins = { ...spins };
    for (const id of ids) {
      nextValues[id] = randomInt(6) + 1;
      nextSpins[id] = spinTo(nextValues[id], spins[id]);
    }
    setValues(nextValues);
    setSpins(nextSpins);
    // A full roll starts fresh; a tie-break appends to the tied players' rolls.
    const fresh = ids.length === players.length || !ids.every((id) => history[id]);
    setHistory((current) => {
      const next: Record<string, number[]> = fresh ? {} : { ...current };
      for (const id of ids) next[id] = [...(fresh ? [] : current[id] ?? []), nextValues[id]];
      return next;
    });
    setRound((r) => r + 1);
    if (reduceMotion) return;
    setRolling(true);
    timeoutRef.current = window.setTimeout(() => { timeoutRef.current = null; setRolling(false); }, ROLL_MS + ids.length * 60);
  };

  // Compare first rolls, then tie-break rolls in order; anyone who sat out a tie-break ranks below those who rolled it.
  const compare = (a: number[], b: number[]) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? 0) !== (b[i] ?? 0)) return (b[i] ?? 0) - (a[i] ?? 0);
    return 0;
  };
  const standings = players.filter((player) => history[player.id]).sort((a, b) => compare(history[a.id], history[b.id]));
  const leaders = standings.filter((player) => compare(history[player.id], history[standings[0].id]) === 0);
  const highest = leaders.length ? history[leaders[0].id].at(-1)! : 0;
  const groups: { key: string; rank: number; rolls: number[]; names: Player[] }[] = [];
  standings.forEach((player, index) => {
    const last = groups.at(-1);
    if (last && compare(last.rolls, history[player.id]) === 0) last.names.push(player);
    else groups.push({ key: player.id, rank: index + 1, rolls: history[player.id], names: [player] }); // ties share a rank
  });
  const showResult = round > 0 && !rolling;
  const tie = mode === "team" && showResult && leaders.length > 1;
  const total = plainIds.reduce((sum, id) => sum + (values[id] ?? 0), 0);

  const verdict = mode === "plain"
    ? showResult ? `Total ${total}` : rolling ? "Rolling…" : `Roll ${diceCount} ${diceCount === 1 ? "die" : "dice"}.`
    : players.length < 2 ? "Add at least two names to roll."
      : rolling ? "Rolling…"
        : !showResult ? "One die per name. Highest roll wins."
          : tie ? `Tie on ${highest}: ${leaders.map((p) => p.label).join(", ")} roll again.`
            : `${leaders[0].label} rolled highest.`;

  const rollButton = mode === "plain"
    ? { label: round ? "Roll again" : "Roll", action: () => roll(plainIds), disabled: rolling }
    : tie
      ? { label: "Roll tie-break", action: () => roll(leaders.map((p) => p.id)), disabled: rolling }
      : { label: round ? "Roll again" : "Roll", action: () => roll(players.map((p) => p.id)), disabled: rolling || players.length < 2 };

  return (
    <div className="fd">
      <aside className="fd-side">
        <section className="fd-card">
          <header><h3>Fleet <em>Dice</em></h3><span>Rooya Festive 2027</span></header>
          <p className="fd-label">How to roll</p>
          <div className="fd-modes" role="tablist" aria-label="Dice mode">
            {(["team", "plain"] as const).map((m) => (
              <button key={m} role="tab" aria-selected={mode === m} className={mode === m ? "active" : ""} disabled={rolling} onClick={() => { setMode(m); resetRoll(); }}>
                {m === "team" ? "Everyone rolls" : "Just roll"}
              </button>
            ))}
          </div>
          <p className="fd-note">{mode === "team" ? "One die per name. The highest roll is picked; tied leaders roll again." : "Plain dice for a board-game total."}</p>
        </section>

        {mode === "team" ? (
          <section className="fd-card">
            <header><h3>Names <small>{players.length} / {MAX_PLAYERS}</small></h3>{players.length > 0 && <button className="fd-link" onClick={clearAll} disabled={rolling}>Clear all</button>}</header>
            <div className="fd-add">
              <input value={newName} maxLength={120} placeholder="Type a name, press Enter" aria-label="Names to add" disabled={rolling || players.length >= MAX_PLAYERS}
                onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addNames(); } }} />
              <button onClick={addNames} disabled={!newName.trim() || rolling} aria-label="Add names"><Plus size={18} /></button>
            </div>
            <p className="fd-note">Separate several names with commas. Tap a colour dot to change it.</p>
            <div className="fd-chips">
              {players.map((player, index) => {
                const color = colorFor(index, players.length, player.color);
                return (
                  <span className="fd-chip" key={player.id} style={{ backgroundColor: color, color: textOn(color).color }}>
                    <button className="fd-dot" onClick={() => cycleColor(player)} aria-label={`Change colour for ${player.label}`} />
                    {player.label}
                    <button onClick={() => removePlayer(player.id)} disabled={rolling} aria-label={`Remove ${player.label}`}><X size={13} /></button>
                  </span>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="fd-card">
            <header><h3>Number of dice</h3></header>
            <div className="fd-count" role="group" aria-label="Number of dice">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <button key={n} className={diceCount === n ? "active" : ""} aria-pressed={diceCount === n} disabled={rolling} onClick={() => { setDiceCount(n); resetRoll(); }}>{n}</button>
              ))}
            </div>
          </section>
        )}
        <button className="fd-back" onClick={onExit}><ArrowLeft size={15} /> Back to rally</button>
      </aside>

      <section className="fd-table">
        <div className={`fd-dice${(mode === "team" ? players.length : diceCount) > 6 ? " many" : (mode === "team" ? players.length : diceCount) <= 4 ? " few" : ""}`} key={mode}>
          {mode === "team"
            ? players.map((player, index) => (
              <Die key={player.id} label={player.label} value={values[player.id]} spin={spins[player.id]} color={colorFor(index, players.length, player.color)}
                rolling={rolling && tieIds.includes(player.id)} highlight={showResult && !tie && leaders[0]?.id === player.id} out={tieIds.length < players.length && !tieIds.includes(player.id)} delay={index * 60} />
            ))
            : plainIds.map((id, index) => (
              <Die key={id} value={values[id]} spin={spins[id]} color={colorFor(index, diceCount)} rolling={rolling} highlight={false} delay={index * 60} />
            ))}
        </div>

        <p className="fd-verdict" role="status">
          {showResult && mode === "team" && !tie && <Trophy size={18} />}
          {verdict}
        </p>
        <button className="fd-roll" onClick={rollButton.action} disabled={rollButton.disabled}>
          {tie ? <RotateCw size={18} /> : <Dices size={18} />} {rollButton.label}
        </button>

        {mode === "team" && showResult && (
          <ol className="fd-standings" aria-label="Standings">
            {groups.map((group) => (
              <li key={group.key}>
                <span className="fd-rank">{ordinal(group.rank)}</span>
                <span className="fd-names">
                  {group.names.map((player) => {
                    const color = colorFor(players.indexOf(player), players.length, player.color);
                    return <span key={player.id} className="fd-chip small" style={{ backgroundColor: color, color: textOn(color).color }}>{player.label}</span>;
                  })}
                </span>
                <strong>{group.rolls.join(" · ")}</strong>
              </li>
            ))}
          </ol>
        )}
        <p className="fd-fair">Rolls use unbiased Web Crypto draws. Reduced motion skips the tumble.</p>
      </section>
    </div>
  );
}
