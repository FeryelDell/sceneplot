import { useEffect, useState } from "react";
import BeatListEditor from "./BeatListEditor";
import { getNodeBeats, getNodeLeadSpeaker } from "./beatUtils";
import { compressImageToDataUrl } from "./imageUtils";
import MediaPositionPicker from "./MediaPositionPicker";
import { MoodGlyph, NodeKindGlyph, NodeMoodAtmosphere } from "./DialogueNode";
import {
  IconChevronLeft,
  IconChevronRight,
  IconPlus,
  IconUpload,
  IconX,
} from "./Icons";
import { StudioSelect } from "./MotionPrimitives";
import { useAnimatedPresence } from "./motionUtils";

const NODE_KINDS = [
  { id: "dialogue", label: "Dialogue" },
  { id: "narration", label: "Narration" },
  { id: "action", label: "Action" },
  { id: "ending", label: "Ending" },
];

const MOOD_OPTIONS = [
  { value: "", label: "None" },
  { value: "Neutral", label: "Neutral", swatch: "#8B96AA" },
  { value: "Tense", label: "Tense", swatch: "#F07B3F" },
  { value: "Mysterious", label: "Mysterious", swatch: "#9D7BFF" },
  { value: "Angry", label: "Angry", swatch: "#E5484D" },
  { value: "Cold", label: "Cold / Distant", swatch: "#A8DCFF" },
  { value: "Hopeful", label: "Hopeful", swatch: "#4EC99B" },
  { value: "Melancholic", label: "Melancholic", swatch: "#5B8DEF" },
  { value: "Urgent", label: "Urgent", swatch: "#FF6B4A" },
  { value: "Sarcastic", label: "Sarcastic", swatch: "#94D15A" },
];

const MOOD_COLOR_MAP = {
  cold: "#A8DCFF",
  angry: "#F04D4D",
  tense: "#F07B3F",
  mysterious: "#9D7BFF",
  hopeful: "#4EC99B",
  melancholic: "#5B8DEF",
  urgent: "#FF6B4A",
  sarcastic: "#94D15A",
};

/**
 * Calm, spacious n8n-style Scene Studio Modal opened by double-clicking any scene card
 * (or clicking "Open studio" in the right Inspector).
 * Left column (~60%): Full BeatListEditor writing room.
 * Right column (~40%): Node Type, Mood + live mini preview, Artwork/Staging, Choices.
 */
