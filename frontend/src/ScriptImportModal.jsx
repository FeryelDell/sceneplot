import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readScriptFile } from "./docxReader";
import { analyzeScriptPatterns, buildGraphFromScript } from "./scriptImporter";
import { NodeKindGlyph } from "./DialogueNode";
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
  IconCornerDownRight,
  IconFileImport,
  IconFileText,
  IconUpload,
  IconX,
} from "./Icons";
import {
  ElasticSegmentedTabs,
  RollingNumber,
  SquashToggle,
  StudioSelect,
} from "./MotionPrimitives";
import { useAnimatedPresence } from "./motionUtils";

const STEP_TABS = [
  { id: "input", label: "1. Script source" },
  { id: "preview", label: "2. Preview & tune" },
];

const MAX_LINES_TABS = [
  { id: "compact", label: "Compact · ~6" },
  { id: "balanced", label: "Balanced · ~12" },
  { id: "unlimited", label: "Whole scenes" },
];

function resolvePacingMaxLines(presetId) {
  if (presetId === "compact") return 6;
  if (presetId === "unlimited") return Infinity;
  return 14; // Balanced: keeps <= 14 lines cohesive, splits longer scenes evenly ~12 lines
}

const IMPORT_MODE_TABS = [
  { id: "replace", label: "Replace canvas" },
  { id: "append", label: "Append to canvas" },
];

