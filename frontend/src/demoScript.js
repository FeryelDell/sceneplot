// Shared high-stakes branching demo script (Homepage, Login Preview, Guest Sandbox)
// and clean empty-canvas initializer for newly created user projects.

export const DEMO_PROJECT_TITLE = "Evidence Room · 01:40 (Guest Sandbox)";

export const DEMO_CAST = [
  {
    id: "char-hanna",
    name: "Hanna",
    role: "Companion",
    color: "#F0B94B",
    avatar: "",
    bio: "Precinct partner holding the only copy of the missing evidence tape.",
  },
  {
    id: "char-narrator",
    name: "Narrator",
    role: "Narrator",
    color: "#9FB4E0",
    avatar: "",
    bio: "Scene narration and Internal Affairs audit framing.",
  },
];

export const DEMO_STARTER_NODES = [
  {
    id: "node-start",
    type: "dialogue",
    position: { x: 80, y: 200 },
    data: {
      kind: "narration",
      title: "Evidence Room · 01:40",
      speaker: "Hanna",
      characterId: "char-hanna",
      tags: ["Act II", "Crossroads"],
      beats: [
        {
          id: "beat-start-1",
          type: "action",
          speaker: "",
          characterId: "",
          delivery: "",
          text: "Internal Affairs audits the vault at dawn. Hanna holds the only copy of the missing tape.",
        },
        {
          id: "beat-start-2",
          type: "dialogue",
          speaker: "Hanna",
          characterId: "char-hanna",
          delivery: "quietly",
          text: "If you log that recording, they pin the whole cover-up on me. Give me ten minutes to wipe it.",
        },
      ],
      choices: [
        { id: "choice-book", text: "Lock the tape into Evidence", condition: "By the Book" },
        { id: "choice-wipe", text: "Wipe the tape and cover for her", condition: "Accomplice" },
      ],
    },
  },
  {
    id: "node-branch-a",
    type: "dialogue",
    position: { x: 520, y: 20 },
    data: {
      kind: "action",
      title: "Route A · Partner Suspended",
      speaker: "Hanna",
      characterId: "char-hanna",
      tags: ["Consequence"],
      beats: [
        {
          id: "beat-a-1",
          type: "action",
          speaker: "",
          characterId: "",
          delivery: "",
          text: "You seal the cassette inside the IA drop tray.",
        },
        {
          id: "beat-a-2",
          type: "dialogue",
          speaker: "Hanna",
          characterId: "char-hanna",
          delivery: "stepping back",
          text: "Fine. Don't call me next time you're cornered out there.",
        },
        {
          id: "beat-a-3",
          type: "ui",
          speaker: "Path locked",
          characterId: "",
          delivery: "IA Clearance +1",
          text: "Path locked · Hanna leaves party · IA Clearance +1",
        },
      ],
      choices: [],
    },
  },
  {
    id: "node-branch-b",
    type: "dialogue",
    position: { x: 520, y: 440 },
    data: {
      kind: "dialogue",
      title: "Route B · Burned Evidence",
      speaker: "Hanna",
      characterId: "char-hanna",
      tags: ["Consequence"],
      beats: [
        {
          id: "beat-b-1",
          type: "sfx",
          speaker: "",
          characterId: "",
          delivery: "",
          text: "Bulk eraser hums — magnetic track wiped clean",
        },
        {
          id: "beat-b-2",
          type: "dialogue",
          speaker: "Hanna",
          characterId: "char-hanna",
          delivery: "exhaling",
          text: "I owe you one. Meet me at the docks before morning shift.",
        },
        {
          id: "beat-b-3",
          type: "ui",
          speaker: "Path locked",
          characterId: "",
          delivery: "Quest unlocked: Pier 6",
          text: "Path locked · Quest unlocked: Pier 6 · IA Suspicion High",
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
    sourceHandle: "choice-book",
    target: "node-branch-a",
    animated: true,
  },
  {
    id: "edge-start-b",
    source: "node-start",
    sourceHandle: "choice-wipe",
    target: "node-branch-b",
    animated: true,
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
