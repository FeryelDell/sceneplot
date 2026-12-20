import { useCallback, useEffect, useRef, useState } from "react";
import { Handle, Position, useUpdateNodeInternals } from "@xyflow/react";
import { BEAT_TYPE_MAP, findCastForBeat, getNodeBeats, getNodeLeadSpeaker } from "./beatUtils";
import {
  IconChevronDown,
  IconChevronRight,
  IconChevronUp,
  IconCornerDownRight,
  IconMapPin,
  IconNote,
  IconPlus,
  IconSquareStop,
  IconVolume,
} from "./Icons";
import { IconSwap, TextSwap } from "./MotionPrimitives";
import { handleSheenMove } from "./motionUtils";

const PREVIEW_LIMIT = 3;

const KIND_META = {
  dialogue: { label: "Dialogue", color: "var(--kind-dialogue)" },
  narration: { label: "Narration", color: "var(--kind-narration)" },
  action: { label: "Action", color: "var(--kind-action)" },
  ending: { label: "Ending", color: "var(--kind-ending)" },
};

const MOOD_COLORS = {
  angry: "#E5484D",
  tense: "#F07B3F",
  mysterious: "#9D7BFF",
  hopeful: "#4EC99B",
  melancholic: "#5B8DEF",
  urgent: "#FF6B4A",
  sarcastic: "#94D15A",
};

function MoodGlyph({ mood }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {mood === "angry" && <path d="M8 2.2c2.1 2.2 3.8 4 3.8 6.4a3.8 3.8 0 1 1-7.6 0c0-1.6.9-3.1 1.9-4.1.2 1.2.9 1.9 1.6 2.1-.2-1.6.1-3.1.3-4.4Z" />}
      {mood === "tense" && <path d="M1.8 8.5h2.5l1.6-4 2.4 7 1.8-4.5 1.3 1.5h2.8" />}
      {mood === "mysterious" && <path d="M12.6 10.2A5 5 0 0 1 5.8 3.4a5.2 5.2 0 1 0 6.8 6.8Z" />}
      {mood === "hopeful" && <path d="M8 2.2 9.4 6.6 13.8 8 9.4 9.4 8 13.8 6.6 9.4 2.2 8 6.6 6.6 8 2.2Z" />}
      {mood === "melancholic" && <path d="M8 2.4C6 5.3 4.4 7.5 4.4 9.7a3.6 3.6 0 1 0 7.2 0C11.6 7.5 10 5.3 8 2.4Z" />}
      {mood === "urgent" && <path d="M9.2 1.8 3.8 9h4l-1 5.2L12.2 7h-4l1-5.2Z" />}
      {mood === "sarcastic" && <path d="M3 10.2c2.2 1.8 7.8 1.6 10-1.4M5 5.4l1.5 1M11 4.8l-1.5 1.2" />}
      {!MOOD_COLORS[mood] && <circle cx="8" cy="8" r="3" />}
    </svg>
  );
}

