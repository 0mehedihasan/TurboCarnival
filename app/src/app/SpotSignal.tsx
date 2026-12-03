"use client";

import { useEffect, useRef, useState } from "react";
import type React from "react";
import { ArrowLeft, ChevronRight, Clock3, RotateCw } from "lucide-react";
import { addRun, useRuns, useTeams } from "@/lib/event";
import { randomInt } from "@/lib/games";
import "./spot.css";

const ROUND_MS = 60_000;
const PENALTY_MS = 3_000;
const POINTS = 50;

const ink = "#0b1c29", white = "#f7faf5", red = "#e2382f", blue = "#1d5fd0", lime = "#c7fa37";
const text = (value: string, size: number, fill: string) => (
  <text x="50" y="51" textAnchor="middle" dominantBaseline="central" fontSize={size} fontWeight="800" fill={fill}>{value}</text>
);
/** Each sign and its odd twin. Names are read out by screen readers. */
const SIGNS: { names: [string, string]; draw: (odd: boolean) => React.ReactNode }[] = [
  { names: ["Red light", "Amber light"], draw: (odd) => <>
    <rect x="31" y="8" width="38" height="84" rx="12" fill={ink} stroke="#6f8696" strokeWidth="3" />
    {[red, "#ffb21f", "#2bd66a"].map((color, i) => <circle key={color} cx="50" cy={25 + i * 25} r="10" fill={i === (odd ? 1 : 0) ? color : "#2b3f4c"} />)}
  </> },
  { names: ["Speed limit 60", "Speed limit 80"], draw: (odd) => <>
    <circle cx="50" cy="50" r="38" fill={white} stroke={red} strokeWidth="10" />{text(odd ? "80" : "60", 36, ink)}
  </> },
  { names: ["Stop sign", "Sign reading SPOT"], draw: (odd) => <>
    <path d="M33 8H67L92 33V67L67 92H33L8 67V33Z" fill={red} stroke={white} strokeWidth="4" />{text(odd ? "SPOT" : "STOP", 26, white)}
  </> },
  { names: ["Turn right", "Turn left"], draw: (odd) => <>
    <circle cx="50" cy="50" r="42" fill={blue} stroke={white} strokeWidth="4" />
    <g transform={odd ? "translate(100 0) scale(-1 1)" : undefined}><path d="M36 74V52Q36 42 46 42H58" fill="none" stroke={white} strokeWidth="9" /><path d="M56 27L76 42L56 57Z" fill={white} /></g>
  </> },
  { names: ["U-turn right", "U-turn left"], draw: (odd) => <>
    <rect x="10" y="10" width="80" height="80" rx="10" fill={blue} stroke={white} strokeWidth="4" />
    <g transform={odd ? "translate(100 0) scale(-1 1)" : undefined}><path d="M36 78V42A14 14 0 0 1 64 42V56" fill="none" stroke={white} strokeWidth="8" /><path d="M50 54H78L64 74Z" fill={white} /></g>
  </> },
  { names: ["One speed breaker", "Two speed breakers"], draw: (odd) => <>
    <path d="M50 5L95 50L50 95L5 50Z" fill="#f2c230" stroke={ink} strokeWidth="4" />
    <path d={odd ? "M24 60H76M30 60Q39 38 48 60M52 60Q61 38 70 60" : "M24 60H76M32 60Q50 30 68 60"} fill={ink} stroke={ink} strokeWidth="4" />
  </> },
  { names: ["Car with headlights on", "Car with headlights off"], draw: (odd) => <>
    <path d="M6 64Q6 52 18 50L28 48Q38 32 52 32Q66 32 74 48L86 51Q94 54 94 64V70H6Z" fill="#1b7a91" />
    <path d="M34 48Q41 38 49 38V48ZM53 38Q63 38 68 48H53Z" fill={ink} /><path d="M8 60H92" stroke={lime} strokeWidth="4" />
    {[27, 73].map((x) => <circle key={x} cx={x} cy="70" r="10" fill={ink} stroke="#dfe8ee" strokeWidth="4" />)}
    <circle cx="89" cy="55" r="4.5" fill={odd ? "#35505f" : "#fff6b8"} />
  </> },
  { names: ["Driver with seatbelt", "Driver without seatbelt"], draw: (odd) => <>
    <circle cx="50" cy="27" r="15" fill="#c98f6b" /><path d="M20 90V66Q20 46 40 46H60Q80 46 80 66V90Z" fill="#3d83bd" />
    {!odd && <path d="M34 47L70 90" stroke={ink} strokeWidth="8" />}
  </> },
];

type Puzzle = { sign: number; odd: number; size: number };
/** 3 x 3 at first, one step bigger every four finds, up to 6 x 6. */
function nextPuzzle(found: number, previous?: Puzzle): Puzzle {
  const size = Math.min(6, 3 + Math.floor(found / 4));
  const sign = previous ? (previous.sign + 1 + randomInt(SIGNS.length - 1)) % SIGNS.length : randomInt(SIGNS.length);
  return { sign, odd: randomInt(size * size), size };
}

