import { createContext, useContext } from "react";

const EMPTY_MAP = new Map();
const EMPTY_SET = new Set();
const EMPTY_ARRAY = [];

export const DEFAULT_EDITOR_CANVAS_CONTEXT = {
  cast: EMPTY_ARRAY,
  castById: EMPTY_MAP,
  castByName: EMPTY_MAP,
  choiceWireColors: EMPTY_MAP,
  descendantCounts: EMPTY_MAP,
  searchMatchSet: EMPTY_SET,
  activeMatchNodeId: null,
  hasSearch: false,
  onToggleCollapse: null,
  onQuickAddConnected: null,
  onSelectEdge: null,
  onInsertReroute: null,
  onDeleteGroup: null,
  onResizeGroupStart: null,
  onResizeGroup: null,
  onResizeGroupEnd: null,
};

export const EditorCanvasContext = createContext(DEFAULT_EDITOR_CANVAS_CONTEXT);

export function useEditorCanvas() {
  return useContext(EditorCanvasContext);
}
