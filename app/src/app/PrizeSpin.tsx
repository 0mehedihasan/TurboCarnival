"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChartNoAxesColumn,
  Clock,
  Gift,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
} from "lucide-react";
import { PALETTE, colorFor, randomInt, textOn } from "@/lib/games";

type SpinOption = {
  id: string;
  label: string;
  enabled: boolean;
  color?: string;
  weight?: number;
};

type DrawRecord = { id: string; label: string; at: number; color: string };

type SpinConfig = {
  title: string;
  options: SpinOption[];
  history: DrawRecord[];
  noRepeat: boolean;
};

const STORAGE_KEY = "rrr.pit-stop-spin.v1";

const DEFAULT_CONFIG: SpinConfig = {
  title: "Prize Spin",
  noRepeat: false,
  history: [],
  options: [
    { id: "default-1", label: "Rooya Swag", enabled: true },
    { id: "default-2", label: "Coffee Break", enabled: true },
    { id: "default-3", label: "Bonus Points", enabled: true },
    { id: "default-4", label: "Mystery Gift", enabled: true },
    { id: "default-5", label: "Snack Box", enabled: true },
    { id: "default-6", label: "Try Again", enabled: true },
  ],
};

const weightOf = (option: SpinOption) => Math.max(1, Math.min(99, Math.round(option.weight ?? 1)));

function safeColor(value: unknown): string | undefined {
  return typeof value === "string" && PALETTE.includes(value) ? value : undefined;
}

function sanitizeConfig(value: unknown): SpinConfig | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  if (!Array.isArray(raw.options)) return null;

  const seen = new Set<string>();
  const options: SpinOption[] = [];
  raw.options.forEach((item, index) => {
    const entry = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
    const label = typeof entry.label === "string" ? entry.label.slice(0, 48).trim() : "";
    if (!label) return;
    let id = typeof entry.id === "string" && entry.id ? entry.id : `imported-${index}`;
    if (seen.has(id)) id = `imported-${index}`;
    seen.add(id);
    options.push({
      id,
      label,
      enabled: entry.enabled !== false,
      color: safeColor(entry.color),
      weight: typeof entry.weight === "number" ? weightOf({ weight: entry.weight } as SpinOption) : 1,
    });
  });
  if (options.length < 2) return null;

  const history: DrawRecord[] = Array.isArray(raw.history)
    ? raw.history
        .map((item) => {
          const entry = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
          return {
            id: typeof entry.id === "string" ? entry.id : `draw-${Math.random().toString(36).slice(2)}`,
            label: typeof entry.label === "string" ? entry.label.slice(0, 48) : "",
            at: typeof entry.at === "number" ? entry.at : Date.now(),
            color: safeColor(entry.color) ?? PALETTE[0],
          };
        })
        .filter((record) => record.label)
        .slice(0, 40)
    : [];

  const title = typeof raw.title === "string" && raw.title.trim() ? raw.title.slice(0, 40) : DEFAULT_CONFIG.title;
  return { title, options, history, noRepeat: raw.noRepeat === true };
}

