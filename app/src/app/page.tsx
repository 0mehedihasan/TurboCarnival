"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import DiceDraw from "./DiceDraw";
import FleetDrive from "./FleetDrive";
import HeroScene from "./HeroScene";
import HostSetup from "./HostSetup";
import "./home.css";
import PrizeSpin from "./PrizeSpin";
import SpotSignal from "./SpotSignal";
import { standings, useRuns, useTeams } from "@/lib/event";

const GAMES = {
  drive: { title: "Fleet Frenzy", panel: "drive-panel", Game: FleetDrive },
  spot: { title: "Spot the Signal", panel: "", Game: SpotSignal },
  spin: { title: "Pit Stop Prizes", panel: "", Game: PrizeSpin },
  dice: { title: "Fleet Dice", panel: "dice-panel", Game: DiceDraw },
};
type GameMode = keyof typeof GAMES;

export default function Home(){
  const[game,setGame]=useState<GameMode|null>(null);
  const teams=useTeams(),runs=useRuns();
  const closeGame=()=>setGame(null);
  const current=game&&GAMES[game];
  useEffect(()=>{if(!game)return;const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setGame(null);};window.addEventListener("keydown",onKey);document.body.style.overflow="hidden";return()=>{window.removeEventListener("keydown",onKey);document.body.style.overflow="";};},[game]);
  return <main className="event-shell">
    <header className="topbar"><a className="wordmark" href="#home" aria-label="Rooya home"><Image src="/brand/rooya-logo-light.png" alt="Rooya" width={111} height={36} priority/></a><div className="topbar-divider"/><p className="event-name">Rooya Festive 2027</p><span className="live-pill"><i/> LIVE</span><div className="topbar-spacer"/><span className="team-count"><span>♧</span> {teams.length} {teams.length===1?"team":"teams"}</span></header>
    <section className="hero" id="home"><div className="hero-copy"><div className="eyebrow"><span className="check-flag">▰▰</span> ROOYA <b>ROAD RALLY</b></div><div className="hero-kicker"><span/> ROOYA FESTIVE 2027 <span/></div><h1>Ready for<br/>the <em>Rally?</em></h1><p className="hero-lede">Play together.<br/>Cross the finish line.</p><button className="primary-button" onClick={()=>setGame("drive")}>Join the games <span>↗</span></button></div><HeroScene/></section>
    <section className="games-section" id="games"><div className="section-heading"><div><p className="section-label">NEXT CHECKPOINT</p><h2>Choose your challenge<span>.</span></h2></div></div><div className="game-grid">
      <motion.article className="game-card lime" initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} transition={{duration:.4}}><div className="card-topline"><span>01 / READY</span><span className="card-status">PLAY NOW</span></div><div className="game-symbol lime">✳</div><div className="card-copy"><h3>Fleet Frenzy</h3><p>Drive safe. Get your team there.</p></div><button onClick={()=>setGame("drive")} className="card-action">Start driving <span>↗</span></button><div className="card-orbit"/></motion.article>
      <motion.article className="game-card cyan" initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} transition={{delay:.1,duration:.4}}><div className="card-topline"><span>02 / READY</span><span className="card-status">PLAY NOW</span></div><div className="game-symbol cyan">◎</div><div className="card-copy"><h3>Spot the Signal</h3><p>Find the detail that’s different.</p></div><button onClick={()=>setGame("spot")} className="card-action">Start spotting <span>↗</span></button><div className="card-orbit"/></motion.article>
      <motion.article className="game-card amber" initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} transition={{delay:.2,duration:.4}}><div className="card-topline"><span>03 / READY</span><span className="card-status">PLAY NOW</span></div><div className="game-symbol amber">✦</div><div className="card-copy"><h3>Pit Stop Prizes</h3><p>Spin for a prize.</p></div><button onClick={()=>setGame("spin")} className="card-action">Spin the wheel <span>↗</span></button><div className="card-orbit"/></motion.article>
      <motion.article className="game-card lime" initial={{opacity:0,y:15}} animate={{opacity:1,y:0}} transition={{delay:.3,duration:.4}}><div className="card-topline"><span>04 / READY</span><span className="card-status">PLAY NOW</span></div><div className="game-symbol lime">⚄</div><div className="card-copy"><h3>Fleet Dice</h3><p>Roll for the next team.</p></div><button onClick={()=>setGame("dice")} className="card-action">Roll the dice <span>↗</span></button><div className="card-orbit"/></motion.article>
    </div></section>
    <section className="scoreboard" id="scoreboard"><div className="scoreboard-title"><div className="trophy-icon">♜</div><div><p className="section-label">FRIENDLY FACE-OFF</p><h2>Team standings</h2></div></div><div className="team-list">{standings(teams,runs).map((team,i)=><div className="team-score" key={team.id}><span className="medal lime">{String(i+1).padStart(2,"0")}</span><span className="team-name">Team {team.name}</span><strong>{team.score.toLocaleString("en")}<small> pts</small></strong></div>)}</div><div className="checkpoint-progress"><div className="progress-label"><span>GAMES PLAYED</span><strong>{runs.length}</strong></div><HostSetup/></div></section>
    <footer className="footer"><span>RRR <b>·</b> ROOYA FESTIVE 2027</span><span>Better together.</span><a href="#home">↑ TOP</a></footer>
    <AnimatePresence>{current&&<motion.div className="game-overlay" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} role="dialog" aria-modal="true" aria-label={current.title}><motion.section className={`quiz-panel ${current.panel}`} initial={{opacity:0,y:24,scale:.98}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:15}}>
      <div className="quiz-topbar"><Image src="/brand/rooya-logo-light.png" alt="Rooya" width={92} height={30}/><span className="quiz-live"><i/> {current.title.toUpperCase()}</span><button className="quiz-close" onClick={closeGame} aria-label="Close game"><X size={19}/></button></div>
      <current.Game onExit={closeGame}/>
    </motion.section></motion.div>}</AnimatePresence>
  </main>;
}
