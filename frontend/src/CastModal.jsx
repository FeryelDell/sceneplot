import { useEffect, useState } from "react";
import { compressImageToDataUrl } from "./imageUtils";
import { IconPlus, IconUpload, IconX } from "./Icons";
import { HoldToConfirmButton } from "./MotionPrimitives";
import { useAnimatedPresence } from "./motionUtils";

const ROLE_OPTIONS = ["Protagonist", "Companion", "Antagonist", "NPC", "Narrator"];
const COLOR_PRESETS = ["#e05a5a", "#52c48c", "#38e1f0", "#e5a95c", "#c3a1f0", "#e85ba8", "#eef4ff"];

export const DEFAULT_CAST = [
  {
    id: "char-narrator",
    name: "Narrator",
    role: "Narrator",
    color: "#c3a1f0",
    avatar: "",
    bio: "Omniscient story voice and scene descriptions.",
  },
  {
    id: "char-protagonist",
    name: "Protagonist",
    role: "Protagonist",
    color: "#52c48c",
    avatar: "",
    bio: "The player-controlled lead.",
  },
];

export default function CastModal({ open = true, cast, onClose, onAddCharacter, onUpdateCharacter, onDeleteCharacter }) {
  const [selectedId, setSelectedId] = useState(cast[0]?.id || null);
  const [avatarError, setAvatarError] = useState("");
  const { mounted, stateClass } = useAnimatedPresence(open, "--modal-close-dur", 150);
  const activeChar = cast.find((c) => c.id === selectedId) || cast[0] || null;

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!mounted) return null;

  function handleCreate() {
    const newChar = {
      id: `char-${Date.now()}`,
      name: `Character ${cast.length + 1}`,
      role: "NPC",
      color: COLOR_PRESETS[cast.length % COLOR_PRESETS.length],
      avatar: "",
      bio: "",
    };
    onAddCharacter(newChar);
    setSelectedId(newChar.id);
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !activeChar) return;
    setAvatarError("");
    try {
      const dataUrl = await compressImageToDataUrl(file, 160, 0.82);
      onUpdateCharacter(activeChar.id, { avatar: dataUrl });
    } catch (err) {
      setAvatarError(err.message);
    } finally {
      e.target.value = "";
    }
  }

  return (
    <div className={`modal-backdrop ${stateClass}`.trim()} onClick={onClose}>
      <div
        className={`cast-modal t-modal ${stateClass}`.trim()}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Character cast"
      >
        {/* Modal Header */}
        <div className="cast-modal-header">
          <div>
            <h2 className="cast-modal-title">Character cast</h2>
            <span className="cast-modal-subtitle">
              Updates to a character sync portraits and colors across every node
            </span>
          </div>
          <button type="button" onClick={onClose} className="btn-ghost btn-icon" aria-label="Close">
            <IconX />
          </button>
        </div>

        {/* Split Body: Cast List (Left) + Character Sheet (Right) */}
        <div className="cast-modal-body">
          <div className="cast-list-pane">
            <button type="button" onClick={handleCreate} className="btn-primary btn-sm" style={{ width: "100%" }}>
              <IconPlus />
              <span>New character</span>
            </button>

            <div className="cast-list-stack">
              {cast.map((char) => {
                const isSelected = activeChar?.id === char.id;
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => setSelectedId(char.id)}
                    className={`cast-list-item ${isSelected ? "active" : ""}`}
                  >
                    {char.avatar ? (
                      <img
                        src={char.avatar}
                        alt={char.name}
                        className="cast-avatar"
                        style={{ borderColor: char.color }}
                      />
                    ) : (
                      <span
                        className="cast-avatar cast-avatar-fallback"
                        style={{ borderColor: char.color, color: char.color }}
                      >
                        {(char.name || "?").charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div style={{ minWidth: 0, textAlign: "left" }}>
                      <div
                        style={{
                          fontWeight: 500,
                          fontSize: "13px",
                          color: "var(--text-main)",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {char.name || "Unnamed"}
                      </div>
                      <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>{char.role}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="cast-editor-pane">
            {!activeChar ? (
              <p style={{ color: "var(--text-muted)", margin: "auto" }}>
                Create a character to start your cast
              </p>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  {activeChar.avatar ? (
                    <img
                      src={activeChar.avatar}
                      alt={activeChar.name}
                      className="cast-avatar-lg"
                      style={{ borderColor: activeChar.color }}
                    />
                  ) : (
                    <span
                      className="cast-avatar-lg cast-avatar-fallback"
                      style={{ borderColor: activeChar.color, color: activeChar.color }}
                    >
                      {(activeChar.name || "?").charAt(0).toUpperCase()}
                    </span>
                  )}

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <label
                        className="btn-secondary btn-sm"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "8px",
                          borderRadius: "var(--radius-control)",
                          border: "1px solid var(--border)",
                          cursor: "pointer",
                        }}
                      >
                        <IconUpload />
                        <span>Upload portrait</span>
                        <input type="file" accept="image/*" onChange={handleAvatarUpload} style={{ display: "none" }} />
                      </label>
                      {activeChar.avatar && (
                        <button
                          type="button"
                          className="btn-danger btn-sm"
                          onClick={() => onUpdateCharacter(activeChar.id, { avatar: "" })}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {avatarError && <span className="field-error">{avatarError}</span>}
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: "12px" }}>
                  <label className="field">
                    <span className="field-label">Character name</span>
                    <input
                      type="text"
                      value={activeChar.name}
                      onChange={(e) => onUpdateCharacter(activeChar.id, { name: e.target.value })}
                    />
                  </label>

                  <label className="field">
                    <span className="field-label">Role</span>
                    <select
                      value={activeChar.role}
                      onChange={(e) => onUpdateCharacter(activeChar.id, { role: e.target.value })}
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="field">
                  <span className="field-label">Speaker color</span>
                  <div className="cast-swatch-row">
                    {COLOR_PRESETS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onUpdateCharacter(activeChar.id, { color: hex })}
                        className="cast-swatch-btn"
                        style={{
                          background: hex,
                          border: activeChar.color === hex ? "2px solid var(--text-main)" : "1px solid var(--border)",
                        }}
                        title={hex}
                        aria-label={`Select color ${hex}`}
                      />
                    ))}
                    <input
                      type="color"
                      value={activeChar.color}
                      onChange={(e) => onUpdateCharacter(activeChar.id, { color: e.target.value })}
                      title="Custom color"
                    />
                  </div>
                </div>

                <label className="field">
                  <span className="field-label">Voice and character notes</span>
                  <textarea
                    rows={3}
                    placeholder="Speech quirks, faction, backstory cues"
                    value={activeChar.bio || ""}
                    onChange={(e) => onUpdateCharacter(activeChar.id, { bio: e.target.value })}
                    style={{ resize: "vertical" }}
                  />
                </label>

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "auto" }}>
                  <HoldToConfirmButton
                    className="btn-sm"
                    holdingLabel="Hold to delete..."
                    title={`Press and hold to delete ${activeChar.name || "character"}`}
                    ariaLabel={`Hold to delete ${activeChar.name || "character"}`}
                    onConfirm={() => {
                      onDeleteCharacter(activeChar.id);
                      const remaining = cast.filter((c) => c.id !== activeChar.id);
                      setSelectedId(remaining[0]?.id || null);
                    }}
                  >
                    Delete character
                  </HoldToConfirmButton>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