const MOOD_DOT_COLORS = {
  Cold: "#A8DCFF",
  Angry: "#F04D4D",
  Tense: "#F07B3F",
  Mysterious: "#9D7BFF",
  Hopeful: "#4EC99B",
  Melancholic: "#5B8DEF",
  Urgent: "#FF6B4A",
  Sarcastic: "#94D15A",
};

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function titleFromFilename(name) {
  return String(name || "")
    .replace(/\.(docx|txt|md|markdown|fountain)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function ScriptImportModal({
  open = false,
  mode = "editor", // "editor" | "dashboard"
  onClose,
  onImport,
}) {
  const { mounted, stateClass } = useAnimatedPresence(open, "--modal-close-dur", 150);

  const [step, setStep] = useState("input");
  const [rawText, setRawText] = useState("");
  const [fileMeta, setFileMeta] = useState(null); // { name, size }
  const [fileError, setFileError] = useState("");
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Tuning controls
  const [maxLinesOpt, setMaxLinesOpt] = useState("balanced");
  const [detectMoods, setDetectMoods] = useState(true);
  const [importMode, setImportMode] = useState("replace");
  const [storyTitle, setStoryTitle] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Cast editing & alias merge overrides
  const [aliasOverrides, setAliasOverrides] = useState(null); // null -> use Pass 1 defaults
  const [nameOverrides, setNameOverrides] = useState({});
  const [editingCastKey, setEditingCastKey] = useState(null);

  const fileInputRef = useRef(null);
  const wasOpenRef = useRef(open);

  // Reset modal cleanly on open
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      setStep("input");
      setRawText("");
      setFileMeta(null);
      setFileError("");
      setIsReadingFile(false);
      setIsDragOver(false);
      setMaxLinesOpt("balanced");
      setDetectMoods(true);
      setImportMode("replace");
      setStoryTitle("");
      setIsSubmitting(false);
      setAliasOverrides(null);
      setNameOverrides({});
      setEditingCastKey(null);
    }
    wasOpenRef.current = open;
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") {
        if (editingCastKey) {
          setEditingCastKey(null);
        } else {
          onClose?.();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, editingCastKey, onClose]);

  const hasText = Boolean(rawText.trim());

  // Pass 1: Live pattern profile
  const analysis = useMemo(() => analyzeScriptPatterns(rawText), [rawText]);

  // Effective alias map (Pass 1 suggestions unless user customized them)
  const effectiveAliasMap = useMemo(() => {
    if (aliasOverrides !== null) return aliasOverrides;
    const initial = {};
    analysis.suggestedMerges.forEach((m) => {
      initial[m.fromKey] = m.toKey;
    });
    return initial;
  }, [aliasOverrides, analysis.suggestedMerges]);

  // Pass 2: Live graph preview
  const previewGraph = useMemo(() => {
    if (!hasText) return null;
    const maxLinesPerNode = resolvePacingMaxLines(maxLinesOpt);
    return buildGraphFromScript(rawText, {
      maxLinesPerNode,
      detectMoods,
      aliasMap: effectiveAliasMap,
      nameOverrides,
      idPrefix: "preview",
    });
  }, [hasText, rawText, maxLinesOpt, detectMoods, effectiveAliasMap, nameOverrides]);

  // Pre-fill dashboard story title from filename or Pass 1 suggested heading
  const resolvedStoryTitle = useMemo(() => {
    if (storyTitle.trim()) return storyTitle.trim();
    if (fileMeta?.name) {
      const fromName = titleFromFilename(fileMeta.name);
      if (fromName) return fromName;
    }
    return analysis.suggestedTitle || "Imported story";
  }, [storyTitle, fileMeta, analysis.suggestedTitle]);

  const handleFile = useCallback(async (file) => {
    if (!file) return;
    setFileError("");
    setIsReadingFile(true);
    try {
      const extracted = await readScriptFile(file);
      setRawText(extracted);
      setFileMeta({ name: file.name, size: file.size });
      setAliasOverrides(null);
      setNameOverrides({});
      setEditingCastKey(null);
      const inferred = titleFromFilename(file.name);
      if (inferred) setStoryTitle(inferred);
      setStep("preview");
    } catch (err) {
      setFileError(err?.message || "Could not read that file.");
    } finally {
      setIsReadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, []);

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFile(file);
    }
  }

  function handleToggleSuggestedMerge(merge) {
    const next = { ...effectiveAliasMap };
    if (next[merge.fromKey] === merge.toKey) {
      delete next[merge.fromKey];
    } else {
      next[merge.fromKey] = merge.toKey;
    }
    setAliasOverrides(next);
  }

  function handleMergeCastInto(fromKey, targetKey) {
    const next = { ...effectiveAliasMap };
    if (!targetKey || targetKey === fromKey) {
      delete next[fromKey];
    } else {
      next[fromKey] = targetKey;
    }
    setAliasOverrides(next);
    setEditingCastKey(null);
  }

  function handleRenameCast(key, nextName) {
    setNameOverrides((prev) => ({ ...prev, [key]: nextName }));
  }

  async function handleConfirmImport() {
    if (!hasText || isSubmitting) return;
    setIsSubmitting(true);
    setFileError("");
    try {
      const maxLinesPerNode = resolvePacingMaxLines(maxLinesOpt);
      // Generate fresh globally-unique IDs at commit time
      const fresh = buildGraphFromScript(rawText, {
        maxLinesPerNode,
        detectMoods,
        aliasMap: effectiveAliasMap,
        nameOverrides,
        idPrefix: `imp-${Date.now().toString(36)}`,
      });
      await onImport?.({
        title: resolvedStoryTitle,
        nodes: fresh.nodes,
        edges: fresh.edges,
        cast: fresh.cast,
        stats: fresh.stats,
        mode: importMode,
      });
    } catch (err) {
      setFileError(err?.message || "Import failed. Please try again.");
      setIsSubmitting(false);
    }
  }

  // Build active display cast entries with merged alias lists for the editable cast chip UI
  const editableCastChips = useMemo(() => {
    const mergedUnder = new Map();
    Object.entries(effectiveAliasMap).forEach(([fromKey, toKey]) => {
      if (!mergedUnder.has(toKey)) mergedUnder.set(toKey, []);
      const cand = analysis.castCandidates.find((c) => c.key === fromKey);
      if (cand) mergedUnder.get(toKey).push(cand);
    });

    const visible = [];
    for (const cand of analysis.castCandidates) {
      if (effectiveAliasMap[cand.key]) continue;
      const aliases = mergedUnder.get(cand.key) || [];
      const totalCount = cand.count + aliases.reduce((s, a) => s + a.count, 0);
      visible.push({
        ...cand,
        displayName:
          typeof nameOverrides[cand.key] === "string" ? nameOverrides[cand.key] : cand.name,
        totalCount,
        mergedAliases: aliases,
      });
    }
    return visible;
  }, [analysis.castCandidates, effectiveAliasMap, nameOverrides]);

  if (!mounted) return null;

  return (
    <div className={`modal-backdrop ${stateClass}`.trim()} onClick={() => !isSubmitting && onClose?.()}>
      <div
        className={`import-modal t-modal ${stateClass}`.trim()}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Import script"
      >
        {/* Header */}
        <div className="import-modal-header">
          <div className="import-modal-header-lead">
            <span className="import-modal-icon-badge" aria-hidden="true">
              <IconFileImport size={17} />
            </span>
            <div>
              <h2 className="import-modal-title">Import script</h2>
              <span className="import-modal-subtitle">
                Drop a Word (.docx), Markdown, or text file — or paste straight from Google Docs
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => !isSubmitting && onClose?.()}
            className="btn-ghost btn-icon t-press t-press--icon"
            aria-label="Close import modal"
          >
            <IconX />
          </button>
        </div>

        {/* Step Switcher */}
        <div className="import-modal-stepbar">
          <ElasticSegmentedTabs
            options={STEP_TABS}
            value={step}
            onChange={(nextStep) => {
              if (nextStep === "preview" && !hasText) return;
              setStep(nextStep);
            }}
            ariaLabel="Import steps"
            size="sm"
          />

          {hasText && (
            <div className="import-live-pill tabular">
              <span>{analysis.sceneCount} {analysis.sceneCount === 1 ? "scene" : "scenes"}</span>
              <span className="import-live-dot" aria-hidden="true" />
              <span>{editableCastChips.length} cast</span>
              {analysis.choiceBlockCount > 0 && (
                <>
                  <span className="import-live-dot" aria-hidden="true" />
                  <span>{analysis.choiceBlockCount} {analysis.choiceBlockCount === 1 ? "fork" : "forks"}</span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="import-modal-body">
          {step === "input" ? (
            <div className="import-step-input">
              {/* Drag & Drop File Zone */}
              <div
                className={`import-dropzone ${isDragOver ? "is-drag-over" : ""} ${fileMeta ? "has-file" : ""}`.trim()}
                onDragEnter={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) {
                    setIsDragOver(false);
                  }
                }}
                onDrop={handleDrop}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".docx,.txt,.md,.markdown,.fountain,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => handleFile(e.target.files?.[0])}
                  style={{ display: "none" }}
                />

                {fileMeta ? (
                  <div className="import-file-loaded">
                    <div className="import-file-loaded-info">
                      <span className="import-file-icon" aria-hidden="true">
                        <IconFileText size={16} />
                      </span>
                      <div>
                        <div className="import-file-name">{fileMeta.name}</div>
                        <div className="import-file-meta tabular">
                          {formatBytes(fileMeta.size)} · Ready to preview
                        </div>
                      </div>
                    </div>
                    <div className="import-file-actions">
                      <button
                        type="button"
                        className="btn-secondary btn-sm t-press"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Replace file
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-sm t-press"
                        onClick={() => {
                          setFileMeta(null);
                          setRawText("");
                          setFileError("");
                        }}
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="import-dropzone-empty">
                    <button
                      type="button"
                      className="btn-secondary btn-sm t-press"
                      disabled={isReadingFile}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <IconUpload size={15} />
                      <span>{isReadingFile ? "Reading document..." : "Choose .docx, .txt, or .md"}</span>
                    </button>
                    <span className="import-dropzone-sub">
                      or drag and drop your script file here
                    </span>
                  </div>
                )}
              </div>

              <div className="import-gdocs-tip">
                <strong>Google Docs tip:</strong> In Google Docs: File &rarr; Download &rarr; Microsoft Word (.docx), or just <kbd className="kbd">Ctrl+A</kbd> &rarr; <kbd className="kbd">Ctrl+C</kbd> and paste below.
              </div>

              {fileError && <p className="field-error">{fileError}</p>}

              <label className="field import-textarea-field">
                <div className="import-textarea-head">
                  <span className="field-label">Paste script text</span>
                  {rawText && (
                    <button
                      type="button"
                      className="import-clear-link"
                      onClick={() => {
                        setRawText("");
                        setFileMeta(null);
                        setFileError("");
                      }}
                    >
                      Clear text
                    </button>
                  )}
                </div>
                <textarea
                  rows={10}
                  value={rawText}
                  onChange={(e) => {
                    setRawText(e.target.value);
                    setFileError("");
                    setAliasOverrides(null);
                  }}
                  placeholder={`Act 1: The Hallway\nScene 1: Kitchen — Night\n\nKlára (shaken, panting):\n"Did you hear that?"\n\nShow Choices:\n1. Open the cellar door\n2. Barricade it and run`}
                  className="import-textarea"
                  spellCheck={false}
                />
              </label>
            </div>
          ) : (
            <div className="import-step-preview">
              {/* Summary Stat Strip + Format Detection Chips */}
              <div className="import-summary-card">
                <div className="import-stat-grid">
                  <div className="import-stat-item">
                    <span className="import-stat-num tabular">
                      <RollingNumber value={previewGraph?.stats.sceneCount || 0} />
                    </span>
                    <span className="import-stat-label">
                      {previewGraph?.stats.sceneCount === 1 ? "Scene" : "Scenes"}
                    </span>
                  </div>
                  <div className="import-stat-item">
                    <span className="import-stat-num tabular">
                      <RollingNumber value={previewGraph?.stats.nodeCount || 0} />
                    </span>
                    <span className="import-stat-label">
                      {previewGraph?.stats.nodeCount === 1 ? "Node" : "Nodes"}
                    </span>
                  </div>
                  <div className="import-stat-item">
                    <span className="import-stat-num tabular">
                      <RollingNumber value={previewGraph?.stats.branchCount || 0} />
                    </span>
                    <span className="import-stat-label">
                      {previewGraph?.stats.branchCount === 1 ? "Branch fork" : "Branch forks"}
                    </span>
                  </div>
                  <div className="import-stat-item">
                    <span className="import-stat-num tabular">
                      <RollingNumber value={previewGraph?.stats.castCount || 0} />
                    </span>
                    <span className="import-stat-label">
                      {previewGraph?.stats.castCount === 1 ? "Character" : "Characters"}
                    </span>
                  </div>
                </div>

                {analysis.detectedLabels.length > 0 && (
                  <div className="import-pattern-chips" aria-label="Detected script patterns">
                    {analysis.detectedLabels.map((lbl) => (
                      <span key={lbl} className="import-pattern-chip">
                        <span className="import-pattern-dot" aria-hidden="true" />
                        {lbl}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Tuning Controls */}
              <div className="import-tuning-grid">
                {mode === "dashboard" && (
                  <label className="field import-tuning-title">
                    <span className="field-label">Story title</span>
                    <input
                      type="text"
                      value={storyTitle}
                      onChange={(e) => setStoryTitle(e.target.value)}
                      placeholder={analysis.suggestedTitle || "Imported story"}
                    />
                  </label>
                )}

                <div className="import-tuning-block">
                  <span className="field-label">Card pacing</span>
                  <ElasticSegmentedTabs
                    options={MAX_LINES_TABS}
                    value={maxLinesOpt}
                    onChange={setMaxLinesOpt}
                    ariaLabel="Card pacing split preset"
                    size="sm"
                  />
                </div>

                {mode === "editor" && (
                  <div className="import-tuning-block">
                    <span className="field-label">Import mode</span>
                    <ElasticSegmentedTabs
                      options={IMPORT_MODE_TABS}
                      value={importMode}
                      onChange={setImportMode}
                      ariaLabel="Import mode"
                      size="sm"
                    />
                  </div>
                )}

                <div className="import-tuning-toggle">
                  <SquashToggle
                    checked={detectMoods}
                    onChange={setDetectMoods}
                    label="Auto-detect moods"
                    ariaLabel="Auto-detect scene moods from delivery and cues"
                  />
                </div>
              </div>

              {/* Editable Detected Cast & Typo Merges */}
              {analysis.castCandidates.length > 0 && (
                <div className="import-section">
                  <div className="import-section-head">
                    <span className="field-label">Detected cast</span>
                    <span className="import-section-hint">
                      Click a name to rename or merge aliases
                    </span>
                  </div>

                  <div className="import-cast-chips">
                    {editableCastChips.map((char) => {
                      const isEditing = editingCastKey === char.key;
                      const mergeTargets = editableCastChips
                        .filter((other) => other.key !== char.key)
                        .map((other) => ({ value: other.key, label: other.displayName || other.name }));

                      return (
                        <div
                          key={char.key}
                          className={`import-cast-chip ${isEditing ? "is-editing" : ""}`.trim()}
                        >
                          <span
                            className="import-cast-dot"
                            style={{ background: char.color }}
                            aria-hidden="true"
                          />

                          {isEditing ? (
                            <div className="import-cast-edit-row">
                              <input
                                type="text"
                                value={char.displayName}
                                autoFocus
                                onChange={(e) => handleRenameCast(char.key, e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") setEditingCastKey(null);
                                }}
                                aria-label={`Rename ${char.name}`}
                                className="import-cast-inline-input"
                              />
                              {mergeTargets.length > 0 && (
                                <StudioSelect
                                  value=""
                                  placeholder="Merge into..."
                                  ariaLabel={`Merge ${char.name} into another character`}
                                  options={mergeTargets}
                                  size="sm"
                                  className="import-cast-merge-select"
                                  onChange={(targetKey) => handleMergeCastInto(char.key, targetKey)}
                                />
                              )}
                              <button
                                type="button"
                                className="btn-ghost btn-icon import-cast-done-btn"
                                onClick={() => setEditingCastKey(null)}
                                title="Done editing"
                                aria-label="Done editing"
                              >
                                <IconCheck size={13} />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="import-cast-chip-btn"
                              onClick={() => setEditingCastKey(char.key)}
                              title={`Click to edit or merge ${char.displayName || char.name}`}
                            >
                              <span className="import-cast-name">{char.displayName || char.name}</span>
                              <span className="import-cast-count tabular">{char.totalCount}</span>
                              {char.mergedAliases.length > 0 && (
                                <span className="import-cast-alias-tag">
                                  +{char.mergedAliases.map((a) => a.name).join(", ")}
                                </span>
                              )}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Auto-merged typo review pills */}
                  {analysis.suggestedMerges.length > 0 && (
                    <div className="import-merge-row">
                      <span className="import-merge-label">Typo merges:</span>
                      {analysis.suggestedMerges.map((m) => {
                        const isActive = effectiveAliasMap[m.fromKey] === m.toKey;
                        const targetDisplay = nameOverrides[m.toKey]?.trim() || m.toName;
                        return (
                          <button
                            key={`${m.fromKey}-${m.toKey}`}
                            type="button"
                            onClick={() => handleToggleSuggestedMerge(m)}
                            className={`import-merge-pill t-press ${isActive ? "is-active" : ""}`.trim()}
                            title={
                              isActive
                                ? `Auto-merged ${m.fromName} into ${targetDisplay}. Click to keep separate.`
                                : `Click to merge ${m.fromName} into ${targetDisplay}`
                            }
                          >
                            <span>
                              {m.fromName} &rarr; {targetDisplay}
                            </span>
                            <span className="import-merge-action">
                              {isActive ? "Undo" : "Merge"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Compact Scrollable Scene & Branch Outline Preview */}
              <div className="import-section import-outline-section">
                <div className="import-section-head">
                  <span className="field-label">Scene &amp; branch outline</span>
                  <span className="import-section-hint tabular">
                    {previewGraph?.nodes.length || 0} cards · {previewGraph?.edges.length || 0} wires
                  </span>
                </div>

                <div className="import-outline-list" role="list">
                  {(previewGraph?.nodes || [])
                    .filter((n) => n.type !== "sceneGroup" && n.type !== "reroute")
                    .map((node, idx) => {
                    const kind = node.data?.kind || "dialogue";
                    const beatCount = node.data?.beats?.length || 0;
                    const choices = node.data?.choices || [];
                    const mood = node.data?.mood || "";
                    return (
                      <div key={node.id} className="import-outline-item" role="listitem">
                        <div className="import-outline-row">
                          <span className="import-outline-index tabular">{idx + 1}</span>
                          <span
                            className="import-outline-kind"
                            style={{ color: `var(--kind-${kind})` }}
                            title={kind}
                          >
                            <NodeKindGlyph kind={kind} size={13} />
                          </span>
                          <span className="import-outline-title">
                            {node.data?.title || "Untitled scene"}
                          </span>
                          {node.data?.location && (
                            <span className="import-outline-loc">{node.data.location}</span>
                          )}
                          {mood && (
                            <span className="import-outline-mood">
                              <span
                                className="import-outline-mood-dot"
                                style={{ background: MOOD_DOT_COLORS[mood] || "var(--accent)" }}
                                aria-hidden="true"
                              />
                              <span>{mood}</span>
                            </span>
                          )}
                          <span className="import-outline-lines tabular">
                            {beatCount} {beatCount === 1 ? "line" : "lines"}
                          </span>
                        </div>

                        {choices.length > 0 && (
                          <div className="import-outline-branches">
                            {choices.map((ch) => (
                              <span key={ch.id} className="import-outline-branch-chip">
                                <IconCornerDownRight size={12} />
                                <span>{ch.text}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {fileError && <p className="field-error">{fileError}</p>}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="import-modal-footer">
          {step === "preview" ? (
            <button
              type="button"
              className="btn-secondary btn-sm t-press"
              disabled={isSubmitting}
              onClick={() => setStep("input")}
            >
              <IconArrowLeft size={14} />
              <span>Edit source</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-ghost btn-sm t-press"
              onClick={() => onClose?.()}
            >
              Cancel
            </button>
          )}

          <div className="import-modal-footer-right">
            {step === "input" ? (
              <button
                type="button"
                className="btn-primary btn-sm t-press"
                disabled={!hasText || isReadingFile}
                onClick={() => setStep("preview")}
              >
                <span>Preview graph</span>
                <IconArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                className="btn-primary btn-sm t-press"
                disabled={!hasText || isSubmitting || !previewGraph?.nodes.length}
                onClick={handleConfirmImport}
              >
                <IconFileImport size={14} />
                <span>
                  {isSubmitting
                    ? "Importing..."
                    : mode === "dashboard"
                      ? "Create story"
                      : "Import into canvas"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
