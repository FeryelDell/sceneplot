import { useEffect, useState } from "react";
import { BEAT_TYPES, BEAT_TYPE_MAP, createBeat, findCastForBeat } from "./beatUtils";
import { IconArrowDown, IconArrowUp, IconPlus, IconX } from "./Icons";
import { ElasticSegmentedTabs, StudioSelect } from "./MotionPrimitives";

const BEAT_TAB_LABELS = {
  dialogue: "Dialogue",
  thought: "Thought",
  action: "Action",
  sfx: "SFX",
  ui: "UI",
};

const BEAT_TAB_OPTIONS = BEAT_TYPES.map((t) => ({
  id: t.id,
  label: BEAT_TAB_LABELS[t.id] || t.label,
  title: t.label,
}));

const PLACEHOLDERS = {
  dialogue: "Spoken line of dialogue",
  thought: "Internal monologue",
  action: "Stage direction",
  sfx: "Sound cue",
  ui: "Phone message, notification, or email body",
};

export default function BeatListEditor({ beats, cast, onChangeBeats, onOpenCast }) {
  const [expandedId, setExpandedId] = useState(() => beats[0]?.id || null);

  // If the currently expanded beat disappeared (e.g., switched nodes), expand the first beat
  useEffect(() => {
    if (beats.length === 0) {
      setExpandedId(null);
    } else if (!beats.some((b) => b.id === expandedId)) {
      setExpandedId(beats[0].id);
    }
  }, [beats, expandedId]);

  function handleAdd(type) {
    // Inherit the last spoken character so typing back-and-forth dialogue is faster
    const lastSpeaking = [...beats].reverse().find((b) => b.speaker?.trim());
    const defaults =
      type === "action" || type === "sfx"
        ? { speaker: "", characterId: "" }
        : type === "ui"
        ? { speaker: "Notification", characterId: "" }
        : {
            speaker: lastSpeaking?.speaker || cast[0]?.name || "Narrator",
            characterId: lastSpeaking?.characterId || cast[0]?.id || "",
          };

    const nextBeat = createBeat(type, defaults);
    onChangeBeats([...beats, nextBeat]);
    setExpandedId(nextBeat.id);
  }

  function handleUpdate(beatId, patch) {
    onChangeBeats(beats.map((b) => (b.id === beatId ? { ...b, ...patch } : b)));
  }

  function handleMove(index, direction) {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= beats.length) return;
    const copy = [...beats];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    onChangeBeats(copy);
  }

  function handleDelete(beatId) {
    onChangeBeats(beats.filter((b) => b.id !== beatId));
  }

  return (
    <div className="beat-editor-section">
      <div className="beat-editor-top">
        <span className="field-label tabular">
          Script lines ({beats.length} {beats.length === 1 ? "line" : "lines"})
        </span>
        <button type="button" onClick={onOpenCast} className="btn-ghost btn-sm" style={{ height: "28px", padding: "0 8px", fontSize: "12px" }}>
          Manage cast
        </button>
      </div>

      {/* Beat Accordion List */}
      {beats.length === 0 ? (
        <div className="beat-editor-empty">No lines yet. Add one below</div>
      ) : (
        <div className="beat-editor-list">
          {beats.map((beat, idx) => {
            const meta = BEAT_TYPE_MAP[beat.type] || BEAT_TYPE_MAP.dialogue;
            const matchedChar = findCastForBeat(beat, cast);
            const isExpanded = beat.id === expandedId;

            return (
              <div
                key={beat.id}
                className={`beat-editor-card ${isExpanded ? "expanded" : ""}`}
                style={{ borderLeftColor: matchedChar?.color || meta.color }}
              >
                {/* Compact Header Row */}
                <div
                  className="beat-editor-header"
                  onClick={() => setExpandedId(isExpanded ? null : beat.id)}
                >
                  <span className="beat-mini-badge" style={{ color: meta.color }}>
                    {meta.short}
                  </span>

                  <div className="beat-header-summary">
                    {meta.needsSpeaker && beat.speaker && (
                      <span className="beat-header-speaker">{beat.speaker}</span>
                    )}
                    <span>{beat.text || "(empty)"}</span>
                  </div>

                  {/* Reorder & Delete Controls */}
                  <div
                    className="beat-icon-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="beat-icon-btn"
                      onClick={() => handleMove(idx, -1)}
                      disabled={idx === 0}
                      title="Move line up"
                      aria-label="Move line up"
                    >
                      <IconArrowUp />
                    </button>
                    <button
                      type="button"
                      className="beat-icon-btn"
                      onClick={() => handleMove(idx, 1)}
                      disabled={idx === beats.length - 1}
                      title="Move line down"
                      aria-label="Move line down"
                    >
                      <IconArrowDown />
                    </button>
                    <button
                      type="button"
                      className="beat-icon-btn btn-danger"
                      onClick={() => handleDelete(beat.id)}
                      title="Delete line"
                      aria-label="Delete line"
                    >
                      <IconX />
                    </button>
                  </div>
                </div>

                {/* Expanded Beat Fields */}
                {isExpanded && (
                  <div className="beat-editor-body">
                    {/* Line Type Selector */}
                    <ElasticSegmentedTabs
                      options={BEAT_TAB_OPTIONS}
                      value={beat.type}
                      onChange={(nextType) => handleUpdate(beat.id, { type: nextType })}
                      ariaLabel="Line type"
                      size="sm"
                      fullWidth
                    />

                    {/* Speaker + Cast Picker (for Dialogue / Thought / UI) */}
                    {meta.needsSpeaker && (
                      <>
                        <div className="segmented-grid-2">
                          <StudioSelect
                            size="sm"
                            ariaLabel="Select cast speaker"
                            value={matchedChar?.id || ""}
                            placeholder="Custom"
                            options={[
                              { value: "", label: "Custom" },
                              ...cast.map((c) => ({
                                value: c.id,
                                label: c.name || "Unnamed",
                                swatch: c.color,
                              })),
                            ]}
                            onChange={(nextCharId) => {
                              const picked = cast.find((c) => c.id === nextCharId);
                              if (!picked) {
                                handleUpdate(beat.id, { characterId: "" });
                                return;
                              }
                              handleUpdate(beat.id, { characterId: picked.id, speaker: picked.name });
                            }}
                          />

                          <input
                            type="text"
                            placeholder={beat.type === "ui" ? "App or sender" : "Speaker"}
                            value={beat.speaker || ""}
                            onChange={(e) =>
                              handleUpdate(beat.id, { speaker: e.target.value, characterId: "" })
                            }
                          />
                        </div>

                        <input
                          type="text"
                          placeholder={
                            beat.type === "ui"
                              ? "Header or channel (SMS, Stream chat)"
                              : "Delivery cue (quietly, off-screen)"
                          }
                          value={beat.delivery || ""}
                          onChange={(e) => handleUpdate(beat.id, { delivery: e.target.value })}
                        />
                      </>
                    )}

                    <textarea
                      rows={3}
                      placeholder={PLACEHOLDERS[beat.type] || "Line text"}
                      value={beat.text || ""}
                      onChange={(e) => handleUpdate(beat.id, { text: e.target.value })}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Quick-Add Beat Strip */}
      <div className="beat-quick-add">
        {BEAT_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleAdd(t.id)}
            className="beat-quick-btn"
          >
            <IconPlus />
            <span>{t.label.split(" ")[0]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