export default function SpotSignal({ onExit }: { onExit: () => void }) {
  const teams = useTeams(), runs = useRuns();
  const [name, setName] = useState("");
  const [teamId, setTeamId] = useState("");
  const [phase, setPhase] = useState<"start" | "play" | "done">("start");
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [found, setFound] = useState(0);
  const [left, setLeft] = useState(ROUND_MS);
  const [wrong, setWrong] = useState<number | null>(null);
  const deadline = useRef(0);
  const foundRef = useRef(0);
  const signedIn = Boolean(name.trim()) && teams.some((team) => team.id === teamId);

  useEffect(() => {
    if (phase !== "play") return;
    const timer = window.setInterval(() => {
      const ms = deadline.current - performance.now();
      setLeft(Math.max(0, ms));
      if (ms > 0) return;
      window.clearInterval(timer);
      addRun({ id: Date.now(), name: name.trim(), score: foundRef.current * POINTS, teamId, game: "spot" });
      setPhase("done");
    }, 100);
    return () => window.clearInterval(timer);
  }, [phase, name, teamId]);

  const start = () => {
    if (!signedIn) return;
    deadline.current = performance.now() + ROUND_MS;
    foundRef.current = 0;
    setFound(0); setLeft(ROUND_MS); setWrong(null); setPuzzle(nextPuzzle(0)); setPhase("play");
  };
  const tap = (index: number) => {
    if (!puzzle) return;
    if (index !== puzzle.odd) {
      if (index === wrong) return; // a double tap costs time only once
      deadline.current -= PENALTY_MS;
      setWrong(index);
      return;
    }
    foundRef.current += 1;
    setFound(foundRef.current);
    setWrong(null);
    setPuzzle(nextPuzzle(foundRef.current, puzzle));
  };

  if (phase === "play" && puzzle) {
    const sign = SIGNS[puzzle.sign];
    return (
      <div className="spot">
        <div className="spot-hud">
          <span>Found <b>{found}</b></span>
          <i className={left < 10_000 ? "low" : ""}><u style={{ width: `${(left / ROUND_MS) * 100}%` }} /></i>
          <span><Clock3 size={16} /> <b>{Math.ceil(left / 1000)}</b></span>
        </div>
        <div key={found} className="spot-grid" style={{ gridTemplateColumns: `repeat(${puzzle.size}, 1fr)` }}>
          {Array.from({ length: puzzle.size ** 2 }, (_, i) => (
            <button key={i} className={wrong === i ? "wrong" : ""} onClick={() => tap(i)} aria-label={sign.names[i === puzzle.odd ? 1 : 0]}>
              <svg viewBox="0 0 100 100" aria-hidden="true">{sign.draw(i === puzzle.odd)}</svg>
            </button>
          ))}
        </div>
        <p className="spot-note" role="status">{wrong === null ? "Tap the one that’s different." : "Not that one. 3 seconds lost."}</p>
      </div>
    );
  }

  if (phase === "done") {
    const board = runs.filter((run) => run.game === "spot").sort((a, b) => b.score - a.score).slice(0, 5);
    return (
      <div className="spot spot-done">
        <p className="section-label">Time’s up, {name.trim()}</p>
        <h2>{found * POINTS} points</h2>
        <p className="spot-note">{found} {found === 1 ? "signal" : "signals"} spotted</p>
        <ol>{board.map((run) => <li key={run.id}><span>{run.name}<small>{teams.find((team) => team.id === run.teamId)?.name}</small></span><b>{run.score}</b></li>)}</ol>
        <div className="spot-actions">
          <button className="spot-go" onClick={() => { setName(""); setTeamId(""); setPhase("start"); }}>Next player <ChevronRight size={18} /></button>
          <button onClick={start}><RotateCw size={16} /> {name.trim()} again</button>
          <button onClick={onExit}><ArrowLeft size={16} /> Back to rally</button>
        </div>
      </div>
    );
  }

  return (
    <form className="spot spot-start" onSubmit={(e) => { e.preventDefault(); start(); }}>
      <h2>Spot the Signal</h2>
      <p className="spot-note">One sign is different. Find as many as you can in 60 seconds. A wrong tap costs 3 seconds.</p>
      <div className="spot-example" aria-hidden="true">{[false, true, false].map((odd, i) => <svg key={i} viewBox="0 0 100 100">{SIGNS[2].draw(odd)}</svg>)}</div>
      <label>Your name<input value={name} maxLength={24} placeholder="e.g. Sara A." autoComplete="off" onChange={(e) => setName(e.target.value)} /></label>
      <label>Your team
        <select value={teamId} onChange={(e) => setTeamId(e.target.value)}>
          <option value="" disabled>Choose a team</option>
          {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
        </select>
      </label>
      <button className="spot-go" disabled={!signedIn}>{signedIn ? "Start" : name.trim() ? "Choose your team" : "Enter your name"} <ChevronRight size={18} /></button>
    </form>
  );
}
