import { autoLayoutStoryboard } from "./layoutUtils.js";

// Obsidian-friendly cast palette (high contrast on dark surfaces, tasteful saturation)
export const IMPORT_CAST_PALETTE = [
  "#F0B94B", // Warm amber
  "#7EA6F6", // Slate-blue
  "#4EA89B", // Sage emerald
  "#E05263", // Crimson rose
  "#9D7BFF", // Soft violet
  "#F07B3F", // Burnt coral
  "#94D15A", // Dry chartreuse
  "#E85BA8", // Orchid pink
  "#5EC8E5", // Ice cyan
  "#D8A46F", // Sand bronze
];

// Semantic wire colors matching StoryEditor's WIRE_COLOR_PRESETS
const BRANCH_WIRE_COLORS = [
  "#F0B94B", // Amber
  "#7EA6F6", // Slate-Blue
  "#4EA89B", // Emerald
  "#E05263", // Crimson
  "#9D7BFF", // Violet
  "#F07B3F", // Coral
];

// Generic/system/metadata labels that must NEVER pollute the Character Cast roster
const NON_CAST_KEYS = new Set([
  "sfx",
  "sound",
  "audio",
  "music",
  "bgm",
  "ambience",
  "ui",
  "system",
  "notification",
  "phone notification",
  "phone",
  "phone screen",
  "screen",
  "inbox",
  "popup",
  "pop-up",
  "alert",
  "message",
  "messages",
  "text message",
  "sms",
  "email",
  "mail",
  "subject",
  "from",
  "to",
  "date",
  "sender",
  "recipient",
  "user",
  "users",
  "chat",
  "stream chat",
  "chat bubbles",
  "bubbles",
  "comment",
  "comments",
  "text box",
  "textbox",
  "inner monologue",
  "thought",
  "narration",
  "action",
  "caption",
  "banner",
  "note",
  "notes",
  "director note",
  "tip",
  "hint",
  "choice",
  "choices",
  "show choices",
  "choice set",
  "responses",
  "response",
  "option",
  "options",
  "branch",
  "branches",
  "outcome",
  "outcomes",
  "scene",
  "act",
  "location",
  "time",
  "setting",
  "cut to",
  "fade to",
  "fade in",
  "fade out",
  "transition",
  "camera",
  "vfx",
  "unknown",
  "anonymous",
]);

// Action verbs/stage phrases that disqualify a phrase from being a character speaker name
const STAGE_ACTION_VERB_RE =
  /\b(pops?\s+up|popping|enters?|exits?|walks?|looks?|turns?|blinks?|sits?|stands?|opens?|closes?|reads?|rereads?|sets?|holds?|picks?|drops?|runs?|moves?|leaves?|laughs?|sighs?|smiles?|nods?|shakes?|stares?|checks?|taps?|scrolls?|types?|rings?|buzzes?|vibrates?|flickers?|fades?|cuts?|appears?|disappears?|shows?|plays?|echoes?|starts?|stops?|continues?|leads?)\b/i;

const THOUGHT_DELIVERY_RE =
  /\b(inner\s+monologue|internal|thinking|thought|to\s+self|to\s+herself|to\s+himself|mentally|in\s+head)\b/i;

// Third-person stage narration detector (breaks open dialogue/thought/email blocks cleanly)
const THIRD_PERSON_PRONOUN_ACTION_RE =
  /^(?:He|She|They)\s+(?:slowly\s+|quietly\s+|suddenly\s+|carefully\s+|gently\s+|hesitantly\s+|quickly\s+)?(?:opens?|closes?|blinks?|sits?|stands?|sets?|puts?|looks?|turns?|walks?|runs?|stares?|checks?|reads?|rereads?|holds?|drops?|picks?|nods?|shakes?|sighs?|smiles?|laughs?|freezes?|pauses?|hesitates?|reaches?|pulls?|pushes?|grabs?|steps?|leans?|swallows?|exhales?|inhales?|fumbles?|taps?|scrolls?|glances?|watches?|listens?|waits?|catches?|lets?|takes?|gives?|hands?|throws?|slams?|leaves?|enters?|exits?|frowns?|gasps?|flinches?|shivers?|tenses?|rises?|sinks?|whispers?|mutters?|types?|swipes?|locks?|unlocks?)\b/i;

const NAMED_CHARACTER_ACTION_RE =
  /^[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'-]+(?:\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'-]+)?\s+(?:slowly\s+|quietly\s+|suddenly\s+|carefully\s+|gently\s+)?(?:blinks?|opens?|closes?|sits?|stands?|sets?|puts?|looks?|turns?|walks?|runs?|stares?|checks?|reads?|rereads?|holds?|drops?|picks?|nods?|shakes?|sighs?|smiles?|laughs?|freezes?|pauses?|hesitates?|reaches?|pulls?|pushes?|grabs?|steps?|leans?|exhales?|inhales?|glances?|watches?|listens?|slams?|leaves?|enters?|exits?|frowns?|scowls?|gasps?|flinches?|shivers?|tenses?|taps?|scrolls?|swipes?|rises?|sinks?)\b/;

const SCENE_BEAT_ACTION_RE =
  /^(?:A\s+beat\.|Silence\.|Pause\.|The\s+(?:door|phone|screen|lights?|room|air|hallway|window|elevator|clock|kettle|rain|wind|camera|monitor|chat|music|sound|voice|shadows?|email|message|notification|bell|alarm|engine|floor|stairs?|cellar)\b|Silence\s+falls|Seconds\s+pass|A\s+moment\s+later|Moments?\s+later|Outside,|Inside,|Suddenly,|Slowly,|Quietly,|Across\s+the\s+)/i;

const MOOD_RULES = [
  {
    mood: "Tense",
    keywords: [
      "shaken",
      "panting",
      "trembling",
      "nervous",
      "panicked",
      "panic",
      "frantic",
      "tense",
      "uneasy",
      "anxious",
      "dread",
      "startled",
      "frozen",
      "scared",
      "terrified",
      "horrified",
      "heart racing",
      "sweating",
      "breathless",
      "hesitant",
      "alarmed",
    ],
  },
  {
    mood: "Angry",
    keywords: [
      "annoyed",
      "frustrated",
      "angry",
      "furious",
      "yelling",
      "shouting",
      "snapping",
      "snaps",
      "snarls",
      "glares",
      "slams",
      "slammed",
      "rage",
      "livid",
      "irritated",
      "bitter",
      "hostile",
      "scowls",
      "fierce",
    ],
  },
  {
    mood: "Melancholic",
    keywords: [
      "rain",
      "raining",
      "sadly",
      "sad",
      "lonely",
      "crying",
      "tears",
      "sighing",
      "sighs",
      "hollow",
      "grief",
      "mourning",
      "sorrow",
      "weeping",
      "melancholic",
      "somber",
      "tired",
      "exhausted",
      "quietly",
      "heavy silence",
    ],
  },
  {
    mood: "Mysterious",
    keywords: [
      "dream",
      "unseen",
      "weird",
      "eerie",
      "whisper",
      "whispering",
      "strange",
      "shadow",
      "shadows",
      "static",
      "glitch",
      "echoing",
      "silhouette",
      "cryptic",
      "mysterious",
      "unsettling",
      "uncanny",
      "phantom",
      "cellar",
      "darkness",
    ],
  },
  {
    mood: "Cold",
    keywords: [
      "cold",
      "coldly",
      "sterile",
      "distant",
      "flatly",
      "clinical",
      "deadpan",
      "monotone",
      "icy",
      "numb",
      "detached",
      "emotionless",
      "frost",
      "blankly",
    ],
  },
  {
    mood: "Urgent",
    keywords: [
      "urgent",
      "urgently",
      "hurry",
      "sirens",
      "alarm",
      "countdown",
      "rushing",
      "sprint",
      "sprints",
      "running",
      "immediately",
    ],
  },
  {
    mood: "Hopeful",
    keywords: [
      "hopeful",
      "smiles",
      "smiling",
      "relieved",
      "relief",
      "warmly",
      "sunlight",
      "dawn",
      "gently",
      "laughs",
      "energized",
    ],
  },
  {
    mood: "Sarcastic",
    keywords: [
      "sarcastic",
      "sarcastically",
      "dryly",
      "smirk",
      "smirking",
      "scoffs",
      "scoffing",
      "mockingly",
      "rolling eyes",
      "teasing",
    ],
  },
];

// --- String & Normalization Helpers ---