export default function DialogueNode({ id, data, selected }) {
  const updateNodeInternals = useUpdateNodeInternals();
  const [showAllBeats, setShowAllBeats] = useState(false);
  const [hoveredPort, setHoveredPort] = useState(null);
  const hoverCloseTimerRef = useRef(null);

  const openSpawnPort = useCallback((portKey) => {
    clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = null;
    setHoveredPort(portKey);
  }, []);

  const scheduleCloseSpawn = useCallback(() => {
    clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = setTimeout(() => {
      setHoveredPort(null);
    }, 150);
  }, []);

  const closeSpawnImmediately = useCallback(() => {
    clearTimeout(hoverCloseTimerRef.current);
    hoverCloseTimerRef.current = null;
    setHoveredPort(null);
  }, []);

  useEffect(() => {
    return () => clearTimeout(hoverCloseTimerRef.current);
  }, []);

  const beats = getNodeBeats(data);
  const visibleBeats = showAllBeats ? beats : beats.slice(0, PREVIEW_LIMIT);
  const hiddenBeatCount = Math.max(0, beats.length - PREVIEW_LIMIT);
  const castList = data._cast || [];

  const choices = data.choices || [];
  const tags = data.tags || [];
  const kind = KIND_META[data.kind] || KIND_META.dialogue;
  const moodKey = (data.mood || "").trim().toLowerCase();
  const moodColor = MOOD_COLORS[moodKey] || "";
  const isEnding = data.kind === "ending";
  const isCollapsed = Boolean(data.collapsed);
  const descendantCount = data.descendantCount || 0;
  const hasChildren = descendantCount > 0;
  const leadSpeaker = getNodeLeadSpeaker(data);

  useEffect(() => {
    updateNodeInternals(id);
  }, [id, beats.length, showAllBeats, choices.length, data.kind, data.image, isCollapsed, updateNodeInternals]);

  const cardClasses = [
    "story-node",
    "has-sheen",
    selected ? "is-selected" : "",
    isCollapsed && hasChildren ? "is-collapsed-stack" : "",
    data.searchMatch ? "is-search-match" : "",
    data.searchActive ? "is-search-active" : "",
    data.searchDimmed ? "is-search-dimmed" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={cardClasses}
      data-mood={moodColor ? moodKey : undefined}
      style={{
        "--node-kind-color": kind.color,
        ...(moodColor ? { "--mood-color": moodColor } : {}),
      }}
      onMouseMove={handleSheenMove}
    >
      <span className="card-sheen" aria-hidden="true" />
      {/* Incoming wire anchor (Left — Horizontal Flow) */}
      <Handle type="target" position={Position.Left} className="node-handle" />

      {/* Optional Scene Artwork / Game Screenshot Banner */}
      {data.image && (
        <div className="node-banner">
          <img
            src={data.image}
            alt={data.title || data.speaker || "Scene preview"}
          />
          {data.mood && (
            <span className={`node-banner-mood ${moodColor ? "has-mood-color" : ""}`.trim()}>
              <MoodGlyph mood={moodKey} />
              <span>{data.mood}</span>
            </span>
          )}
        </div>
      )}

      {/* Header: Avatar + Scene Title / Lead Speaker + Quiet Kind Cue & Mood Chip */}
      <div className="node-header">
        <div className="node-header-lead">
          {data.castAvatar ? (
            <img
              src={data.castAvatar}
              alt={data.speaker || "Speaker"}
              className="node-avatar"
              style={{ borderColor: data.castColor || "var(--border-strong)" }}
            />
          ) : data.castColor ? (
            <span
              className="node-avatar node-avatar-fallback"
              style={{
                borderColor: data.castColor,
                color: data.castColor,
              }}
            >
              {(data.speaker || "?").charAt(0).toUpperCase()}
            </span>
          ) : null}

          <div className="node-title-block">
            <div className="node-title">{data.title || leadSpeaker}</div>
            {data.title && (
              <div className="node-subtitle">
                {beats.length} {beats.length === 1 ? "line" : "lines"}
              </div>
            )}
          </div>
        </div>

        <div className="node-header-meta">
          {!data.title && beats.length > 1 && (
            <span className="node-meta-text">{beats.length}×</span>
          )}
          {!data.image && data.mood && (
            <span className={`node-mood-pill ${moodColor ? "has-mood-color" : ""}`.trim()}>
              <MoodGlyph mood={moodKey} />
              <span>{data.mood}</span>
            </span>
          )}
          <span className="node-kind-cue">
            <span className="kind-dot" style={{ background: kind.color }} />
            <span>{kind.label}</span>
          </span>
        </div>
      </div>

      {/* Location & Audio Cue Strip */}
      {(data.location || data.audioCue) && (
        <div className="node-cue-strip">
          {data.location && (
            <span className="node-cue-item">
              <IconMapPin />
              <span>{data.location}</span>
            </span>
          )}
          {data.audioCue && (
            <span className="node-cue-item">
              <IconVolume />
              <span>{data.audioCue}</span>
            </span>
          )}
        </div>
      )}

      {/* Multi-Line Script Body */}
      <div className="beat-stack">
        {visibleBeats.length === 0 ? (
          <div className="beat-empty">Add a script line</div>
        ) : (
          visibleBeats.map((beat) => {
            const bMeta = BEAT_TYPE_MAP[beat.type] || BEAT_TYPE_MAP.dialogue;
            const char = findCastForBeat(beat, castList);
            const speakerColor = char?.color || bMeta.color;

            if (beat.type === "action") {
              return (
                <div key={beat.id} className="beat-item beat-action">
                  {beat.text || "Stage direction"}
                </div>
              );
            }

            if (beat.type === "sfx") {
              return (
                <div key={beat.id} className="beat-item beat-sfx">
                  <span className="beat-sfx-label">SFX</span>
                  <span>{beat.text || "Sound cue"}</span>
                </div>
              );
            }

            if (beat.type === "ui") {
              return (
                <div key={beat.id} className="beat-item beat-ui">
                  <div className="beat-ui-header">
                    <span>{beat.speaker || "UI"}</span>
                    {beat.delivery && (
                      <span className="beat-ui-delivery">· {beat.delivery}</span>
                    )}
                  </div>
                  <div>{beat.text || "Message text"}</div>
                </div>
              );
            }

            if (beat.type === "thought") {
              return (
                <div key={beat.id} className="beat-item beat-thought">
                  <div className="beat-speaker-line">
                    <span className="beat-speaker-name">
                      <span className="speaker-tick" style={{ background: speakerColor }} />
                      <span>{beat.speaker || "Inner thought"}</span>
                    </span>
                    <span className="beat-delivery">
                      {beat.delivery || "thinking"}
                    </span>
                  </div>
                  <div>{beat.text || "..."}</div>
                </div>
              );
            }

            // Default: Spoken Dialogue
            return (
              <div key={beat.id} className="beat-item">
                <div className="beat-speaker-line">
                  <span className="beat-speaker-name">
                    <span className="speaker-tick" style={{ background: speakerColor }} />
                    <span>{beat.speaker || "Character"}</span>
                  </span>
                  {beat.delivery && (
                    <span className="beat-delivery">{beat.delivery}</span>
                  )}
                </div>
                <div>{beat.text || "..."}</div>
              </div>
            );
          })
        )}

        {hiddenBeatCount > 0 && (
          <button
            type="button"
            className="nodrag nopan beat-expand-btn"
            onClick={(e) => {
              e.stopPropagation();
              setShowAllBeats((prev) => !prev);
            }}
          >
            {showAllBeats ? <IconChevronUp /> : <IconChevronDown />}
            <span>
              {showAllBeats
                ? "Show compact preview"
                : `${hiddenBeatCount} more ${hiddenBeatCount === 1 ? "line" : "lines"}`}
            </span>
          </button>
        )}
      </div>

      {/* Tags & Director Note */}
      {(tags.length > 0 || data.notes) && (
        <div className="node-meta-section">
          {tags.length > 0 && (
            <div className="node-tag-list">
              {tags.map((tag, idx) => (
                <span key={`${tag}-${idx}`} className="node-tag">
                  #{tag}
                </span>
              ))}
            </div>
          )}

          {data.notes && (
            <div className="node-director-note">
              <IconNote />
              <span className="node-director-note-text">{data.notes}</span>
            </div>
          )}
        </div>
      )}

      {/* Branching Choices OR Ending Tag OR Linear Right Handle with Hover-to-Spawn */}
      {choices.length > 0 ? (
        <div className="node-choices">
          {choices.map((choice) => {
            const isPortOpen = hoveredPort === choice.id;
            return (
              <div key={choice.id} className="node-choice-row">
                <span className="node-choice-icon">
                  <IconCornerDownRight />
                </span>
                <span>{choice.text || "Empty choice"}</span>
                {choice.condition && (
                  <span className="node-choice-condition">{choice.condition}</span>
                )}
                <Handle
                  type="source"
                  position={Position.Right}
                  id={choice.id}
                  className={`node-handle node-handle-choice ${isPortOpen ? "is-spawn-hovered" : ""}`.trim()}
                  onMouseEnter={() => openSpawnPort(choice.id)}
                  onMouseLeave={scheduleCloseSpawn}
                  onMouseDown={closeSpawnImmediately}
                />
                <div
                  className={`nodrag nopan node-spawn-flyout node-spawn-flyout--choice ${isPortOpen ? "is-open" : ""}`.trim()}
                  onMouseEnter={() => openSpawnPort(choice.id)}
                  onMouseLeave={scheduleCloseSpawn}
                >
                  <span className="node-spawn-stub" aria-hidden="true" />
                  <button
                    type="button"
                    className="nodrag nopan node-spawn-pill t-press"
                    tabIndex={isPortOpen ? 0 : -1}
                    aria-label={`Add connected scene for ${choice.text || "choice"}`}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                    }}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      closeSpawnImmediately();
                      data.onQuickAddConnected?.(id, choice.id);
                    }}
                  >
                    <IconPlus size={13} />
                    <span>Add scene</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : isEnding ? (
        <div className="node-ending-bar">
          <IconSquareStop />
          <span>End of branch</span>
        </div>
      ) : (
        <>
          <Handle
            type="source"
            position={Position.Right}
            className={`node-handle node-handle-source ${hoveredPort === "default" ? "is-spawn-hovered" : ""}`.trim()}
            onMouseEnter={() => openSpawnPort("default")}
            onMouseLeave={scheduleCloseSpawn}
            onMouseDown={closeSpawnImmediately}
          />
          <div
            className={`nodrag nopan node-spawn-flyout ${hoveredPort === "default" ? "is-open" : ""}`.trim()}
            onMouseEnter={() => openSpawnPort("default")}
            onMouseLeave={scheduleCloseSpawn}
          >
            <span className="node-spawn-stub" aria-hidden="true" />
            <button
              type="button"
              className="nodrag nopan node-spawn-pill t-press"
              tabIndex={hoveredPort === "default" ? 0 : -1}
              aria-label="Add connected scene"
              onMouseDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
              }}
              onClick={(e) => {
                e.stopPropagation();
                closeSpawnImmediately();
                data.onQuickAddConnected?.(id, null);
              }}
            >
              <IconPlus size={13} />
              <span>Add scene</span>
            </button>
          </div>
        </>
      )}

      {/* Mindmap Branch Collapse / Expand Bar */}
      {hasChildren && (
        <div className={`node-collapse-bar ${isCollapsed ? "is-collapsed" : ""}`}>
          <button
            type="button"
            className={`nodrag nopan node-collapse-btn t-press ${isCollapsed ? "is-collapsed" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              data.onToggleCollapse?.(id);
            }}
          >
            <IconSwap
              state={isCollapsed ? "b" : "a"}
              iconA={<IconChevronDown />}
              iconB={<IconChevronRight />}
            />
            <TextSwap
              text={
                isCollapsed
                  ? `Expand (${descendantCount})`
                  : `Collapse (${descendantCount})`
              }
            />
          </button>
        </div>
      )}
    </div>
  );
}
