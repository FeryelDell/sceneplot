import { useEffect, useState } from "react";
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

export default function DialogueNode({ id, data, selected }) {
  const updateNodeInternals = useUpdateNodeInternals();
  const [showAllBeats, setShowAllBeats] = useState(false);

  const beats = getNodeBeats(data);
  const visibleBeats = showAllBeats ? beats : beats.slice(0, PREVIEW_LIMIT);
  const hiddenBeatCount = Math.max(0, beats.length - PREVIEW_LIMIT);
  const castList = data._cast || [];

  const choices = data.choices || [];
  const tags = data.tags || [];
  const kind = KIND_META[data.kind] || KIND_META.dialogue;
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
      style={{ "--node-kind-color": kind.color }}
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
          {data.mood && <span className="node-banner-mood">{data.mood}</span>}
        </div>
      )}

      {/* Header: Avatar + Scene Title / Lead Speaker + Quiet Kind Cue */}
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
                {beats.length} {beats.length === 1 ? "beat" : "beats"}
              </div>
            )}
          </div>
        </div>

        <div className="node-header-meta">
          {!data.title && beats.length > 1 && (
            <span className="node-meta-text">{beats.length}×</span>
          )}
          {!data.image && data.mood && (
            <span className="node-meta-text">{data.mood}</span>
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

      {/* Multi-Beat Script Body */}
      <div className="beat-stack">
        {visibleBeats.length === 0 ? (
          <div className="beat-empty">Add a script beat</div>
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
                : `${hiddenBeatCount} more ${hiddenBeatCount === 1 ? "beat" : "beats"}`}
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

      {/* Branching Choices OR Ending Tag OR Linear Right Handle */}
      {choices.length > 0 ? (
        <div className="node-choices">
          {choices.map((choice) => (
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
                className="node-handle node-handle-choice"
              />
            </div>
          ))}
        </div>
      ) : isEnding ? (
        <div className="node-ending-bar">
          <IconSquareStop />
          <span>End of branch</span>
        </div>
      ) : (
        <Handle
          type="source"
          position={Position.Right}
          className="node-handle node-handle-source"
        />
      )}

      {/* Slide-out Quick-Add Connected Scene button (appears outside right border when selected) */}
      {!isEnding && (
        <button
          type="button"
          className={`nodrag nopan node-quick-add-btn t-press ${selected ? "is-visible" : ""}`.trim()}
          title="Add connected scene"
          aria-label="Add connected scene"
          tabIndex={selected ? 0 : -1}
          onMouseDown={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            data.onQuickAddConnected?.(id);
          }}
        >
          <IconPlus size={15} />
        </button>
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