export function normalizeSpeakerKey(name) {
  return String(name || "")
    .replace(/[*_`~]/g, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function cleanInlineMarkdown(text) {
  return String(text || "")
    .replace(/^\s*\*\*(.+?)\*\*\s*$/, "$1")
    .replace(/^\s*__(.+?)__\s*$/, "$1")
    .replace(/^\s*\*(.+?)\*\s*$/, "$1")
    .trim();
}

function normalizeScriptText(rawText) {
  return String(rawText || "")
    .replace(/\uFEFF|\u200B/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'");
}

function stripOuterQuotes(text) {
  const trimmed = String(text || "").trim();
  if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
    const inner = trimmed.slice(1, -1);
    if (!inner.includes('"')) {
      return inner.trim();
    }
  }
  return trimmed;
}

function toDisplayTitleCase(str) {
  const cleaned = String(str || "").trim();
  if (!cleaned) return "";
  if (cleaned === cleaned.toUpperCase() && /[A-ZÀ-ÖØ-Þ]/.test(cleaned)) {
    return cleaned
      .toLowerCase()
      .replace(/(^|[\s'-])([a-zà-öø-ÿ])/g, (_, sep, ch) => sep + ch.toUpperCase());
  }
  return cleaned;
}

function hasDiacritics(str) {
  return /[\u0300-\u036f]/.test(String(str || "").normalize("NFD"));
}

function isMixedTitleCase(str) {
  const s = String(str || "").trim();
  if (!s) return false;
  const hasUpper = /[A-ZÀ-ÖØ-Þ]/.test(s);
  const hasLower = /[a-zà-öø-ÿ]/.test(s);
  return hasUpper && hasLower;
}

function levenshtein(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

function isLikelyChatHandle(name) {
  const trimmed = String(name || "").trim();
  if (!trimmed) return false;
  if (trimmed.includes("_")) return true;
  if (
    /\d/.test(trimmed) &&
    !/^(guard|officer|voice|agent|unit|patient|subject|npc|classmate|student)\s*\d+$/i.test(trimmed)
  ) {
    return true;
  }
  if (/^@/.test(trimmed)) return true;
  return false;
}

function isCastEligible(name) {
  const cleaned = cleanInlineMarkdown(name).replace(/\s+/g, " ").trim();
  const key = normalizeSpeakerKey(cleaned);
  if (!key || key.length > 30) return false;
  const words = cleaned.split(/\s+/);
  if (words.length > 3) return false;
  if (NON_CAST_KEYS.has(key)) return false;
  if (STAGE_ACTION_VERB_RE.test(cleaned)) return false;
  if (isLikelyChatHandle(cleaned)) return false;
  if (/^(choice|option|branch|path|route|response|scene|act|choice\s+set)\s*\d*/i.test(key)) {
    return false;
  }
  return true;
}

function isValidSpeakerCandidate(raw) {
  const cleaned = cleanInlineMarkdown(raw).replace(/\s+/g, " ").trim();
  if (!cleaned || cleaned.length > 30) return false;
  const words = cleaned.split(/\s+/);
  if (words.length > 3) return false;
  const key = normalizeSpeakerKey(cleaned);
  if (!key || NON_CAST_KEYS.has(key)) return false;
  if (STAGE_ACTION_VERB_RE.test(cleaned)) return false;
  if (/^(if|when|after|before|while|then|and|but|or|the|a|an|he|she|they|it|his|her|their|suddenly|meanwhile|later|chat\s+bubbles?)\b/i.test(key)) {
    return false;
  }
  if (/^(choice|option|branch|path|route|response|scene|act|choice\s+set)\s*\d*/i.test(key)) {
    return false;
  }
  if (/[.!?]$/.test(cleaned)) return false;
  return true;
}

function isThirdPersonNarration(line) {
  const trimmed = String(line || "").trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('"')) return false;
  if (/^\([^)]+\)$/.test(trimmed)) return true;
  if (/^\*[^*]+\*$/.test(trimmed)) return true;
  if (THIRD_PERSON_PRONOUN_ACTION_RE.test(trimmed)) return true;
  if (NAMED_CHARACTER_ACTION_RE.test(trimmed)) return true;
  if (SCENE_BEAT_ACTION_RE.test(trimmed)) return true;
  return false;
}

function truncateText(text, maxLen = 36) {
  const s = String(text || "").trim();
  if (s.length <= maxLen) return s;
  return `${s.slice(0, maxLen - 1).trimEnd()}…`;
}

// --- Line Matchers ---

function matchDividerLine(line) {
  return /^[=\-*_~—–]{3,}$/.test(String(line || "").trim());
}

function matchActHeader(line) {
  const stripped = line.replace(/^#{1,3}\s+/, "").replace(/^\*{1,2}|\*{1,2}$/g, "").trim();
  const m = stripped.match(/^(?:ACT|CHAPTER|PART)\s+([0-9IVX]+)(?:\s*[:\-—–.]\s*(.+))?$/i);
  if (!m) return null;
  const num = m[1].toUpperCase();
  const subtitle = (m[2] || "").trim();
  return {
    tag: `Act ${num}`,
    subtitle,
    raw: stripped,
  };
}

function matchEndingMarker(line) {
  const stripped = line
    .replace(/^[=\-*~#\s]+|[=\-*~#\s]+$/g, "")
    .replace(/^\[|\]$/g, "")
    .trim();
  if (!stripped) return null;

  if (
    /^(?:THE\s+END|END\s+OF\s+(?:ACT|CHAPTER|PART|DEMO|SCRIPT|EPISODE|STORY|GAME)\b.*|GAME\s+OVER|TO\s+BE\s+CONTINUED\.{0,3}|FIN\.?)$/i.test(
      stripped
    )
  ) {
    return { label: stripped };
  }

  if (
    /^(?:CUT\s+TO\s+BLACK|FADE\s+TO\s+BLACK|SMASH\s+TO\s+BLACK)\b.*(?:END\s+OF|THE\s+END|FINALE|TO\s+BE\s+CONTINUED)/i.test(
      stripped
    )
  ) {
    return { label: stripped };
  }

  if (/^\[(?:CUT\s+TO\s+BLACK|FADE\s+TO\s+BLACK|END\s+OF\s+ACT[^\]]*)\]$/i.test(line.trim())) {
    return { label: stripped };
  }

  return null;
}

function matchSceneHeader(line) {
  const trimmed = line.trim();
  const unwrapped = trimmed.replace(/^\*{1,2}|\*{1,2}$/g, "").trim();

  // 1. Markdown heading: # / ## / ### (excluding Act headers, Choice headers, and Responses)
  const mdMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
  if (mdMatch) {
    const content = mdMatch[2].replace(/\s*#+\s*$/, "").trim();
    if (
      !matchActHeader(content) &&
      !matchChoiceBlockStart(content) &&
      !matchResponsesHeader(content) &&
      !matchChoiceResponseStart(content) &&
      !matchEndingMarker(content)
    ) {
      const innerScene = matchSceneHeader(content);
      if (innerScene) return innerScene;
      return buildSceneHeaderMeta(content, "");
    }
  }

  // 2. Explicit "Scene N: Location — Time" or "Scene: Location"
  const sceneMatch = unwrapped.match(
    /^SCENE(?:\s+([0-9A-Za-z.]+))?\s*(?:[:\-—–]\s*(.+))?$/i
  );
  if (sceneMatch && (sceneMatch[1] || sceneMatch[2])) {
    const num = sceneMatch[1] ? sceneMatch[1].trim() : "";
    const rest = (sceneMatch[2] || "").trim();
    const parts = rest.split(/\s*(?:—|–| - )\s*/);
    const shortLoc = (parts[0] || "").trim();
    const title = num
      ? shortLoc
        ? `Scene ${num} · ${toDisplayTitleCase(shortLoc)}`
        : `Scene ${num}`
      : toDisplayTitleCase(shortLoc) || "Scene";
    return {
      title,
      location: rest,
      raw: unwrapped,
    };
  }

  // 3. Screenplay sluglines: INT. / EXT. / INT./EXT. / [INT. ...]
  const bracketSlug = unwrapped.match(
    /^\[?\s*(INT\.?\/EXT\.?|EXT\.?\/INT\.?|I\/E\.?|INT\.|EXT\.)\s+([^\]]+?)\s*\]?$/i
  );
  if (bracketSlug) {
    const prefix = bracketSlug[1].toUpperCase();
    const rest = bracketSlug[2].trim();
    const mainLoc = rest.split(/\s*(?:—|–| - )\s*/)[0].trim();
    return {
      title: toDisplayTitleCase(mainLoc) || `${prefix} ${toDisplayTitleCase(rest)}`,
      location: `${prefix} ${rest}`,
      raw: unwrapped,
    };
  }

  // 4. [CUT TO: ...] or CUT TO: ... (but not CUT TO BLACK)
  const cutMatch = unwrapped.match(/^\[?\s*CUT\s+TO\s*:\s*([^\]]+?)\s*\]?$/i);
  if (cutMatch && !/^BLACK\b/i.test(cutMatch[1].trim())) {
    const rest = cutMatch[1].trim();
    const mainLoc = rest.split(/\s*(?:—|–| - )\s*/)[0].trim();
    return {
      title: toDisplayTitleCase(mainLoc) || "Cut to scene",
      location: rest,
      raw: unwrapped,
    };
  }

  return null;
}

function buildSceneHeaderMeta(content, fallbackLocation) {
  const parts = content.split(/\s*(?:—|–| - )\s*/);
  const title = toDisplayTitleCase(parts[0].trim()) || content;
  const location = parts.length > 1 ? content : fallbackLocation;
  return { title, location, raw: content };
}

function matchAudioCueLine(line) {
  const m = line.trim().match(/^\[?\s*(?:MUSIC|BGM|AMBIENCE|AMBIENT|AUDIO\s+CUE)\s*[:\-—–]\s*([^\]]+?)\s*\]?$/i);
  if (!m) return null;
  return m[1].trim();
}

function matchChoiceBlockStart(line) {
  const cleaned = line
    .trim()
    .replace(/^#{1,4}\s+/, "")
    .replace(/^\*{1,2}|\*{1,2}$/g, "")
    .replace(/^\[|\]$/g, "")
    .trim();

  const m = cleaned.match(
    /^(?:SHOW\s+CHOICES|PLAYER\s+CHOICES|CHOICES|CHOICE\s+SET(?:\s+\d+)?|DECISION(?:\s+\d+)?|BRANCH\s+POINT)(?:\s*[:\-—–]\s*(.*))?$/i
  );
  if (!m) return null;
  return {
    title: (m[1] || "").trim(),
    raw: cleaned,
  };
}

function matchResponsesHeader(line) {
  const cleaned = line
    .trim()
    .replace(/^#{1,4}\s+/, "")
    .replace(/^\*{1,2}|\*{1,2}$/g, "")
    .replace(/^\[|\]$/g, "")
    .trim();
  return /^(?:RESPONSES|CHOICE\s+RESPONSES|OUTCOMES|RESULTS|BRANCHES)\s*:?$/i.test(cleaned);
}

function matchReconvergeMarker(line) {
  const cleaned = line.trim().replace(/^\*{1,2}|\*{1,2}$/g, "").trim();
  if (matchDividerLine(cleaned)) return { text: "" };
  const m = cleaned.match(
    /^\[?\s*(?:RECONVERGE|MERGE|CONTINUE|END\s+OF\s+CHOICES|END\s+CHOICES|AFTER\s+CHOICES?|ALL\s+PATHS(?:\s+CONTINUE)?|BOTH\s+(?:CHOICES|PATHS)(?:\s+LEAD\s+TO)?|REGARDLESS)(?:\s*[:\-—–]\s*([^\]]*))?\s*\]?$/i
  );
  if (!m) return null;
  return { text: (m[1] || "").trim() };
}

function parseChoiceItemText(rawText) {
  let text = String(rawText || "").trim();
  let condition = "";

  const leadCond = text.match(/^\[([^\]]{1,36})\]\s*(.+)$/);
  if (leadCond) {
    condition = leadCond[1].trim();
    text = leadCond[2].trim();
  } else {
    const trailCond = text.match(/^(.+?)\s*\[([^\]]{1,36})\]$/);
    if (trailCond) {
      text = trailCond[1].trim();
      condition = trailCond[2].trim();
    }
  }

  let inlineOutcome = "";
  const arrowSplit = text.match(/^(.+?)\s*(?:->|→|=>)\s*(.+)$/);
  if (arrowSplit) {
    text = arrowSplit[1].trim();
    inlineOutcome = arrowSplit[2].trim();
  }

  text = stripOuterQuotes(cleanInlineMarkdown(text));
  return { text, condition, inlineOutcome };
}

function matchChoiceListItem(line, allowBareQuoted = false) {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // Numbered: "1. Text" or "1) Text"
  const numM = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
  if (numM) {
    return { index: Number(numM[1]) - 1, ...parseChoiceItemText(numM[2]) };
  }

  // Lettered: "A. Text" or "A) Text"
  const letM = trimmed.match(/^([A-F])[.)]\s+(.+)$/);
  if (letM) {
    return { index: letM[1].charCodeAt(0) - 65, ...parseChoiceItemText(letM[2]) };
  }

  // Explicit "Choice 1: Text" or "Option 1: Text"
  const explicitM = trimmed.match(
    /^(?:\*{1,2})?(?:Choice|Option|Path|Branch)\s+([0-9]+|[A-F])(?:\*{1,2})?\s*[:\-—–]\s*(.+)$/i
  );
  if (explicitM) {
    const token = explicitM[1].toUpperCase();
    const index = /^\d+$/.test(token) ? Number(token) - 1 : token.charCodeAt(0) - 65;
    return { index, ...parseChoiceItemText(explicitM[2]) };
  }

  // Bullet: "- Text", "• Text", "> Text", "* Text", "– Text", "— Text"
  const bulletM = trimmed.match(/^(?:[-•>*–—])\s+(.+)$/);
  if (bulletM) {
    return { index: null, ...parseChoiceItemText(bulletM[1]) };
  }

  // Quoted choice button line immediately under Show Choices / Choice Set N:
  // e.g. `"Check the missing collider."` or `[Keycard] "Unlock the door"`
  if (allowBareQuoted) {
    const quotedM = trimmed.match(/^(?:\[([^\]]{1,36})\]\s*)?"([^"]{2,160})"(?:\s*\[([^\]]{1,36})\])?$/);
    if (quotedM) {
      return {
        index: null,
        text: quotedM[2].trim(),
        condition: (quotedM[1] || quotedM[3] || "").trim(),
        inlineOutcome: "",
      };
    }
  }

  return null;
}

function matchChoiceResponseStart(line) {
  const trimmed = line.trim();
  const unwrapped = trimmed.replace(/^#{1,4}\s+/, "").replace(/^\*{1,2}|\*{1,2}$/g, "").trim();

  // "If choice 1 ...:" / "If player chose 2:" / "On choice 1:" / "If 1:"
  const ifM = unwrapped.match(
    /^\[?\s*(?:If|On)\s+(?:player\s+)?(?:chose\s+|picks?\s+|selects?\s+)?(?:choice|option|path|branch)?\s*#?([0-9]+|[A-F])\b([^:\]]*)?\]?\s*:\s*(.*)$/i
  );
  if (ifM) {
    const token = ifM[1].toUpperCase();
    const index = /^\d+$/.test(token) ? Number(token) - 1 : token.charCodeAt(0) - 65;
    const hint = (ifM[2] || "").replace(/^[\s(\-—–"]+|[)\s"]+$/g, "").trim();
    return {
      index,
      labelHint: hint,
      inlineText: (ifM[3] || "").trim(),
      isExplicitIf: true,
    };
  }

  // "If [quoted text]:" or "If player chose \"Run\":"
  const ifQuoteM = unwrapped.match(
    /^(?:If|On)\s+(?:player\s+)?(?:chose\s+|picks?\s+|selects?\s+)?["']([^"']+)["']\s*:\s*(.*)$/i
  );
  if (ifQuoteM) {
    return {
      index: null,
      labelHint: ifQuoteM[1].trim(),
      inlineText: (ifQuoteM[2] || "").trim(),
      isExplicitIf: true,
    };
  }

  // "Choice 1:", "Choice 1 (hint):", "Choice 1 — hint:", "Option 2:", "Branch 1:", "Response 1:", "[Choice 1]"
  const optM = unwrapped.match(
    /^\[?\s*(Choice|Option|Branch|Response|Path|Route)\s+#?([0-9]+|[A-F])(?:\s*(?:\(([^)]+)\)|[—–-]\s*([^:\]]+?)))?\s*\]?\s*(?::\s*(.*))?$/i
  );
  if (optM) {
    const hasColon = unwrapped.includes(":");
    const hasBracket = unwrapped.startsWith("[") && unwrapped.endsWith("]");
    if (hasColon || hasBracket) {
      const token = optM[2].toUpperCase();
      const index = /^\d+$/.test(token) ? Number(token) - 1 : token.charCodeAt(0) - 65;
      return {
        index,
        keyword: optM[1].toLowerCase(),
        labelHint: (optM[3] || optM[4] || "").trim(),
        inlineText: (optM[5] || "").trim(),
        isExplicitIf: false,
      };
    }
  }

  return null;
}

function matchThoughtHeader(line) {
  const trimmed = line.trim().replace(/^\*{1,2}|\*{1,2}$/g, "").trim();
  const m = trimmed.match(
    /^\[?\s*(?:INNER\s+MONOLOGUE|INTERNAL\s+MONOLOGUE|THOUGHT)(?:\s*(?:—|–|-)\s*([^\]:]+?))?(?:\s*\(([^)]+)\))?\s*\]?\s*:\s*(.*)$/i
  );
  if (!m) return null;
  const bracketSub = (m[1] || "").trim();
  const parenSpeaker = (m[2] || "").trim();
  const inlineText = (m[3] || "").trim();
  const speaker =
    parenSpeaker ||
    (bracketSub && !/text\s*box|internal|ui/i.test(bracketSub) ? bracketSub : "");
  return {
    speaker,
    delivery: /text\s*box/i.test(bracketSub) ? "text box" : "internal",
    inlineText,
  };
}

function matchSfxLine(line) {
  const trimmed = line.trim();

  // [SFX: ...] or (SFX: ...) or SFX: ...
  const sfxPrefix = trimmed.match(/^[[(]?\s*SFX\s*[:\-—–]\s*([^\])]+?)\s*[\])]?$/i);
  if (sfxPrefix) {
    return sfxPrefix[1].trim();
  }

  // "... NOISES:" / "... NOISES: description" / "STATIC NOISES:"
  const noiseMatch = trimmed.match(
    /^\[?\s*([A-Z0-9\s'-]{2,32}\b(?:NOISES?|SOUNDS?|SFX))\s*:\s*([^\]]*)\s*\]?$/
  );
  if (noiseMatch) {
    const head = toDisplayTitleCase(noiseMatch[1].trim());
    const detail = noiseMatch[2].trim();
    return detail ? `${head} — ${detail}` : head;
  }

  // Bracketed ALL-CAPS short sound cue like [KNOCK KNOCK], [GLASS SHATTERS], [LOUD THUD]
  const bracketCue = trimmed.match(/^\[([A-Z0-9\s!.,'—–-]{3,48})\]$/);
  if (bracketCue) {
    const inner = bracketCue[1].trim();
    if (
      !/^(?:INT\.|EXT\.|CUT\s+TO|FADE|END|THE\s+END|CHOICES?|SHOW\s+CHOICES|INNER\s+MONOLOGUE|NOTIFICATION|PHONE|COMMENT|STREAM|TEXT|SMS|CONTINUE|RECONVERGE|MERGE|ACT\s+|SCENE\s+|CHOICE\s+\d|OPTION\s+\d)/i.test(
        inner
      )
    ) {
      return inner;
    }
  }

  return null;
}

function matchUiLine(line) {
  const trimmed = line.trim();

  // Bracketed UI header/line: [Phone Notification: ...], [NOTIFICATION — ...], [COMMENT ...], [STREAM CHAT ...]
  const bracketUi = trimmed.match(
    /^\[(Phone\s+Notification|Notification|Stream\s+Chat|Chat\s+Log|Comment|Comments|Text\s+Message|SMS|Email|System\s+Alert|System|UI|Phone|Text\s+Box)(?:\s*(?::|—|–|-)\s*([^\]]*))?\](?:\s*:?\s*(.*))?$/i
  );
  if (bracketUi) {
    const kind = toDisplayTitleCase(bracketUi[1].trim());
    const inside = (bracketUi[2] || "").trim();
    const outside = (bracketUi[3] || "").trim();
    const isFeedHeader = /stream\s+chat|chat\s+log|comments?/i.test(kind) && !outside;
    if (inside && outside) {
      return {
        speaker: inside,
        delivery: kind,
        text: stripOuterQuotes(outside),
        opensFeed: isFeedHeader ? kind : "",
      };
    }
    const payload = outside || inside;
    return {
      speaker: kind,
      delivery: "",
      text: stripOuterQuotes(payload),
      opensFeed: isFeedHeader ? kind : "",
    };
  }

  // Unbracketed UI prefix: "Message: ...", "Phone Notification: ...", "User: ...", "Notification: ...", "SMS: ..."
  const prefixUi = trimmed.match(
    /^(Phone\s+Notification|Notification|Text\s+Message|Message|SMS|System\s+Alert|Stream\s+Chat|Comment|User)\s*:\s*(.*)$/i
  );
  if (prefixUi) {
    const kind = toDisplayTitleCase(prefixUi[1].trim());
    const payload = prefixUi[2].trim();
    const isUserChat = /^user$/i.test(prefixUi[1].trim());
    return {
      speaker: kind,
      delivery: isUserChat ? "chat" : "",
      text: stripOuterQuotes(payload),
      opensFeed: !payload ? kind : "",
      isChat: isUserChat,
    };
  }

  // Bracketed speaker chat line: "[Speaker]: text"
  const bracketSpeaker = trimmed.match(/^\[([^\]]{1,32})\]\s*:\s*(.+)$/);
  if (bracketSpeaker) {
    const spk = bracketSpeaker[1].trim();
    if (!/^(?:SFX|INT\.|EXT\.|CUT\s+TO|INNER\s+MONOLOGUE|CHOICE\s+\d)/i.test(spk)) {
      return {
        speaker: spk,
        delivery: "message",
        text: stripOuterQuotes(bracketSpeaker[2].trim()),
        isChat: true,
      };
    }
  }

  // Handle-style chat line: "username_: text" or "mod_alex99: text"
  const handleMatch = trimmed.match(/^(@?[a-zA-Z0-9][a-zA-Z0-9_.-]{1,24})\s*:\s+(.+)$/);
  if (handleMatch && isLikelyChatHandle(handleMatch[1])) {
    return {
      speaker: handleMatch[1],
      delivery: "chat",
      text: stripOuterQuotes(handleMatch[2].trim()),
      isChat: true,
    };
  }

  return null;
}

function matchEmailStart(lines, idx) {
  const line = lines[idx]?.trim() || "";
  if (/^Subject\s*:\s*.+$/i.test(line)) return true;
  if (/^From\s*:\s*.+$/i.test(line)) {
    const next1 = lines[idx + 1]?.trim() || "";
    const next2 = lines[idx + 2]?.trim() || "";
    if (/^(?:To|Subject|Date)\s*:/i.test(next1) || /^Subject\s*:/i.test(next2)) {
      return true;
    }
  }
  return false;
}

function isEmailSignoffLine(line) {
  const trimmed = String(line || "").trim();
  if (/^[—–-]\s*[A-Za-zÀ-ÖØ-öø-ÿ]/.test(trimmed)) return true;
  if (/^(?:Best|Sincerely|Regards|Warmly|Cheers|Thanks|Kind\s+regards|Best\s+regards),?$/i.test(trimmed)) {
    return true;
  }
  return false;
}

function matchDialogueLine(line, nextLine) {
  const trimmed = line.trim();
  if (!trimmed) return null;

  // 1. Multi-line header: "Speaker (delivery):" or "Speaker: (delivery)"
  const mlParenBefore = trimmed.match(/^(?:\*{1,2})?([^:()\n]{1,36}?)(?:\*{1,2})?\s*\(([^)]{1,70})\)\s*:\s*$/);
  if (mlParenBefore && isValidSpeakerCandidate(mlParenBefore[1])) {
    return {
      style: "multiline",
      speaker: cleanInlineMarkdown(mlParenBefore[1]),
      delivery: mlParenBefore[2].trim(),
      text: "",
      expectsNextLine: true,
    };
  }

  const mlParenAfter = trimmed.match(/^(?:\*{1,2})?([^:()\n]{1,36}?)(?:\*{1,2})?\s*:\s*\(([^)]{1,70})\)\s*$/);
  if (mlParenAfter && isValidSpeakerCandidate(mlParenAfter[1])) {
    return {
      style: "multiline",
      speaker: cleanInlineMarkdown(mlParenAfter[1]),
      delivery: mlParenAfter[2].trim(),
      text: "",
      expectsNextLine: true,
    };
  }

  // Bare "Speaker:" followed by next line
  const mlBare = trimmed.match(/^(?:\*{1,2})?([^:()\n]{1,34}?)(?:\*{1,2})?\s*:\s*$/);
  if (mlBare && isValidSpeakerCandidate(mlBare[1]) && nextLine && nextLine.trim()) {
    return {
      style: "multiline",
      speaker: cleanInlineMarkdown(mlBare[1]),
      delivery: "",
      text: "",
      expectsNextLine: true,
    };
  }

  // 2. Inline with delivery before colon: "Speaker (delivery): text"
  const inlineBefore = trimmed.match(/^(?:\*{1,2})?([^:()\n]{1,36}?)(?:\*{1,2})?\s*\(([^)]{1,70})\)\s*:\s*(.+)$/);
  if (inlineBefore && isValidSpeakerCandidate(inlineBefore[1])) {
    return {
      style: "inline",
      speaker: cleanInlineMarkdown(inlineBefore[1]),
      delivery: inlineBefore[2].trim(),
      text: stripOuterQuotes(inlineBefore[3].trim()),
      expectsNextLine: false,
    };
  }

  // 3. Inline with delivery after colon: "Speaker: (delivery) text"
  const inlineAfter = trimmed.match(/^(?:\*{1,2})?([^:()\n]{1,36}?)(?:\*{1,2})?\s*:\s*\(([^)]{1,70})\)\s+(.+)$/);
  if (inlineAfter && isValidSpeakerCandidate(inlineAfter[1])) {
    return {
      style: "inline",
      speaker: cleanInlineMarkdown(inlineAfter[1]),
      delivery: inlineAfter[2].trim(),
      text: stripOuterQuotes(inlineAfter[3].trim()),
      expectsNextLine: false,
    };
  }

  // 4. Inline plain: "Speaker: text"
  const inlinePlain = trimmed.match(/^(?:\*{1,2})?([^:()\n]{1,34}?)(?:\*{1,2})?\s*:\s+(.+)$/);
  if (inlinePlain && isValidSpeakerCandidate(inlinePlain[1])) {
    return {
      style: "inline",
      speaker: cleanInlineMarkdown(inlinePlain[1]),
      delivery: "",
      text: stripOuterQuotes(inlinePlain[2].trim()),
      expectsNextLine: false,
    };
  }

  // 5. Unpunctuated: `SPEAKER (delivery) "quote"` or `Speaker (delivery) "quote"`
  const unpunctuated = trimmed.match(/^([A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ0-9\s'-]{0,28}?)\s+\(([^)]{1,70})\)\s+"(.+)"$/);
  if (unpunctuated && isValidSpeakerCandidate(unpunctuated[1])) {
    return {
      style: "unpunctuated",
      speaker: cleanInlineMarkdown(unpunctuated[1]),
      delivery: unpunctuated[2].trim(),
      text: unpunctuated[3].trim(),
      expectsNextLine: false,
    };
  }

  // 6. ALL-CAPS inline: `SPEAKER "quote"`
  const allCapsInline = trimmed.match(/^([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9\s'-]{1,26}?)\s+"(.+)"$/);
  if (allCapsInline && isValidSpeakerCandidate(allCapsInline[1])) {
    return {
      style: "allCaps",
      speaker: cleanInlineMarkdown(allCapsInline[1]),
      delivery: "",
      text: allCapsInline[2].trim(),
      expectsNextLine: false,
    };
  }

  // 7. Screenplay / Fountain ALL-CAPS speaker alone on a line, followed by dialogue or (parenthetical)
  const screenplaySpeaker = trimmed.match(/^([A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ0-9\s'-]{1,24})$/);
  if (
    screenplaySpeaker &&
    nextLine &&
    nextLine.trim() &&
    isValidSpeakerCandidate(screenplaySpeaker[1]) &&
    !/^(?:INT|EXT|FADE\s+IN|FADE\s+OUT|CUT\s+TO|THE\s+END|SFX|SCENE|ACT|CHOICES|RESPONSES)$/.test(
      screenplaySpeaker[1].trim()
    ) &&
    !matchSceneHeader(nextLine) &&
    !matchActHeader(nextLine)
  ) {
    return {
      style: "allCaps",
      speaker: cleanInlineMarkdown(screenplaySpeaker[1]),
      delivery: "",
      text: "",
      expectsNextLine: true,
    };
  }

  return null;
}

// Helper: checks if a line starts a distinct structural/typed block that MUST break any open monologue/dialogue
function startsDistinctBlock(lines, idx) {
  const candidate = (lines[idx] || "").trim();
  if (!candidate) return true;
  if (matchDividerLine(candidate)) return true;
  if (matchSceneHeader(candidate)) return true;
  if (matchActHeader(candidate)) return true;
  if (matchEndingMarker(candidate)) return true;
  if (matchChoiceBlockStart(candidate)) return true;
  if (matchResponsesHeader(candidate)) return true;
  if (matchChoiceResponseStart(candidate)) return true;
  if (matchEmailStart(lines, idx)) return true;
  if (matchThoughtHeader(candidate)) return true;
  if (matchSfxLine(candidate)) return true;
  if (matchUiLine(candidate)) return true;
  if (matchAudioCueLine(candidate)) return true;
  if (matchDialogueLine(candidate, lines[idx + 1] || "")) return true;
  if (isThirdPersonNarration(candidate)) return true;
  return false;
}

// Transition cue detector: spots lead-in narration/dialogue introducing the next Choice Set
const CHOICE_TRANSITION_CUE_RE =
  /\b(step\s+one|next\s+step|what\s+should|how\s+should|where\s+should|who\s+should|let's|alright,|okay,|replication|pinpointing|moving\s+on|time\s+to|before\s+we|now\s+what|what\s+now|ready\s+to|choose|decide)\b/i;

function isLeadInToNextChoiceSet(lines, idx, activeChoiceBlock, activeBranchIdx, hadBlankBefore) {
  if (!activeChoiceBlock || activeBranchIdx < 0) return false;
  const opts = activeChoiceBlock.options;
  if (opts.length < 2) return false;

  // Must be on the last option, and this branch must already have >= 1 real response beat
  if (activeBranchIdx < opts.length - 1) return false;
  const currentBranch = opts[activeBranchIdx];
  if (!currentBranch || currentBranch.beats.length === 0) return false;

  // At least one earlier branch should also be populated (so we're truly at the end of responses)
  const populatedEarlier = opts.slice(0, activeBranchIdx).some((o) => o.beats.length > 0);
  if (!populatedEarlier) return false;

  // Look ahead up to 3 non-empty lines to see if a new Choice Set / Show Choices begins right after this line
  let nonEmptySeen = 0;
  let foundChoiceAhead = false;
  let combinedLookahead = lines[idx]?.trim() || "";

  for (let k = idx + 1; k < lines.length && nonEmptySeen < 3; k += 1) {
    const t = lines[k].trim();
    if (!t) continue;
    if (matchDividerLine(t)) {
      // A divider right after this line before a Choice Set still counts as lead-in
      continue;
    }
    if (matchChoiceBlockStart(t)) {
      foundChoiceAhead = true;
      break;
    }
    if (
      matchSceneHeader(t) ||
      matchActHeader(t) ||
      matchEndingMarker(t) ||
      matchChoiceResponseStart(t)
    ) {
      return false;
    }
    nonEmptySeen += 1;
    combinedLookahead += ` ${t}`;
  }

  if (!foundChoiceAhead) return false;

  // If separated by a blank line from Choice N's response, or clearly frames/asks the next decision, break cleanly!
  if (hadBlankBefore) return true;
  if (/\?\s*["']?$/.test(combinedLookahead)) return true;
  if (CHOICE_TRANSITION_CUE_RE.test(combinedLookahead)) return true;
  if (currentBranch.beats.length >= 2) return true;

  return false;
}

// --- Core Structural Parser (shared by Pass 1 and Pass 2) ---

function parseScriptDocument(rawText) {
  const normalized = normalizeScriptText(rawText);
  const lines = normalized.split("\n");

  const patterns = {
    sceneHeaders: 0,
    actHeaders: 0,
    endingMarkers: 0,
    multilineDialogue: 0,
    inlineDialogue: 0,
    unpunctuatedDialogue: 0,
    allCapsDialogue: 0,
    chatLines: 0,
    thoughts: 0,
    sfx: 0,
    uiBlocks: 0,
    choiceBlocks: 0,
  };

  const scenes = [];
  let currentActTag = "";
  let firstDocumentHeading = "";

  function createScene(title, location = "") {
    return {
      title: title || `Scene ${scenes.length + 1}`,
      location,
      actTag: currentActTag,
      audioCue: "",
      isEnding: false,
      segments: [],
    };
  }

  let currentScene = null;
  let activeChoiceBlock = null;
  let activeChoicePhase = null; // "options" | "responses"
  let activeBranchIdx = -1;
  let activeUiFeed = "";
  let lastSpeaker = "";

  function ensureScene() {
    if (!currentScene) {
      currentScene = createScene("Scene 1", "");
      scenes.push(currentScene);
    }
    return currentScene;
  }

  function closeChoiceBlock() {
    activeChoiceBlock = null;
    activeChoicePhase = null;
    activeBranchIdx = -1;
  }

  function pushBeat(beat) {
    const scene = ensureScene();
    if (beat.speaker && isCastEligible(beat.speaker)) {
      lastSpeaker = beat.speaker;
    }

    if (activeChoiceBlock && activeChoicePhase === "responses" && activeBranchIdx >= 0) {
      const opt = activeChoiceBlock.options[activeBranchIdx];
      if (opt) {
        opt.beats.push(beat);
        return;
      }
    }

    if (activeChoiceBlock && activeChoicePhase === "options") {
      closeChoiceBlock();
    }

    const lastSeg = scene.segments[scene.segments.length - 1];
    if (lastSeg && lastSeg.type === "beats") {
      lastSeg.beats.push(beat);
    } else {
      scene.segments.push({ type: "beats", beats: [beat] });
    }
  }

  function startNewChoiceBlock(title = "") {
    const scene = ensureScene();
    closeChoiceBlock();
    patterns.choiceBlocks += 1;
    activeChoiceBlock = {
      type: "choice",
      title,
      options: [],
    };
    scene.segments.push(activeChoiceBlock);
    activeChoicePhase = "options";
    activeBranchIdx = -1;
  }

  function resolveBranchIndex(resp) {
    if (!activeChoiceBlock) return -1;

    if (resp.index !== null && resp.index >= 0) {
      while (activeChoiceBlock.options.length <= resp.index) {
        const num = activeChoiceBlock.options.length + 1;
        activeChoiceBlock.options.push({
          text:
            activeChoiceBlock.options.length === resp.index && resp.labelHint
              ? resp.labelHint
              : `Option ${num}`,
          condition: "",
          beats: [],
          isEnding: false,
        });
      }
      // Only enrich generic "Option N" placeholder — NEVER overwrite a real declared choice button text!
      const targetOpt = activeChoiceBlock.options[resp.index];
      if (resp.labelHint && /^Option \d+$/i.test(targetOpt.text)) {
        targetOpt.text = resp.labelHint;
      }
      return resp.index;
    }

    if (resp.labelHint) {
      const hintLow = resp.labelHint.toLowerCase();
      const foundIdx = activeChoiceBlock.options.findIndex((o) => {
        const optLow = o.text.toLowerCase();
        return optLow.includes(hintLow) || hintLow.includes(optLow);
      });
      if (foundIdx >= 0) return foundIdx;

      activeChoiceBlock.options.push({
        text: resp.labelHint,
        condition: "",
        beats: [],
        isEnding: false,
      });
      return activeChoiceBlock.options.length - 1;
    }

    return -1;
  }

  function parseInlineTextAsBeat(text) {
    if (!text) return;
    const trimmed = text.trim();
    const sfx = matchSfxLine(trimmed);
    if (sfx) {
      patterns.sfx += 1;
      pushBeat({ type: "sfx", speaker: "", delivery: "", text: sfx });
      return;
    }
    const ui = matchUiLine(trimmed);
    if (ui && ui.text) {
      patterns.uiBlocks += 1;
      if (ui.isChat) patterns.chatLines += 1;
      pushBeat({ type: "ui", speaker: ui.speaker, delivery: ui.delivery, text: ui.text });
      return;
    }
    const dlg = matchDialogueLine(trimmed, "");
    if (dlg && dlg.text) {
      const isThought = THOUGHT_DELIVERY_RE.test(dlg.delivery);
      if (isThought) {
        patterns.thoughts += 1;
      } else if (dlg.style === "inline") {
        patterns.inlineDialogue += 1;
      } else if (dlg.style === "unpunctuated") {
        patterns.unpunctuatedDialogue += 1;
      } else if (dlg.style === "allCaps") {
        patterns.allCapsDialogue += 1;
      }
      pushBeat({
        type: isThought ? "thought" : "dialogue",
        speaker: dlg.speaker,
        delivery: isThought
          ? dlg.delivery.replace(THOUGHT_DELIVERY_RE, "").replace(/^[\s,;-]+|[\s,;-]+$/g, "") ||
            "internal"
          : dlg.delivery,
        text: dlg.text,
      });
      return;
    }
    // Quoted response line right after `Choice 1: "..."` -> spoken dialogue from lead/last speaker
    if (trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length > 2) {
      patterns.inlineDialogue += 1;
      pushBeat({
        type: "dialogue",
        speaker: lastSpeaker || "Protagonist",
        delivery: "",
        text: stripOuterQuotes(trimmed),
      });
      return;
    }
    pushBeat({ type: "action", speaker: "", delivery: "", text: stripOuterQuotes(trimmed) });
  }

  let i = 0;
  let hadBlankLine = false;
  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      activeUiFeed = "";
      hadBlankLine = true;
      i += 1;
      continue;
    }

    const sawBlankBeforeLine = hadBlankLine;
    hadBlankLine = false;

    // 0. Divider lines (=====, ---, ***) — cleanly flush pending blocks without emitting literal text
    if (matchDividerLine(line)) {
      activeUiFeed = "";
      if (activeChoiceBlock && activeChoicePhase === "responses") {
        closeChoiceBlock();
      }
      i += 1;
      continue;
    }

    // 1. Ending marker
    const ending = matchEndingMarker(line);
    if (ending) {
      patterns.endingMarkers += 1;
      const scene = ensureScene();
      if (activeChoiceBlock && activeChoicePhase === "responses" && activeBranchIdx >= 0) {
        const opt = activeChoiceBlock.options[activeBranchIdx];
        if (opt) {
          opt.isEnding = true;
          opt.beats.push({ type: "action", speaker: "", delivery: "", text: ending.label });
        }
      } else {
        closeChoiceBlock();
        scene.isEnding = true;
        pushBeat({ type: "action", speaker: "", delivery: "", text: ending.label });
      }
      i += 1;
      continue;
    }

    // 2. Act header
    const act = matchActHeader(line);
    if (act) {
      patterns.actHeaders += 1;
      closeChoiceBlock();
      activeUiFeed = "";
      currentActTag = act.tag;
      if (!firstDocumentHeading) {
        firstDocumentHeading = act.subtitle ? `${act.tag} — ${act.subtitle}` : act.tag;
      }
      let look = i + 1;
      while (look < lines.length && (!lines[look].trim() || matchDividerLine(lines[look]))) look += 1;
      const nextNonEmpty = lines[look]?.trim() || "";
      if (nextNonEmpty && !matchSceneHeader(nextNonEmpty) && !matchActHeader(nextNonEmpty)) {
        const title = act.subtitle ? `${act.tag} · ${toDisplayTitleCase(act.subtitle)}` : act.tag;
        currentScene = createScene(title, "");
        scenes.push(currentScene);
      } else {
        currentScene = null;
      }
      i += 1;
      continue;
    }

    // 3. Scene header
    const sceneHdr = matchSceneHeader(line);
    if (sceneHdr) {
      patterns.sceneHeaders += 1;
      closeChoiceBlock();
      activeUiFeed = "";
      if (!firstDocumentHeading) {
        firstDocumentHeading = sceneHdr.title;
      }
      currentScene = createScene(sceneHdr.title, sceneHdr.location);
      scenes.push(currentScene);
      i += 1;
      continue;
    }

    // 4. Reconvergence marker (closes active choice block)
    if (activeChoiceBlock) {
      const recon = matchReconvergeMarker(line);
      if (recon) {
        closeChoiceBlock();
        if (recon.text) {
          pushBeat({ type: "action", speaker: "", delivery: "", text: recon.text });
        }
        i += 1;
        continue;
      }
    }

    // 5. Choice block start ("Show Choices:", "Choice Set 1:", "Choices:")
    const choiceStart = matchChoiceBlockStart(line);
    if (choiceStart) {
      activeUiFeed = "";
      startNewChoiceBlock(choiceStart.title);
      i += 1;
      continue;
    }

    // 6. Explicit "Responses:" header inside a choice block
    if (activeChoiceBlock && matchResponsesHeader(line)) {
      activeUiFeed = "";
      activeChoicePhase = "responses";
      activeBranchIdx = -1;
      i += 1;
      continue;
    }

    // 7. Choice response branch start ("If choice 1:", "Choice 1:", "Option 2:")
    const respStart = matchChoiceResponseStart(line);
    if (respStart) {
      // Determine if we're in "options" phase listing Choice 1 / Choice 2 before Responses:
      let isOptionListDeclaration = false;
      if (
        activeChoiceBlock &&
        activeChoicePhase === "options" &&
        !respStart.isExplicitIf &&
        respStart.inlineText &&
        (respStart.index === null || respStart.index >= activeChoiceBlock.options.length)
      ) {
        let look = i + 1;
        while (look < lines.length && !lines[look].trim()) look += 1;
        const peekLine = lines[look]?.trim() || "";
        const peekIsOption =
          Boolean(matchChoiceListItem(peekLine, true)) ||
          Boolean(matchResponsesHeader(peekLine)) ||
          Boolean(matchChoiceResponseStart(peekLine));
        if (peekIsOption) {
          isOptionListDeclaration = true;
        }
      }

      if (!isOptionListDeclaration) {
        activeUiFeed = "";
        if (!activeChoiceBlock) {
          startNewChoiceBlock("");
        }
        activeChoicePhase = "responses";

        // Check if this choice slot ALREADY has a real declared choice button text from the options list.
        // If it DOES, NEVER treat inlineText as a choice label — always parse inlineText as real response beats!
        const existingOpt =
          respStart.index !== null && respStart.index >= 0
            ? activeChoiceBlock.options[respStart.index]
            : null;
        const alreadyHasDeclaredLabel = Boolean(
          existingOpt && existingOpt.text && !/^Option \d+$/i.test(existingOpt.text)
        );

        let inlineUsedAsLabel = false;
        if (
          !alreadyHasDeclaredLabel &&
          !respStart.isExplicitIf &&
          !respStart.labelHint &&
          respStart.inlineText &&
          respStart.inlineText.length <= 72 &&
          !matchDialogueLine(respStart.inlineText, "") &&
          !matchSfxLine(respStart.inlineText) &&
          !matchUiLine(respStart.inlineText)
        ) {
          const parsedLabel = parseChoiceItemText(respStart.inlineText);
          const idx = resolveBranchIndex({ ...respStart, labelHint: parsedLabel.text });
          if (idx >= 0) {
            activeBranchIdx = idx;
            if (parsedLabel.condition && !activeChoiceBlock.options[idx].condition) {
              activeChoiceBlock.options[idx].condition = parsedLabel.condition;
            }
            if (parsedLabel.inlineOutcome) {
              parseInlineTextAsBeat(parsedLabel.inlineOutcome);
            }
            inlineUsedAsLabel = true;
          }
        }

        if (!inlineUsedAsLabel) {
          activeBranchIdx = resolveBranchIndex(respStart);
          if (respStart.inlineText) {
            parseInlineTextAsBeat(respStart.inlineText);
          }
        }

        i += 1;
        continue;
      }
    }

    // 8. Choice list items while in "options" phase (numbered, lettered, bulleted, or quoted button lines)
    if (activeChoiceBlock && activeChoicePhase === "options") {
      const item = matchChoiceListItem(line, true);
      if (item && item.text) {
        const opt = {
          text: item.text,
          condition: item.condition,
          beats: [],
          isEnding: false,
        };
        activeChoiceBlock.options.push(opt);
        if (item.inlineOutcome) {
          const prevPhase = activeChoicePhase;
          activeChoicePhase = "responses";
          activeBranchIdx = activeChoiceBlock.options.length - 1;
          parseInlineTextAsBeat(item.inlineOutcome);
          activeChoicePhase = prevPhase;
          activeBranchIdx = -1;
        }
        i += 1;
        continue;
      }
    }

    // 8b. Prevent Choice-N transition lead-in bleed before a consecutive Choice Set / Show Choices
    if (
      activeChoiceBlock &&
      activeChoicePhase === "responses" &&
      activeBranchIdx >= 0 &&
      isLeadInToNextChoiceSet(lines, i, activeChoiceBlock, activeBranchIdx, sawBlankBeforeLine)
    ) {
      closeChoiceBlock();
    }

    // 9. Ambient / Music Audio Cue line
    const audioCue = matchAudioCueLine(line);
    if (audioCue) {
      const scene = ensureScene();
      if (!scene.audioCue) {
        scene.audioCue = audioCue;
      } else {
        patterns.sfx += 1;
        pushBeat({ type: "sfx", speaker: "", delivery: "", text: audioCue });
      }
      i += 1;
      continue;
    }

    // 10. Email block (`From:` / `Subject:`) — cleanly consumes Subject + Dear... body + — Sender sign-off
    if (matchEmailStart(lines, i)) {
      patterns.uiBlocks += 1;
      let sender = "";
      let subject = "";
      const bodyLines = [];
      let sawSignoff = false;

      while (i < lines.length) {
        const cur = lines[i].trim();

        if (!cur) {
          // Stop after sign-off, or peek across a single blank line only if email clearly continues
          if (sawSignoff) {
            i += 1;
            break;
          }
          const next = (lines[i + 1] || "").trim();
          if (
            !next ||
            startsDistinctBlock(lines, i + 1) ||
            isThirdPersonNarration(next)
          ) {
            i += 1;
            break;
          }
          // Continue across 1 blank line inside email (e.g. between Subject/Dear/paragraphs/signoff)
          if (
            bodyLines.length === 0 ||
            /^Dear\b/i.test(next) ||
            isEmailSignoffLine(next) ||
            bodyLines.length <= 4
          ) {
            i += 1;
            continue;
          }
          i += 1;
          break;
        }

        const fromM = cur.match(/^From\s*:\s*(.+)$/i);
        const toM = cur.match(/^To\s*:\s*(.+)$/i);
        const dateM = cur.match(/^Date\s*:\s*(.+)$/i);
        const subjM = cur.match(/^Subject\s*:\s*(.+)$/i);

        if (fromM && bodyLines.length === 0) {
          sender = fromM[1].trim();
          i += 1;
          continue;
        }
        if (subjM && bodyLines.length === 0) {
          subject = subjM[1].trim();
          i += 1;
          continue;
        }
        if ((toM || dateM) && bodyLines.length === 0) {
          i += 1;
          continue;
        }

        // Never let an email block swallow stage narration, dialogue, dividers, or next scene
        if (
          matchDividerLine(cur) ||
          matchSceneHeader(cur) ||
          matchActHeader(cur) ||
          matchChoiceBlockStart(cur) ||
          matchChoiceResponseStart(cur) ||
          matchEndingMarker(cur) ||
          matchThoughtHeader(cur) ||
          matchSfxLine(cur) ||
          matchUiLine(cur) ||
          matchDialogueLine(cur, lines[i + 1] || "") ||
          isThirdPersonNarration(cur)
        ) {
          break;
        }

        bodyLines.push(cur);
        i += 1;

        if (isEmailSignoffLine(cur)) {
          sawSignoff = true;
          // If signoff was "Best," / "Regards," without a name on the same line, grab one short name line
          if (/^(?:Best|Sincerely|Regards|Warmly|Cheers|Thanks|Kind\s+regards|Best\s+regards),?$/i.test(cur)) {
            const sigName = (lines[i] || "").trim();
            if (
              sigName &&
              sigName.length <= 40 &&
              !startsDistinctBlock(lines, i) &&
              !isThirdPersonNarration(sigName)
            ) {
              bodyLines.push(sigName);
              i += 1;
            }
          }
          break;
        }
      }

      const deliveryLabel = subject
        ? sender
          ? `${subject} · ${sender}`
          : subject
        : sender || "Inbox";

      pushBeat({
        type: "ui",
        speaker: "Email",
        delivery: deliveryLabel,
        text: bodyLines.join("\n") || subject || "New email",
      });
      continue;
    }

    // 11. Explicit Inner Monologue / Thought block (strictly breaks on narration/email/UI/SFX/dialogue)
    const thoughtHdr = matchThoughtHeader(line);
    if (thoughtHdr) {
      patterns.thoughts += 1;
      activeUiFeed = "";
      let text = stripOuterQuotes(thoughtHdr.inlineText);
      const speaker = thoughtHdr.speaker || lastSpeaker || "Inner Monologue";

      if (!text) {
        const collected = [];
        let sawQuotedLine = false;
        let j = i + 1;
        while (j < lines.length) {
          const next = lines[j].trim();
          if (!next) break;
          if (startsDistinctBlock(lines, j)) break;
          // If monologue already captured a quoted thought line and the next line is unquoted, stop cleanly
          if (sawQuotedLine && !next.startsWith('"')) break;
          if (next.startsWith('"') && next.endsWith('"')) sawQuotedLine = true;
          collected.push(stripOuterQuotes(next));
          j += 1;
        }
        if (collected.length > 0) {
          text = collected.join(" ");
          i = j - 1;
        }
      }

      if (text) {
        pushBeat({
          type: "thought",
          speaker,
          delivery: thoughtHdr.delivery || "internal",
          text,
        });
      }
      i += 1;
      continue;
    }

    // 12. SFX cue line
    const sfxText = matchSfxLine(line);
    if (sfxText) {
      patterns.sfx += 1;
      pushBeat({ type: "sfx", speaker: "", delivery: "", text: sfxText });
      i += 1;
      continue;
    }

    // 13. UI / Phone / Chat / Notification line
    const uiMatch = matchUiLine(line);
    if (uiMatch) {
      patterns.uiBlocks += 1;
      if (uiMatch.isChat) patterns.chatLines += 1;

      if (uiMatch.opensFeed) {
        activeUiFeed = uiMatch.opensFeed;
      }

      if (uiMatch.text) {
        pushBeat({
          type: "ui",
          speaker: uiMatch.speaker,
          delivery: uiMatch.delivery || activeUiFeed || "",
          text: uiMatch.text,
        });
      } else if (!uiMatch.opensFeed) {
        const next = lines[i + 1]?.trim() || "";
        if (next && !startsDistinctBlock(lines, i + 1)) {
          pushBeat({
            type: "ui",
            speaker: uiMatch.speaker,
            delivery: uiMatch.delivery,
            text: stripOuterQuotes(next),
          });
          i += 1;
        }
      }
      i += 1;
      continue;
    }

    // 14. Active Stream Chat / Comment feed lines (e.g. "Alex: wait what?")
    if (activeUiFeed) {
      const chatInline = line.match(/^([^:]{1,28})\s*:\s+(.+)$/);
      if (chatInline) {
        patterns.uiBlocks += 1;
        patterns.chatLines += 1;
        pushBeat({
          type: "ui",
          speaker: cleanInlineMarkdown(chatInline[1]),
          delivery: activeUiFeed,
          text: stripOuterQuotes(chatInline[2].trim()),
        });
        i += 1;
        continue;
      }
    }

    // 15. Dialogue lines (multi-line, inline, unpunctuated, ALL-CAPS, screenplay)
    const nextRaw = lines[i + 1] || "";
    const dlg = matchDialogueLine(line, nextRaw);
    if (dlg) {
      let delivery = dlg.delivery;
      let text = dlg.text;

      if (dlg.expectsNextLine) {
        let j = i + 1;
        const nextTrim = (lines[j] || "").trim();
        const parenOnly = nextTrim.match(/^\(([^)]{1,70})\)$/);
        if (parenOnly && !delivery) {
          delivery = parenOnly[1].trim();
          j += 1;
        }

        const speechLines = [];
        while (j < lines.length) {
          const candidate = lines[j].trim();
          if (!candidate) break;
          if (startsDistinctBlock(lines, j)) break;
          speechLines.push(stripOuterQuotes(candidate));
          j += 1;
          // Stop cleanly right after a closing quote unless the immediately following line is another quote
          if (candidate.endsWith('"')) {
            const after = (lines[j] || "").trim();
            if (!after.startsWith('"')) break;
          }
        }

        if (speechLines.length > 0) {
          text = speechLines.join(" ");
          i = j - 1;
        }
      }

      if (text) {
        const isThought = THOUGHT_DELIVERY_RE.test(delivery);
        if (isThought) {
          patterns.thoughts += 1;
        } else if (dlg.style === "multiline") {
          patterns.multilineDialogue += 1;
        } else if (dlg.style === "inline") {
          patterns.inlineDialogue += 1;
        } else if (dlg.style === "unpunctuated") {
          patterns.unpunctuatedDialogue += 1;
        } else if (dlg.style === "allCaps") {
          patterns.allCapsDialogue += 1;
        }

        const cleanedDelivery = isThought
          ? delivery.replace(THOUGHT_DELIVERY_RE, "").replace(/^[\s,;-]+|[\s,;-]+$/g, "") ||
            "internal"
          : delivery;

        pushBeat({
          type: isThought ? "thought" : "dialogue",
          speaker: dlg.speaker,
          delivery: cleanedDelivery,
          text,
        });
        i += 1;
        continue;
      }
    }

    // 16. Fallback: Stage action / narration beat
    const cleanedAction = cleanInlineMarkdown(line);
    if (cleanedAction) {
      pushBeat({
        type: "action",
        speaker: "",
        delivery: "",
        text: cleanedAction,
      });
    }
    i += 1;
  }

  const nonEmptyScenes = scenes.filter((s) =>
    s.segments.some(
      (seg) =>
        (seg.type === "beats" && seg.beats.length > 0) ||
        (seg.type === "choice" && seg.options.length > 0)
    )
  );

  return {
    scenes: nonEmptyScenes,
    patterns,
    firstDocumentHeading,
  };
}

// --- Cast Roster & Typo Merge Analyzer ---

function buildCastProfile(scenes) {
  const groups = new Map();

  function visitBeat(beat) {
    if (!beat || !beat.speaker) return;
    if (beat.type !== "dialogue" && beat.type !== "thought") return;
    if (!isCastEligible(beat.speaker)) return;

    const key = normalizeSpeakerKey(beat.speaker);
    if (!key) return;
    if (!groups.has(key)) {
      groups.set(key, { key, count: 0, variants: new Map() });
    }
    const g = groups.get(key);
    g.count += 1;
    const rawVariant = cleanInlineMarkdown(beat.speaker).trim();
    g.variants.set(rawVariant, (g.variants.get(rawVariant) || 0) + 1);
  }

  for (const scene of scenes) {
    for (const seg of scene.segments) {
      if (seg.type === "beats") {
        seg.beats.forEach(visitBeat);
      } else if (seg.type === "choice") {
        seg.options.forEach((opt) => opt.beats.forEach(visitBeat));
      }
    }
  }

  const entries = [...groups.values()].map((g) => {
    let bestName = "";
    let bestScore = -1;
    const variantList = [];

    for (const [variant, vCount] of g.variants.entries()) {
      variantList.push(variant);
      const score =
        (hasDiacritics(variant) ? 5 : 0) +
        (isMixedTitleCase(variant) ? 4 : 0) +
        Math.min(vCount, 3) * 0.5;
      if (score > bestScore) {
        bestScore = score;
        bestName = variant;
      }
    }

    const displayName = isMixedTitleCase(bestName) ? bestName : toDisplayTitleCase(bestName);
    return {
      key: g.key,
      name: displayName,
      count: g.count,
      variants: variantList,
    };
  });

  entries.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  // Detect 1-edit-distance typos against more frequent cast members
  const suggestedMerges = [];
  const mergedKeys = new Set();

  for (let i = 0; i < entries.length; i += 1) {
    const cand = entries[i];
    if (cand.key.length < 4) continue;

    for (let j = 0; j < i; j += 1) {
      const target = entries[j];
      if (mergedKeys.has(target.key)) continue;
      if (target.count < cand.count) continue;
      if (target.count === cand.count && cand.count > 1) continue;
      if (cand.key.length < 5 && cand.key[0] !== target.key[0]) continue;
      if (Math.abs(cand.key.length - target.key.length) > 1) continue;

      if (levenshtein(cand.key, target.key) === 1) {
        suggestedMerges.push({
          fromKey: cand.key,
          fromName: cand.name,
          toKey: target.key,
          toName: target.name,
          count: cand.count,
        });
        mergedKeys.add(cand.key);
        break;
      }
    }
  }

  const castCandidates = entries.map((entry, idx) => {
    let role = "NPC";
    if (entry.key === "narrator") role = "Narrator";
    else if (idx === 0) role = "Protagonist";
    else if (idx === 1) role = "Companion";
    return {
      ...entry,
      role,
      color: IMPORT_CAST_PALETTE[idx % IMPORT_CAST_PALETTE.length],
    };
  });

  return { castCandidates, suggestedMerges };
}

function buildDetectedLabels(patterns) {
  const labels = [];
  if (patterns.sceneHeaders > 0) labels.push("Scene headers");
  if (patterns.actHeaders > 0) labels.push("Act markers");
  if (patterns.multilineDialogue > 0) labels.push("Multi-line dialogue");
  if (patterns.inlineDialogue > 0) labels.push("Inline dialogue");
  if (patterns.unpunctuatedDialogue > 0) labels.push("Unpunctuated cues");
  if (patterns.allCapsDialogue > 0) labels.push("ALL-CAPS dialogue");
  if (patterns.thoughts > 0) labels.push("Inner monologue");
  if (patterns.sfx > 0) labels.push("SFX cues");
  if (patterns.uiBlocks > 0) labels.push("UI / Phone / Email");
  if (patterns.chatLines > 0) labels.push("Chat handles");
  if (patterns.choiceBlocks > 0) labels.push("Choice sets");
  if (patterns.endingMarkers > 0) labels.push("Ending markers");
  return labels;
}

/**
 * PASS 1 — Document Pattern Profiler
 */
export function analyzeScriptPatterns(rawText) {
  if (!rawText || !String(rawText).trim()) {
    return {
      patterns: {
        sceneHeaders: 0,
        actHeaders: 0,
        endingMarkers: 0,
        multilineDialogue: 0,
        inlineDialogue: 0,
        unpunctuatedDialogue: 0,
        allCapsDialogue: 0,
        chatLines: 0,
        thoughts: 0,
        sfx: 0,
        uiBlocks: 0,
        choiceBlocks: 0,
      },
      detectedLabels: [],
      castCandidates: [],
      suggestedMerges: [],
      suggestedTitle: "",
      sceneCount: 0,
      choiceBlockCount: 0,
      totalBeats: 0,
    };
  }

  const { scenes, patterns, firstDocumentHeading } = parseScriptDocument(rawText);
  const { castCandidates, suggestedMerges } = buildCastProfile(scenes);

  let totalBeats = 0;
  let choiceBlockCount = 0;
  for (const s of scenes) {
    for (const seg of s.segments) {
      if (seg.type === "beats") {
        totalBeats += seg.beats.length;
      } else if (seg.type === "choice") {
        choiceBlockCount += 1;
        seg.options.forEach((o) => {
          totalBeats += o.beats.length;
        });
      }
    }
  }

  return {
    patterns,
    detectedLabels: buildDetectedLabels(patterns),
    castCandidates,
    suggestedMerges,
    suggestedTitle: firstDocumentHeading || scenes[0]?.title || "Imported story",
    sceneCount: scenes.length,
    choiceBlockCount,
    totalBeats,
  };
}

// --- Mood & Kind Inference ---

function inferMoodForNode(beats, location = "", title = "") {
  const scores = new Map();

  function scoreText(text, weight) {
    if (!text) return;
    const low = text.toLowerCase();
    for (const rule of MOOD_RULES) {
      for (const kw of rule.keywords) {
        if (low.includes(kw)) {
          scores.set(rule.mood, (scores.get(rule.mood) || 0) + weight);
        }
      }
    }
  }

  scoreText(location, 1.5);
  scoreText(title, 1);

  for (const beat of beats) {
    if (beat.delivery) scoreText(beat.delivery, 2.5);
    if (beat.type === "action" || beat.type === "sfx") scoreText(beat.text, 1.2);
    else if (beat.type === "thought") scoreText(beat.text, 0.9);
    else scoreText(beat.text, 0.45);
  }

  let bestMood = "";
  let bestScore = 0;
  for (const [mood, score] of scores.entries()) {
    if (score > bestScore) {
      bestScore = score;
      bestMood = mood;
    }
  }

  return bestScore >= 1.5 ? bestMood : "";
}

function inferNodeKind(beats, isEnding) {
  if (isEnding) return "ending";
  if (!beats.length) return "dialogue";

  const hasDialogue = beats.some((b) => b.type === "dialogue");
  if (hasDialogue) return "dialogue";

  const hasThought = beats.some((b) => b.type === "thought");
  if (hasThought) return "narration";

  const allActionOrSfx = beats.every((b) => b.type === "action" || b.type === "sfx");
  if (allActionOrSfx) return "action";

  return "narration";
}

// --- Smart Balanced Pacing Splits (eliminates awkward 10 + 10 + 2 orphan chains) ---

export function splitBeatsBalanced(beats, maxLines) {
  if (!maxLines || !Number.isFinite(maxLines) || maxLines <= 0 || beats.length <= maxLines) {
    return [beats];
  }

  const total = beats.length;
  const k = Math.ceil(total / maxLines);
  if (k <= 1) return [beats];

  const minChunkSize = maxLines >= 8 ? 4 : Math.max(2, Math.floor(maxLines * 0.5));

  const chunks = [];
  let prevCut = 0;

  for (let p = 1; p < k; p += 1) {
    const remainingPartsAfter = k - p;
    const remainingTotal = total - prevCut;
    const remainingParts = remainingPartsAfter + 1;
    const idealCut = prevCut + Math.round(remainingTotal / remainingParts);

    const lowerBound = Math.max(
      prevCut + minChunkSize,
      total - remainingPartsAfter * maxLines,
      idealCut - 3
    );
    const upperBound = Math.min(
      prevCut + maxLines,
      total - remainingPartsAfter * minChunkSize,
      idealCut + 3
    );

    let bestCut = Math.max(lowerBound, Math.min(upperBound, idealCut));
    let bestScore = -Infinity;

    for (let cut = lowerBound; cut <= upperBound; cut += 1) {
      const prev = beats[cut - 1];
      const next = beats[cut];
      if (!prev || !next) continue;

      let score = -Math.abs(cut - idealCut) * 1.1;
      if (next.type === "sfx" || next.type === "ui") score += 3.5;
      else if (prev.type === "sfx" || prev.type === "ui") score += 3.0;
      else if (next.type === "action") score += 2.5;
      else if (
        prev.speaker &&
        next.speaker &&
        normalizeSpeakerKey(prev.speaker) !== normalizeSpeakerKey(next.speaker)
      ) {
        score += 1.5;
      }

      if (score > bestScore) {
        bestScore = score;
        bestCut = cut;
      }
    }

    chunks.push(beats.slice(prevCut, bestCut));
    prevCut = bestCut;
  }

  chunks.push(beats.slice(prevCut));
  return chunks;
}

/**
 * PASS 2 — Graph Builder
 */
export function buildGraphFromScript(rawText, options = {}) {
  const {
    maxLinesPerNode = 14,
    detectMoods = true,
    aliasMap = null,
    nameOverrides = {},
    idPrefix = null,
  } = options;

  const parsed = parseScriptDocument(rawText);
  const { scenes, patterns, firstDocumentHeading } = parsed;
  const { castCandidates, suggestedMerges } = buildCastProfile(scenes);

  const prefix = idPrefix || `imp-${Date.now().toString(36)}`;
  let nodeCounter = 0;
  let edgeCounter = 0;
  let beatCounter = 0;
  let choiceCounter = 0;

  const effectiveAliases = new Map();
  if (aliasMap && typeof aliasMap === "object") {
    Object.entries(aliasMap).forEach(([fromKey, toKey]) => {
      if (fromKey && toKey && fromKey !== toKey) {
        effectiveAliases.set(fromKey, toKey);
      }
    });
  } else {
    suggestedMerges.forEach((m) => {
      effectiveAliases.set(m.fromKey, m.toKey);
    });
  }

  function resolveCanonicalKey(rawKey) {
    let curr = rawKey;
    const seen = new Set();
    while (effectiveAliases.has(curr) && !seen.has(curr)) {
      seen.add(curr);
      curr = effectiveAliases.get(curr);
    }
    return curr;
  }

  const castByKey = new Map();
  const finalCast = [];

  for (const cand of castCandidates) {
    const resolvedKey = resolveCanonicalKey(cand.key);
    if (resolvedKey !== cand.key) continue;

    const customName =
      typeof nameOverrides[resolvedKey] === "string" && nameOverrides[resolvedKey].trim()
        ? nameOverrides[resolvedKey].trim()
        : cand.name;

    const charObj = {
      id: `char-${prefix}-${resolvedKey.replace(/[^a-z0-9]+/g, "-")}`,
      name: customName,
      role: cand.role,
      color: cand.color,
      avatar: "",
      bio: "",
    };
    castByKey.set(resolvedKey, charObj);
    finalCast.push(charObj);
  }

  function hydrateBeat(rawBeat) {
    beatCounter += 1;
    const id = `beat-${prefix}-${beatCounter}`;
    let speaker = rawBeat.speaker || "";
    let characterId = "";

    if ((rawBeat.type === "dialogue" || rawBeat.type === "thought") && speaker) {
      const key = normalizeSpeakerKey(speaker);
      const resolvedKey = resolveCanonicalKey(key);
      const castMember = castByKey.get(resolvedKey);
      if (castMember) {
        speaker = castMember.name;
        characterId = castMember.id;
      } else {
        speaker = isMixedTitleCase(speaker) ? speaker : toDisplayTitleCase(speaker);
      }
    }

    return {
      id,
      type: rawBeat.type || "dialogue",
      speaker,
      characterId,
      delivery: rawBeat.delivery || "",
      text: rawBeat.text || "",
    };
  }

  const nodes = [];
  const edges = [];

  function createNode({
    title,
    beats,
    location = "",
    audioCue = "",
    tags = [],
    isEnding = false,
    choices = [],
    notes = "",
    groupKey = "",
    groupLabel = "",
  }) {
    nodeCounter += 1;
    const id = `node-${prefix}-${nodeCounter}`;
    const hydratedBeats = beats.map(hydrateBeat);
    const firstSpeaking = hydratedBeats.find((b) => b.speaker?.trim());
    const firstWithChar = hydratedBeats.find((b) => b.characterId);
    const kind = inferNodeKind(hydratedBeats, isEnding);
    const mood = detectMoods ? inferMoodForNode(hydratedBeats, location, title) : "";

    const node = {
      id,
      type: "dialogue",
      position: { x: 0, y: 0 },
      data: {
        kind,
        title,
        speaker: firstSpeaking?.speaker || "",
        characterId: firstWithChar?.characterId || "",
        mood,
        location,
        audioCue,
        image: "",
        tags: [...new Set(tags.filter(Boolean))],
        notes,
        collapsed: false,
        beats: hydratedBeats,
        choices,
        ...(groupKey ? { groupKey } : {}),
        ...(groupLabel ? { groupLabel } : {}),
      },
    };
    nodes.push(node);
    return node;
  }

  function addLinearEdge(sourceId, targetId) {
    if (!sourceId || !targetId || sourceId === targetId) return;
    edgeCounter += 1;
    edges.push({
      id: `edge-${prefix}-${edgeCounter}`,
      source: sourceId,
      target: targetId,
      type: "default",
      animated: false,
      data: {
        lineStyle: "solid",
      },
    });
  }

  function addChoiceEdge(sourceId, sourceHandle, targetId, choiceNumber, colorIndex) {
    if (!sourceId || !targetId) return;
    edgeCounter += 1;
    edges.push({
      id: `edge-${prefix}-${edgeCounter}`,
      source: sourceId,
      sourceHandle,
      target: targetId,
      type: "default",
      label: String(choiceNumber),
      animated: true,
      data: {
        color: BRANCH_WIRE_COLORS[colorIndex % BRANCH_WIRE_COLORS.length],
        lineStyle: "flow",
      },
    });
  }

  let openTails = [];

  function connectFromOpenTails(targetNodeId) {
    for (const tailId of openTails) {
      addLinearEdge(tailId, targetNodeId);
    }
    openTails = [];
  }

  const effectiveMaxLines =
    maxLinesPerNode === "unlimited" || maxLinesPerNode === 0 || maxLinesPerNode === null
      ? Infinity
      : Number(maxLinesPerNode) || 14;

  let branchCount = 0;

  for (let sceneIdx = 0; sceneIdx < scenes.length; sceneIdx += 1) {
    const scene = scenes[sceneIdx];
    const baseTags = scene.actTag ? [scene.actTag] : [];
    const sceneGroupKey = `scene-${prefix}-${sceneIdx + 1}`;
    const sceneGroupLabel = scene.title;
    let partIndex = 0;
    let sceneLastNode = null;

    for (let sIdx = 0; sIdx < scene.segments.length; sIdx += 1) {
      const seg = scene.segments[sIdx];
      const isLastSegInScene = sIdx === scene.segments.length - 1;

      if (seg.type === "beats") {
        if (seg.beats.length === 0) continue;
        const chunks = splitBeatsBalanced(seg.beats, effectiveMaxLines);

        for (let cIdx = 0; cIdx < chunks.length; cIdx += 1) {
          partIndex += 1;
          const isFinalChunkOfScene = isLastSegInScene && cIdx === chunks.length - 1;
          const nodeTitle = partIndex === 1 ? scene.title : `${scene.title} (${partIndex})`;

          const node = createNode({
            title: nodeTitle,
            beats: chunks[cIdx],
            location: partIndex === 1 ? scene.location : "",
            audioCue: partIndex === 1 ? scene.audioCue : "",
            tags: baseTags,
            isEnding: isFinalChunkOfScene && scene.isEnding,
            groupKey: sceneGroupKey,
            groupLabel: sceneGroupLabel,
          });

          connectFromOpenTails(node.id);
          sceneLastNode = node;
          openTails = node.data.kind === "ending" ? [] : [node.id];
        }
      } else if (seg.type === "choice") {
        if (seg.options.length === 0) continue;
        branchCount += 1;

        let parentNode = sceneLastNode;
        if (
          !parentNode ||
          parentNode.data.choices.length > 0 ||
          parentNode.data.kind === "ending" ||
          openTails.length !== 1 ||
          openTails[0] !== parentNode.id
        ) {
          partIndex += 1;
          const promptTitle = seg.title
            ? truncateText(seg.title, 30)
            : partIndex === 1
              ? scene.title
              : `Choice ${branchCount}`;
          parentNode = createNode({
            title: promptTitle,
            beats: [
              {
                type: "action",
                speaker: "",
                delivery: "",
                text: seg.title || "Choose how to respond.",
              },
            ],
            location: partIndex === 1 ? scene.location : "",
            tags: [...baseTags, "Crossroads"],
            groupKey: sceneGroupKey,
            groupLabel: sceneGroupLabel,
          });
          connectFromOpenTails(parentNode.id);
        } else if (seg.title && partIndex > 1 && parentNode.data.title.startsWith(scene.title)) {
          // Give reconvergence lead-in cards a crisp, non-repetitive title from the Choice Set heading
          parentNode.data.title = truncateText(seg.title, 30);
        }

        const builtChoices = seg.options.map((opt, idx) => {
          choiceCounter += 1;
          return {
            id: `choice-${prefix}-${choiceCounter}`,
            text: opt.text || `Choice ${idx + 1}`,
            ...(opt.condition ? { condition: opt.condition } : {}),
          };
        });

        parentNode.data.choices = builtChoices;
        openTails = [];

        const nextTails = [];
        for (let oIdx = 0; oIdx < seg.options.length; oIdx += 1) {
          const opt = seg.options[oIdx];
          const choiceObj = builtChoices[oIdx];
          const shortChoiceLabel = truncateText(opt.condition || opt.text || `Branch ${oIdx + 1}`, 24);
          const branchTitle = `Choice ${oIdx + 1} · ${shortChoiceLabel}`;

          // Never generate synthetic "Outcome for: ..." placeholder text;
          // use real parsed response beats, or fall back cleanly to the player's chosen line
          const branchBeats =
            opt.beats.length > 0
              ? opt.beats
              : [
                  {
                    type: "dialogue",
                    speaker: finalCast[0]?.name || "Protagonist",
                    delivery: "",
                    text: opt.text || `Choice ${oIdx + 1}`,
                  },
                ];

          const branchChunks = splitBeatsBalanced(branchBeats, effectiveMaxLines);
          let prevBranchNode = null;

          for (let bcIdx = 0; bcIdx < branchChunks.length; bcIdx += 1) {
            const isLastBranchChunk = bcIdx === branchChunks.length - 1;
            const bNode = createNode({
              title: bcIdx === 0 ? branchTitle : `${branchTitle} (${bcIdx + 1})`,
              beats: branchChunks[bcIdx],
              location: "",
              tags: baseTags,
              isEnding: isLastBranchChunk && opt.isEnding,
              groupKey: sceneGroupKey,
              groupLabel: sceneGroupLabel,
            });

            if (bcIdx === 0) {
              addChoiceEdge(
                parentNode.id,
                choiceObj.id,
                bNode.id,
                oIdx + 1,
                oIdx
              );
            } else if (prevBranchNode) {
              addLinearEdge(prevBranchNode.id, bNode.id);
            }
            prevBranchNode = bNode;
          }

          if (prevBranchNode && prevBranchNode.data.kind !== "ending") {
            nextTails.push(prevBranchNode.id);
          }
        }

        openTails = nextTails;
        sceneLastNode = null;
      }
    }
  }

  if (nodes.length === 0 && String(rawText || "").trim()) {
    createNode({
      title: "Imported Scene",
      beats: [{ type: "action", speaker: "", delivery: "", text: String(rawText).trim() }],
    });
  }

  const { nodes: laidOutNodes, edges: laidOutEdges } = autoLayoutStoryboard(nodes, edges, {
    createGroups: true,
  });

  const sceneCardsOnly = laidOutNodes.filter(
    (n) => n.type !== "sceneGroup" && n.type !== "reroute"
  );
  const totalBeats = sceneCardsOnly.reduce(
    (sum, n) => sum + (Array.isArray(n.data?.beats) ? n.data.beats.length : 0),
    0
  );

  const analysis = {
    patterns,
    detectedLabels: buildDetectedLabels(patterns),
    castCandidates,
    suggestedMerges,
    suggestedTitle: firstDocumentHeading || scenes[0]?.title || "Imported story",
    sceneCount: scenes.length,
    choiceBlockCount: branchCount,
    totalBeats,
  };

  return {
    nodes: laidOutNodes,
    edges: laidOutEdges,
    cast: finalCast,
    stats: {
      sceneCount: scenes.length,
      nodeCount: sceneCardsOnly.length,
      edgeCount: laidOutEdges.length,
      branchCount,
      castCount: finalCast.length,
      beatCount: totalBeats,
    },
    analysis,
  };
}