function newId(): string {
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function PrizeSpin({ onExit }: { onExit: () => void }) {
  // Mounted only after a click, so reading storage during the first render is safe.
  const [config, setConfig] = useState<SpinConfig>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return (saved && sanitizeConfig(JSON.parse(saved))) || DEFAULT_CONFIG;
    } catch {
      return DEFAULT_CONFIG; // a corrupt or unavailable store falls back to the defaults
    }
  });
  const [tab, setTab] = useState<"spin" | "edit" | "history">("spin");
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<SpinOption | null>(null);
  const [newLabel, setNewLabel] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const [jsonText, setJsonText] = useState(() => JSON.stringify(DEFAULT_CONFIG, null, 2));
  const [jsonError, setJsonError] = useState("");
  const pendingWinner = useRef<{ option: SpinOption; color: string } | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Storage can be unavailable (e.g. private mode); the wheel still works in memory.
    }
  }, [config]);

  const updateConfig = useCallback((updater: (current: SpinConfig) => SpinConfig) => {
    setConfig(updater);
    setResult(null);
    pendingWinner.current = null;
  }, []);

  const updateOption = useCallback((id: string, patch: Partial<SpinOption>) => {
    updateConfig((current) => ({
      ...current,
      options: current.options.map((option) => (option.id === id ? { ...option, ...patch } : option)),
    }));
  }, [updateConfig]);

  const addOption = () => {
    const label = newLabel.trim();
    if (!label) return;
    updateConfig((current) => ({
      ...current,
      options: [...current.options, { id: newId(), label, enabled: true, weight: 1 }],
    }));
    setNewLabel("");
  };

  const removeOption = (id: string) => {
    updateConfig((current) =>
      current.options.length <= 2 ? current : { ...current, options: current.options.filter((option) => option.id !== id) },
    );
  };

  const moveOption = (id: string, direction: -1 | 1) => {
    updateConfig((current) => {
      const from = current.options.findIndex((option) => option.id === id);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= current.options.length) return current;
      const options = [...current.options];
      [options[from], options[to]] = [options[to], options[from]];
      return { ...current, options };
    });
  };

  const cycleColor = (option: SpinOption) => {
    const currentIndex = option.color ? PALETTE.indexOf(option.color) : -1;
    const nextIndex = currentIndex + 1;
    updateOption(option.id, { color: nextIndex < PALETTE.length ? PALETTE[nextIndex] : undefined });
  };

  const applyJson = () => {
    try {
      const parsed = sanitizeConfig(JSON.parse(jsonText));
      if (!parsed) {
        setJsonError("The config needs at least two labelled options.");
        return;
      }
      updateConfig(() => parsed);
      setJsonError("");
    } catch {
      setJsonError("Invalid JSON — check the format and try again.");
    }
  };

  const activeOptions = config.options.filter((option) => option.enabled && option.label.trim());
  const totalWeight = activeOptions.reduce((sum, option) => sum + weightOf(option), 0);
  const segments = activeOptions.map((option, index) => {
    const start = activeOptions.slice(0, index).reduce((sum, item) => sum + weightOf(item), 0);
    const runningWeight = start + weightOf(option);
    return {
      option,
      index,
      weightEnd: runningWeight,
      startDeg: (start / totalWeight) * 360,
      endDeg: (runningWeight / totalWeight) * 360,
      centerDeg: ((start + runningWeight) / 2 / totalWeight) * 360,
    };
  });
  const segmentCount = activeOptions.length;
  const smallestSlice = segmentCount ? Math.min(...segments.map((segment) => segment.endDeg - segment.startDeg)) : 60;
  const labelFactor = Math.max(0.2, Math.min(0.31, (smallestSlice / 60) * 0.31));
  const fontFactor = 0.028 * Math.max(0.72, Math.min(1, smallestSlice / 60));

  const wheelBackground = segmentCount
    ? `conic-gradient(${segments
        .map((segment) => `${colorFor(segment.index, segmentCount, segment.option.color)} ${segment.startDeg.toFixed(3)}deg ${segment.endDeg.toFixed(3)}deg`)
        .join(",")})`
    : "conic-gradient(#385b75 0deg 360deg)";
  const dividerStops = segments.flatMap((segment) => {
    const lineStart = Math.max(segment.startDeg, segment.endDeg - 0.9);
    return [
      `transparent ${segment.startDeg.toFixed(3)}deg ${lineStart.toFixed(3)}deg`,
      `#ffffffdd ${lineStart.toFixed(3)}deg ${segment.endDeg.toFixed(3)}deg`,
    ];
  });
  const wheelDividers = segmentCount ? `conic-gradient(from 0deg, ${dividerStops.join(",")})` : "none";

  const spin = () => {
    if (spinning || result || segmentCount < 2) return;
    const draw = randomInt(totalWeight);
    const winner = segments.find((segment) => draw < segment.weightEnd) ?? segments[segments.length - 1];
    const pointerTarget = (360 - winner.centerDeg) % 360;
    const current = ((rotation % 360) + 360) % 360;
    const delta = (pointerTarget - current + 360) % 360;
    const turns = reduceMotion ? 1 : 6;

    pendingWinner.current = {
      option: winner.option,
      color: colorFor(winner.index, segmentCount, winner.option.color),
    };
    setSpinning(true);
    setRotation((value) => value + 360 * turns + delta);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== " " || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, button, [contenteditable='true']")) return;
      if (tab !== "spin" || spinning || result || segmentCount < 2) return;
      event.preventDefault();
      spin();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [tab, spinning, result, segmentCount, spin]);

  const onWheelComplete = () => {
    if (!pendingWinner.current) return;
    const { option, color } = pendingWinner.current;
    setResult(option);
    setConfig((current) => ({
      ...current,
      history: [{ id: newId(), label: option.label, at: Date.now(), color }, ...current.history].slice(0, 40),
    }));
    pendingWinner.current = null;
    setSpinning(false);
  };

  const removeWinner = () => {
    if (!result) return;
    const id = result.id;
    updateConfig((current) =>
      current.options.length <= 2 ? current : { ...current, options: current.options.filter((option) => option.id !== id) },
    );
  };

  const wheel = (
    <div className={`wheel-stage ${result ? "is-result" : ""}`}>
      <div className="wheel-pointer" aria-hidden="true" />
      <motion.div
        className="prize-wheel"
        animate={{ rotate: rotation }}
        transition={{ duration: reduceMotion ? 0.6 : 4.2, ease: [0.08, 0.82, 0.12, 1] }}
        onAnimationComplete={onWheelComplete}
        style={{ background: wheelBackground, ["--wheel-dividers" as string]: wheelDividers }}
        aria-hidden="true"
      >
        {segments.map((segment) => {
          const ink = textOn(colorFor(segment.index, segmentCount, segment.option.color));
          return (
            <span
              key={segment.option.id}
              style={{
                transform: `translate(-50%,-50%) rotate(${segment.centerDeg}deg) translateY(calc(var(--wheel-size) * -0.39)) rotate(${-segment.centerDeg}deg)`,
                width: `calc(var(--wheel-size) * ${labelFactor})`,
                fontSize: `calc(var(--wheel-size) * ${fontFactor})`,
                color: ink.color,
                textShadow: ink.textShadow,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {segment.option.label}
            </span>
          );
        })}
        <div className="wheel-hub">
          <Image src="/brand/rooya-logo-light.png" alt="" width={62} height={20} />
        </div>
      </motion.div>
      <span className="sr-only">Wheel options: {activeOptions.map((option) => option.label).join(", ")}.</span>
    </div>
  );

  const frequency = config.history.reduce<Record<string, number>>((counts, record) => {
    counts[record.label] = (counts[record.label] ?? 0) + 1;
    return counts;
  }, {});
  const topResults = Object.entries(frequency).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div className="spin-content">
      <div className="spin-tabs" role="tablist" aria-label="Pit Stop prize wheel views">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "spin"}
          className={`spin-tab ${tab === "spin" ? "active" : ""}`}
          disabled={spinning}
          onClick={() => setTab("spin")}
        >
          <RotateCw size={13} /> Spin
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "edit"}
          className={`spin-tab ${tab === "edit" ? "active" : ""}`}
          disabled={spinning}
          onClick={() => {
            setResult(null);
            setTab("edit");
          }}
        >
          <Pencil size={13} /> Edit options <span>({config.options.length})</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "history"}
          className={`spin-tab ${tab === "history" ? "active" : ""}`}
          onClick={() => setTab("history")}
        >
          <Clock size={13} /> History <span>({config.history.length})</span>
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {tab === "spin" && (
          <motion.div
            key="play"
            className="spin-play"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <div className="spin-heading">
              <p className="question-tag">ROOYA FESTIVE 2027</p>
              <h2>Pit Stop <em>{config.title}</em></h2>
              <p>One spin. One prize.</p>
            </div>
            {wheel}
            {result ? (
              <div className="prize-result" role="status">
                <div className="prize-result-icon"><Gift size={22} /></div>
                <div>
                  <span>YOUR PIT STOP PRIZE</span>
                  <strong>{result.label}</strong>
                </div>
                <div className="prize-result-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      if (config.noRepeat) {
                        removeWinner();
                        setTab("spin");
                      } else {
                        setResult(null);
                      }
                    }}
                  >
                    {config.noRepeat ? "Remove & spin again" : "Spin again"} <RotateCw size={14} />
                  </button>
                  {!config.noRepeat && config.options.length > 2 && (
                    <button type="button" className="secondary-button" onClick={removeWinner}>
                      Remove winner <Trash2 size={14} />
                    </button>
                  )}
                  <button type="button" className="secondary-button" onClick={onExit}>
                    Back to rally <ArrowLeft size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="spin-action-wrap">
                <p>
                  {spinning
                    ? "The wheel is rolling…"
                    : segmentCount < 2
                      ? "Add at least two options in Edit options to spin."
                      : "Ready to take your shot? Press Space to spin."}
                </p>
                <button
                  type="button"
                  className="primary-button spin-button"
                  onClick={spin}
                  disabled={spinning || segmentCount < 2}
                >
                  <RotateCw size={17} className={spinning ? "spin-icon" : ""} />
                  {spinning ? "Spinning" : "Spin for a prize"}
                </button>
              </div>
            )}
          </motion.div>
        )}

        {tab === "edit" && (
          <motion.div
            key="edit"
            className="spin-edit-layout"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            {wheel}
            <fieldset className="spin-editor" disabled={spinning}>
              <label className="spin-editor-title">
                <span>WHEEL TITLE</span>
                <input
                  type="text"
                  value={config.title}
                  maxLength={40}
                  aria-label="Wheel title"
                  onChange={(event) => updateConfig((current) => ({ ...current, title: event.target.value }))}
                />
              </label>

              <div className="spin-options-label">
                <span>PRIZE OPTIONS</span>
                <span>{activeOptions.length} active</span>
              </div>

              <div className="spin-option-list">
                {config.options.map((option, index) => (
                  <div className={`spin-option-row ${option.enabled ? "" : "is-off"}`} key={option.id}>
                    <input
                      type="checkbox"
                      checked={option.enabled}
                      aria-label={`Include ${option.label || `option ${index + 1}`}`}
                      onChange={(event) => updateOption(option.id, { enabled: event.target.checked })}
                    />
                    <input
                      type="text"
                      value={option.label}
                      maxLength={48}
                      placeholder={`Option ${index + 1}`}
                      aria-label={`Option ${index + 1} label`}
                      onChange={(event) => updateOption(option.id, { label: event.target.value })}
                    />
                    <input
                      className="spin-weight"
                      type="number"
                      min={1}
                      max={99}
                      value={option.weight ?? 1}
                      title="Relative chance: 1 = equal odds"
                      aria-label={`Weight for ${option.label || `option ${index + 1}`}`}
                      onChange={(event) => updateOption(option.id, { weight: weightOf({ weight: Number(event.target.value) } as SpinOption) })}
                    />
                    <button
                      type="button"
                      className={`spin-color ${option.color ? "" : "auto"}`}
                      style={{ backgroundColor: colorFor(index, config.options.length, option.color) }}
                      title="Cycle colour (auto → palette)"
                      aria-label={`Change colour for ${option.label || `option ${index + 1}`}`}
                      onClick={() => cycleColor(option)}
                    />
                    <button
                      type="button"
                      className="spin-mini"
                      disabled={index === 0}
                      aria-label={`Move ${option.label || `option ${index + 1}`} up`}
                      onClick={() => moveOption(option.id, -1)}
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className="spin-mini"
                      disabled={index === config.options.length - 1}
                      aria-label={`Move ${option.label || `option ${index + 1}`} down`}
                      onClick={() => moveOption(option.id, 1)}
                    >
                      <ArrowDown size={13} />
                    </button>
                    <button
                      type="button"
                      className="spin-mini spin-delete"
                      disabled={config.options.length <= 2}
                      aria-label={`Remove ${option.label || `option ${index + 1}`}`}
                      onClick={() => removeOption(option.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="spin-add-row">
                <input
                  type="text"
                  value={newLabel}
                  maxLength={48}
                  placeholder="New prize option"
                  aria-label="New prize option label"
                  onChange={(event) => setNewLabel(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addOption();
                    }
                  }}
                />
                <button type="button" className="secondary-button" onClick={addOption} disabled={!newLabel.trim()}>
                  <Plus size={14} /> Add
                </button>
              </div>

              <label className="spin-rule">
                <input
                  type="checkbox"
                  checked={config.noRepeat}
                  onChange={(event) => updateConfig((current) => ({ ...current, noRepeat: event.target.checked }))}
                />
                Remove the winner after each draw
              </label>

              <div className="spin-edit-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => {
                    if (!confirmReset) {
                      setConfirmReset(true);
                      return;
                    }
                    updateConfig(() => DEFAULT_CONFIG);
                    setConfirmReset(false);
                  }}
                >
                  <RotateCw size={13} /> {confirmReset ? "Confirm reset" : "Reset defaults"}
                </button>
              </div>

              <details
                className="spin-edit-advanced"
                onClick={() => {
                  setJsonText(JSON.stringify(config, null, 2));
                  setJsonError("");
                }}
              >
                <summary>Import / export JSON</summary>
                <textarea
                  className="spin-json"
                  value={jsonText}
                  spellCheck={false}
                  aria-label="Wheel configuration JSON"
                  onChange={(event) => setJsonText(event.target.value)}
                />
                <button type="button" className="secondary-button spin-json-apply" onClick={applyJson}>
                  Apply JSON
                </button>
                {jsonError && <p className="spin-json-error">{jsonError}</p>}
              </details>

              <p className="spin-hint">
                Weight sets relative chance (1 = equal). Draws are unbiased, and changes save on this device.
              </p>
            </fieldset>
          </motion.div>
        )}

        {tab === "history" && (
          <motion.div
            key="history"
            className="spin-history"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
          >
            <div className="spin-heading">
              <p className="question-tag">DRAW LOG</p>
              <h2>Spin <em>history</em></h2>
              <p>Recent results and how often each prize has come up.</p>
            </div>
            {config.history.length === 0 ? (
              <p className="spin-hint">No draws yet. Spin the wheel to start the log.</p>
            ) : (
              <>
                <div className="spin-history-list">
                  {config.history.map((record) => (
                    <div className="spin-history-row" key={record.id}>
                      <span className="spin-history-dot" style={{ backgroundColor: record.color }} />
                      <strong>{record.label}</strong>
                      <time>{new Date(record.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                    </div>
                  ))}
                </div>
                <div className="spin-history-summary">
                  <p><ChartNoAxesColumn size={13} /> MOST DRAWN</p>
                  {topResults.map(([label, count]) => <span key={label}>{label} <b>×{count}</b></span>)}
                </div>
                <button
                  type="button"
                  className="secondary-button spin-history-clear"
                  onClick={() => updateConfig((current) => ({ ...current, history: [] }))}
                >
                  <Trash2 size={14} /> Clear history
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
