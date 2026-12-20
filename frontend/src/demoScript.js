// Shared branching RPG/thriller crossroads demo script — Scenario #4 "Two Voices"
// (Homepage, Login Preview, Guest Sandbox) and clean empty-canvas initializer for new projects.

export const DEMO_PROJECT_TITLE = "Basement Stairs · Two Voices (Guest Sandbox)";

export const DEMO_CAST = [
  {
    id: "char-maya",
    name: "Maya",
    role: "Companion",
    color: "#F0B94B",
    avatar: "",
    bio: "Standing right beside you in the dark hallway when her own voice calls from behind the locked cellar door.",
  },
  {
    id: "char-protagonist",
    name: "Protagonist",
    role: "Lead",
    color: "#7EA6F6",
    avatar: "",
    bio: "Standing at the top of the basement stairs with a hand on the deadbolt.",
  },
  {
    id: "char-narrator",
    name: "Narrator",
    role: "Narrator",
    color: "#4EA89B",
    avatar: "",
    bio: "Scene narration and environmental framing.",
  },
];

export const DEMO_STARTER_NODES = [
  {
    id: "node-start",
    type: "dialogue",
    position: { x: 80, y: 210 },
    data: {
      kind: "dialogue",
      title: "Basement Stairs",
      speaker: "Maya",
      characterId: "char-maya",
      mood: "Mysterious",
      tags: ["Act I", "Two Voices"],
      beats: [
        {
          id: "beat-start-1",
          type: "action",
          speaker: "",
          characterId: "",
          delivery: "",
          text: "The hallway lights die. From behind the locked cellar door, someone calls your name in Maya's exact voice.",
        },
        {
          id: "beat-start-2",
          type: "dialogue",
          speaker: "Maya",
          characterId: "char-maya",
          delivery: "grabbing your sleeve",
          text: "That's not me. Do not open that door.",
        },
      ],
      choices: [
        { id: "choice-open", text: "Unlock the cellar door", condition: "Open door" },
        { id: "choice-run", text: "Barricade it and run", condition: "Leave the house" },
      ],
    },
  },
  {
    id: "node-branch-a",
    type: "dialogue",
    position: { x: 540, y: 20 },
    data: {
      kind: "action",
      title: "Unlock the Cellar",
      speaker: "Protagonist",
      characterId: "char-protagonist",
      mood: "Angry",
      tags: ["Truth Path"],
      beats: [
        {
          id: "beat-a-1",
          type: "sfx",
          speaker: "",
          characterId: "",
          delivery: "",
          text: "Deadbolt clicks back — cold air rushes up the stairs",
        },
        {
          id: "beat-a-2",
          type: "thought",
          speaker: "Protagonist",
          characterId: "char-protagonist",
          delivery: "internal",
          text: "The voice stops mid-sentence. Something is standing two steps down.",
        },
        {
          id: "beat-a-3",
          type: "ui",
          speaker: "Truth path started",
          characterId: "",
          delivery: "Entity released",
          text: "Truth path started · Entity released",
        },
      ],
      choices: [],
    },
  },
  {
    id: "node-branch-b",
    type: "dialogue",
    position: { x: 540, y: 450 },
    data: {
      kind: "narration",
      title: "Barricade & Run",
      speaker: "Narrator",
      characterId: "char-narrator",
      mood: "Melancholic",
      tags: ["Act I Survived"],
      beats: [
        {
          id: "beat-b-1",
          type: "action",
          speaker: "",
          characterId: "",
          delivery: "",
          text: "You wedge a chair under the handle and sprint out into the rain.",
        },
        {
          id: "beat-b-2",
          type: "sfx",
          speaker: "",
          characterId: "",
          delivery: "",
          text: "From inside the cellar, three polite knocks answer behind you",
        },
        {
          id: "beat-b-3",
          type: "ui",
          speaker: "Survived Act I",
          characterId: "",
          delivery: "Mystery unresolved",
          text: "Survived Act I · Mystery unresolved",
        },
      ],
      choices: [],
    },
  },
];

export const DEMO_STARTER_EDGES = [
  {
    id: "edge-start-a",
    source: "node-start",
    sourceHandle: "choice-open",
    target: "node-branch-a",
    label: "Open door",
    animated: true,
    data: {
      color: "#E05263",
      lineStyle: "flow",
    },
  },
  {
    id: "edge-start-b",
    source: "node-start",
    sourceHandle: "choice-run",
    target: "node-branch-b",
    label: "Leave the house",
    animated: true,
    data: {
      color: "#7EA6F6",
      lineStyle: "flow",
    },
  },
];

export function createDemoGraph() {
  return structuredClone({
    nodes: DEMO_STARTER_NODES,
    edges: DEMO_STARTER_EDGES,
    cast: DEMO_CAST,
  });
}

export function createBlankStarterGraph() {
  return {
    nodes: [
      {
        id: "node-scene-1",
        type: "dialogue",
        position: { x: 120, y: 180 },
        data: {
          kind: "dialogue",
          title: "Scene 1",
          speaker: "",
          characterId: "",
          mood: "",
          location: "",
          audioCue: "",
          image: "",
          tags: [],
          notes: "",
          collapsed: false,
          beats: [
            {
              id: "beat-scene-1",
              type: "dialogue",
              speaker: "",
              characterId: "",
              delivery: "",
              text: "",
            },
          ],
          choices: [],
        },
      },
    ],
    edges: [],
    cast: [],
  };
}