export default function SceneStudioModal({
  open = false,
  node = null,
  cast = [],
  prevNode = null,
  nextNode = null,
  onJumpToNode,
  onUpdateNodeData,
  onAddChoice,
  onChoiceTextChange,
  onChoiceConditionChange,
  onDeleteChoice,
  onOpenCast,
  onClose,
}) {
  const { mounted, stateClass } = useAnimatedPresence(open && Boolean(node), "--modal-close-dur", 150);
  const [imageError, setImageError] = useState("");

  useEffect(() => {
    if (!open || !node) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose?.();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, node, onClose]);

  if (!mounted || !node) return null;

  const data = node.data || {};
  const kindKey = data.kind || "dialogue";
  const moodKey = (data.mood || "").trim().toLowerCase();
  const moodColor = MOOD_COLOR_MAP[moodKey] || "";
  const beats = getNodeBeats(data);
  const choices = data.choices || [];

  async function handleArtworkUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError("");
    try {
      const compressedDataUrl = await compressImageToDataUrl(file);
      onUpdateNodeData(node.id, (d) => ({ ...d, image: compressedDataUrl }));
    } catch (err) {
      setImageError(err?.message || "Could not upload image.");
    } finally {
      e.target.value = "";
    }
  }

  return (
    <div className={`modal-backdrop ${stateClass}`.trim()} onClick={onClose}>
      <div
        className={`studio-modal t-modal ${stateClass}`.trim()}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Scene Studio"
      >
        {/* Top Studio Header Bar */}
        <div className="studio-modal-header">
          <div className="studio-modal-header-left">
            <span
              className="studio-kind-badge"
              style={{ "--studio-kind-color": `var(--kind-${kindKey})` }}
            >
              <NodeKindGlyph kind={kindKey} size={14} />
              <span>{NODE_KINDS.find((k) => k.id === kindKey)?.label || "Dialogue"}</span>
            </span>

            <input
              type="text"
              value={data.title || ""}
              onChange={(e) =>
                onUpdateNodeData(node.id, (d) => ({ ...d, title: e.target.value }))
              }
              placeholder={getNodeLeadSpeaker(data) || "Untitled scene"}
              aria-label="Scene title"
              className="studio-title-input"
            />

            {data.mood && (
              <span
                className={`node-mood-pill ${moodColor ? "has-mood-color" : ""}`.trim()}
                style={moodColor ? { "--mood-color": moodColor } : undefined}
              >
                <MoodGlyph mood={moodKey} />
                <span>{data.mood}</span>
              </span>
            )}
          </div>

          <div className="studio-modal-header-right">
            <div className="studio-jump-group" role="group" aria-label="Adjacent connected scenes">
              <button
                type="button"
                className="btn-secondary btn-sm t-press studio-jump-btn"
                disabled={!prevNode}
                onClick={() => prevNode && onJumpToNode?.(prevNode.id)}
                title={
                  prevNode
                    ? `Previous scene: ${prevNode.data?.title || getNodeLeadSpeaker(prevNode.data)}`
                    : "No previous connected scene"
                }
              >
                <IconChevronLeft size={14} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                className="btn-secondary btn-sm t-press studio-jump-btn"
                disabled={!nextNode}
                onClick={() => nextNode && onJumpToNode?.(nextNode.id)}
                title={
                  nextNode
                    ? `Next scene: ${nextNode.data?.title || getNodeLeadSpeaker(nextNode.data)}`
                    : "No next connected scene"
                }
              >
                <span>Next</span>
                <IconChevronRight size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="btn-ghost btn-icon t-press t-press--icon"
              aria-label="Close Scene Studio"
              title="Close (Esc)"
            >
              <IconX />
            </button>
          </div>
        </div>

        {/* Two-Column Split Body: Writing Room (~60%) + Staging & Branching (~40%) */}
        <div className="studio-modal-body">
          {/* Left Column: Dedicated Writing Room */}
          <section className="studio-writing-pane" aria-label="Script writing room">
            <BeatListEditor
              beats={beats}
              cast={cast}
              onOpenCast={onOpenCast}
              onChangeBeats={(nextBeats) => {
                const firstWithChar = nextBeats.find((b) => b.characterId);
                onUpdateNodeData(node.id, (d) => ({
                  ...d,
                  beats: nextBeats,
                  speaker: getNodeLeadSpeaker({ ...d, beats: nextBeats }),
                  characterId: firstWithChar?.characterId || "",
                }));
              }}
            />
          </section>

          {/* Right Column: Staging, Mood, Media & Branching */}
          <aside className="studio-staging-pane" aria-label="Scene staging and branching">
            {/* Card 1: Node Type + Mood + Live Mini Mood Preview */}
            <div className="inspector-card">
              <div className="field">
                <span className="field-label">Node type</span>
                <div className="segmented-grid-2">
                  {NODE_KINDS.map((k) => {
                    const isActive = kindKey === k.id;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        data-kind={k.id}
                        style={{ "--btn-kind-color": `var(--kind-${k.id})` }}
                        onClick={() => onUpdateNodeData(node.id, (d) => ({ ...d, kind: k.id }))}
                        className={`segment-btn segment-btn-kind t-press ${isActive ? "is-active" : ""}`}
                      >
                        <span className="segment-kind-icon" aria-hidden="true">
                          <NodeKindGlyph kind={k.id} size={15} />
                        </span>
                        <span>{k.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <span className="field-label">Mood atmosphere</span>
                <StudioSelect
                  ariaLabel="Scene mood"
                  value={data.mood || ""}
                  options={MOOD_OPTIONS}
                  placeholder="None"
                  onChange={(nextMood) =>
                    onUpdateNodeData(node.id, (d) => ({ ...d, mood: nextMood }))
                  }
                />
              </div>

              {/* Live Mini Mood Preview Strip */}
              <div
                className="studio-mood-preview"
                style={moodColor ? { "--mood-color": moodColor } : undefined}
              >
                <div className="studio-mood-preview-bg" aria-hidden="true">
                  <NodeMoodAtmosphere mood={moodKey} />
                </div>
                <div className="studio-mood-preview-copy">
                  <span className="studio-mood-preview-label">
                    {data.mood ? (
                      <>
                        <MoodGlyph mood={moodKey} />
                        <span>{data.mood} atmosphere active</span>
                      </>
                    ) : (
                      <span>No mood atmosphere</span>
                    )}
                  </span>
                  <span className="studio-mood-preview-count tabular">
                    {beats.length} {beats.length === 1 ? "line" : "lines"}
                  </span>
                </div>
              </div>
            </div>

            {/* Card 2: Artwork, Location, Audio Cue, Tags, Director Notes */}
            <div className="inspector-card">
              <div className="field">
                <span className="field-label">Scene artwork</span>
                {data.image ? (
                  <MediaPositionPicker
                    src={data.image}
                    position={data.imagePosition}
                    onChange={(nextPos) =>
                      onUpdateNodeData(node.id, (d) => ({ ...d, imagePosition: nextPos }))
                    }
                    onRemove={() =>
                      onUpdateNodeData(node.id, (d) => ({
                        ...d,
                        image: "",
                        imagePosition: { x: 50, y: 50 },
                      }))
                    }
                  />
                ) : (
                  <label className="upload-dropzone studio-upload-compact">
                    <span className="upload-dropzone-cta">
                      <IconUpload />
                      <span>Upload artwork</span>
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleArtworkUpload}
                      style={{ display: "none" }}
                    />
                  </label>
                )}
                {imageError && <span className="field-error">{imageError}</span>}
                <input
                  type="url"
                  placeholder="Or paste image URL"
                  value={data.image?.startsWith("data:") ? "" : data.image || ""}
                  onChange={(e) =>
                    onUpdateNodeData(node.id, (d) => ({ ...d, image: e.target.value }))
                  }
                />
              </div>

              <div className="studio-meta-grid">
                <label className="field">
                  <span className="field-label">Location</span>
                  <input
                    type="text"
                    placeholder="Old House · Basement"
                    value={data.location || ""}
                    onChange={(e) =>
                      onUpdateNodeData(node.id, (d) => ({ ...d, location: e.target.value }))
                    }
                  />
                </label>

                <label className="field">
                  <span className="field-label">Audio cue</span>
                  <input
                    type="text"
                    placeholder="rain_loop.wav"
                    value={data.audioCue || ""}
                    onChange={(e) =>
                      onUpdateNodeData(node.id, (d) => ({ ...d, audioCue: e.target.value }))
                    }
                  />
                </label>
              </div>

              <label className="field">
                <span className="field-label">Tags (comma separated)</span>
                <input
                  type="text"
                  placeholder="Act I, Crossroads, Investigation"
                  value={(data.tags || []).join(", ")}
                  onChange={(e) =>
                    onUpdateNodeData(node.id, (d) => ({
                      ...d,
                      tags: e.target.value
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean),
                    }))
                  }
                />
              </label>

              <label className="field">
                <span className="field-label">Director notes</span>
                <textarea
                  rows={2}
                  placeholder="Camera angle, VFX cue, cutscene trigger"
                  value={data.notes || ""}
                  onChange={(e) =>
                    onUpdateNodeData(node.id, (d) => ({ ...d, notes: e.target.value }))
                  }
                  style={{ resize: "vertical" }}
                />
              </label>
            </div>

            {/* Card 3: Branch Outputs / Choices */}
            <div className="inspector-card">
              <div className="field" style={{ gap: "10px" }}>
                <div className="inspector-head">
                  <span className="field-label">Branch outputs ({choices.length})</span>
                  <button
                    type="button"
                    onClick={() => onAddChoice?.(node.id)}
                    className="btn-secondary btn-sm t-press"
                  >
                    <IconPlus size={14} />
                    <span>Add choice</span>
                  </button>
                </div>

                {choices.length === 0 ? (
                  <p className="inspector-empty-text">
                    No choices yet. Without choices, this scene flows linearly from its right port.
                  </p>
                ) : (
                  choices.map((choice) => (
                    <div key={choice.id} className="choice-editor-card">
                      <div className="choice-editor-row">
                        <input
                          type="text"
                          placeholder="Choice text"
                          value={choice.text}
                          onChange={(e) =>
                            onChoiceTextChange?.(node.id, choice.id, e.target.value)
                          }
                          style={{ flex: 1 }}
                        />
                        <button
                          type="button"
                          onClick={() => onDeleteChoice?.(node.id, choice.id)}
                          className="btn-danger btn-icon"
                          title="Remove choice"
                          aria-label="Remove choice"
                        >
                          <IconX />
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Tag or condition (Keycard, Open door)"
                        value={choice.condition || ""}
                        onChange={(e) =>
                          onChoiceConditionChange?.(node.id, choice.id, e.target.value)
                        }
                        style={{ fontFamily: "var(--font-mono)", fontSize: "12px" }}
                      />
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
