"use client";

import { useRef, useState } from "react";
import { Plus, Settings2, Trash2, X } from "lucide-react";
import { clearRuns, saveTeams, useRuns, useTeams, type Team } from "@/lib/event";

export default function HostSetup() {
  const teams = useTeams(), runs = useRuns();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<Team[]>([]);
  const [confirming, setConfirming] = useState(false);
  const open = () => { setDraft(teams); setConfirming(false); dialogRef.current?.showModal(); };
  const close = () => dialogRef.current?.close();

  return (
    <>
      <button className="host-open" onClick={open}><Settings2 size={15} /> Host setup</button>
      <dialog className="host-dialog" ref={dialogRef} aria-labelledby="host-title">
        <form onSubmit={(e) => { e.preventDefault(); saveTeams(draft.map((t) => ({ ...t, name: t.name.trim() }))); close(); }}>
          <header><h2 id="host-title">Host setup</h2><button type="button" onClick={close} aria-label="Close host setup"><X size={18} /></button></header>
          <h3>Teams</h3>
          {draft.map((team, i) => (
            <div className="host-team" key={team.id}>
              <input value={team.name} required pattern=".*\S.*" title="Enter a team name" maxLength={24} aria-label={`Team ${i + 1} name`}
                onChange={(e) => setDraft(draft.map((t) => t.id === team.id ? { ...t, name: e.target.value } : t))} />
              <button type="button" disabled={draft.length === 1} onClick={() => setDraft(draft.filter((t) => t.id !== team.id))} aria-label={`Remove ${team.name || `team ${i + 1}`}`}><Trash2 size={16} /></button>
            </div>
          ))}
          <button type="button" className="host-add" onClick={() => setDraft([...draft, { id: `team-${Date.now()}`, name: "" }])}><Plus size={16} /> Add team</button>
          <p>Renaming a team keeps its points. Removing a team drops its points from the standings.</p>
          <button className="host-save">Save teams</button>
          <h3>Scores</h3>
          <p>{runs.length} {runs.length === 1 ? "score" : "scores"} saved on this device.</p>
          {confirming ? (
            <div className="host-confirm">
              <button type="button" className="danger" onClick={() => { clearRuns(); setConfirming(false); }}>Yes, delete all scores</button>
              <button type="button" onClick={() => setConfirming(false)}>Keep them</button>
            </div>
          ) : <button type="button" className="danger" disabled={!runs.length} onClick={() => setConfirming(true)}>Clear all scores</button>}
        </form>
      </dialog>
    </>
  );
}
