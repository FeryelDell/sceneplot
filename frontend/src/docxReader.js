// Zero-dependency browser-native .docx text extractor using Web APIs:
// ArrayBuffer, DataView, DecompressionStream("deflate-raw"), TextDecoder, DOMParser.

const EOCD_SIGNATURE = 0x06054b50;
const CD_SIGNATURE = 0x02014b50;
const LFH_SIGNATURE = 0x04034b50;

// Legacy binary OLE2 (.doc) magic header
const OLE2_MAGIC = [0xd0, 0xcf, 0x11, 0xe0];

const SKIP_XML_ELEMENTS = new Set([
  "pPr",
  "rPr",
  "tblPr",
  "tblGrid",
  "trPr",
  "tcPr",
  "sectPr",
  "proofErr",
  "bookmarkStart",
  "bookmarkEnd",
  "commentRangeStart",
  "commentRangeEnd",
  "commentReference",
  "del",
  "delText",
  "moveFrom",
  "instrText",
  "fldChar",
  "fldData",
  "footnoteReference",
  "endnoteReference",
]);

async function inflateRawBytes(compressedBytes) {
  if (typeof DecompressionStream !== "function") {
    throw new Error(
      "This browser does not support native DecompressionStream. Please paste the script text directly or export as .txt."
    );
  }

  const stream = new DecompressionStream("deflate-raw");
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();

  const writePromise = (async () => {
    try {
      await writer.write(compressedBytes);
      await writer.close();
    } catch {
      // Errors surface through the reader
    }
  })();

  const chunks = [];
  let totalLength = 0;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        totalLength += value.byteLength;
      }
    }
    await writePromise;
  } catch {
    throw new Error("Could not decompress word/document.xml — the .docx archive appears corrupted.");
  }

  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function findEndOfCentralDirectory(view) {
  const len = view.byteLength;
  if (len < 22) return -1;
  const minOffset = Math.max(0, len - 65557);
  for (let i = len - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === EOCD_SIGNATURE) {
      const commentLen = view.getUint16(i + 20, true);
      if (i + 22 + commentLen === len) {
        return i;
      }
    }
  }
  return -1;
}

function normalizeZipPath(rawName) {
  return String(rawName || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .toLowerCase();
}

function findEntryViaCentralDirectory(bytes, view, targetPath) {
  const eocdOffset = findEndOfCentralDirectory(view);
  if (eocdOffset < 0) return null;

  const entryCount = view.getUint16(eocdOffset + 10, true);
  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  if (cdOffset + cdSize > bytes.byteLength) return null;

  const decoder = new TextDecoder("utf-8");
  let pos = cdOffset;
  const cdEnd = cdOffset + cdSize;

  for (let i = 0; i < entryCount && pos + 46 <= cdEnd; i += 1) {
    if (view.getUint32(pos, true) !== CD_SIGNATURE) break;

    const compression = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const uncompressedSize = view.getUint32(pos + 24, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);

    const nameBytes = bytes.subarray(pos + 46, pos + 46 + nameLen);
    const fileName = normalizeZipPath(decoder.decode(nameBytes));

    if (fileName === targetPath) {
      if (localHeaderOffset + 30 > bytes.byteLength) {
        throw new Error("Invalid .docx entry offset for word/document.xml.");
      }
      if (view.getUint32(localHeaderOffset, true) !== LFH_SIGNATURE) {
        throw new Error("Corrupted local file header for word/document.xml.");
      }
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const dataEnd = dataStart + compressedSize;

      if (dataEnd > bytes.byteLength) {
        throw new Error("Truncated .docx file — word/document.xml data is incomplete.");
      }

      return {
        compression,
        compressedSize,
        uncompressedSize,
        data: bytes.subarray(dataStart, dataEnd),
      };
    }

    pos += 46 + nameLen + extraLen + commentLen;
  }

  return null;
}

function findEntryViaLocalHeaders(bytes, view, targetPath) {
  const decoder = new TextDecoder("utf-8");
  let pos = 0;

  while (pos + 30 <= bytes.byteLength) {
    if (view.getUint32(pos, true) !== LFH_SIGNATURE) break;

    const flags = view.getUint16(pos + 6, true);
    const compression = view.getUint16(pos + 8, true);
    const compressedSize = view.getUint32(pos + 18, true);
    const uncompressedSize = view.getUint32(pos + 22, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);

    const nameStart = pos + 30;
    const dataStart = nameStart + nameLen + extraLen;
    if (dataStart > bytes.byteLength) break;

    const fileName = normalizeZipPath(
      decoder.decode(bytes.subarray(nameStart, nameStart + nameLen))
    );

    if (fileName === targetPath) {
      if ((flags & 0x08) !== 0 && compressedSize === 0) {
        throw new Error("This .docx file uses streaming ZIP headers without a central directory.");
      }
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > bytes.byteLength) {
        throw new Error("Truncated .docx file — word/document.xml data is incomplete.");
      }
      return {
        compression,
        compressedSize,
        uncompressedSize,
        data: bytes.subarray(dataStart, dataEnd),
      };
    }

    if (compressedSize === 0 && (flags & 0x08) !== 0) {
      break;
    }
    pos = dataStart + compressedSize;
  }

  return null;
}

function collectParagraphText(node, buffer, nestedParagraphs) {
  if (!node || node.nodeType !== 1) return;
  const local = node.localName || node.nodeName.split(":").pop();

  if (SKIP_XML_ELEMENTS.has(local)) return;

  if (local === "t") {
    buffer.push(node.textContent || "");
    return;
  }
  if (local === "tab") {
    buffer.push("\t");
    return;
  }
  if (local === "br" || local === "cr") {
    buffer.push("\n");
    return;
  }
  if (local === "noBreakHyphen") {
    buffer.push("-");
    return;
  }
  if (local === "sym") {
    buffer.push(" ");
    return;
  }

  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.nodeType !== 1) continue;
    const childLocal = child.localName || child.nodeName.split(":").pop();
    if (childLocal === "p") {
      // Nested paragraph (e.g. text box inside a drawing) — collect separately so it isn't duplicated
      nestedParagraphs.push(child);
    } else {
      collectParagraphText(child, buffer, nestedParagraphs);
    }
  }
}

function extractParagraphsFromXml(xmlText) {
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, "application/xml");

  const parserError = xmlDoc.getElementsByTagName("parsererror");
  if (parserError && parserError.length > 0) {
    throw new Error("Could not parse word/document.xml — the document XML is malformed.");
  }

  const root =
    xmlDoc.getElementsByTagNameNS("*", "body")[0] ||
    xmlDoc.getElementsByTagName("w:body")[0] ||
    xmlDoc.documentElement;

  if (!root) {
    throw new Error("No document body found in word/document.xml.");
  }

  const paragraphs = [];

  function walkForParagraphs(node) {
    if (!node || node.nodeType !== 1) return;
    const local = node.localName || node.nodeName.split(":").pop();
    if (SKIP_XML_ELEMENTS.has(local)) return;

    if (local === "p") {
      const chunks = [];
      const nested = [];
      collectParagraphText(node, chunks, nested);
      const text = chunks
        .join("")
        .replace(/\u00A0/g, " ")
        .replace(/\r\n?/g, "\n");
      paragraphs.push(text);

      for (const nestedP of nested) {
        walkForParagraphs(nestedP);
      }
      return;
    }

    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 1) {
        walkForParagraphs(child);
      }
    }
  }

  walkForParagraphs(root);

  // Clean trailing spaces per line and collapse runs of 3+ empty lines down to 2
  const cleanedLines = paragraphs
    .join("\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""));

  const normalized = [];
  let blankRun = 0;
  for (const line of cleanedLines) {
    if (line.trim() === "") {
      blankRun += 1;
      if (blankRun <= 2) {
        normalized.push("");
      }
    } else {
      blankRun = 0;
      normalized.push(line);
    }
  }

  return normalized.join("\n").trim();
}

/**
 * Extracts clean plain text from a `.docx` File, Blob, ArrayBuffer, or Uint8Array.
 * Pure browser-native implementation (zero npm dependencies).
 */
export async function extractTextFromDocx(input) {
  let buffer;
  if (input instanceof ArrayBuffer) {
    buffer = input;
  } else if (ArrayBuffer.isView(input)) {
    buffer = input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength);
  } else if (input && typeof input.arrayBuffer === "function") {
    buffer = await input.arrayBuffer();
  } else {
    throw new Error("Invalid input provided to .docx reader.");
  }

  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength < 22) {
    throw new Error("File is too small to be a valid .docx document.");
  }

  if (
    bytes[0] === OLE2_MAGIC[0] &&
    bytes[1] === OLE2_MAGIC[1] &&
    bytes[2] === OLE2_MAGIC[2] &&
    bytes[3] === OLE2_MAGIC[3]
  ) {
    throw new Error(
      "Legacy binary .doc files are not supported. Save or export as .docx, or paste the script text directly."
    );
  }

  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(
      "This file is not a valid .docx archive. Export from Word or Google Docs as .docx, or upload a .txt / .md file."
    );
  }

  const view = new DataView(buffer);
  const target = "word/document.xml";
  const entry =
    findEntryViaCentralDirectory(bytes, view, target) ||
    findEntryViaLocalHeaders(bytes, view, target);

  if (!entry) {
    throw new Error(
      "Could not find word/document.xml inside this archive. Make sure the file is a valid Word (.docx) document."
    );
  }

  let xmlBytes;
  if (entry.compression === 0) {
    xmlBytes = entry.data;
  } else if (entry.compression === 8) {
    xmlBytes = await inflateRawBytes(entry.data);
  } else {
    throw new Error(
      `Unsupported compression method (${entry.compression}) in .docx file. Try re-saving from Word or Google Docs.`
    );
  }

  const xmlText = new TextDecoder("utf-8").decode(xmlBytes);
  const extracted = extractParagraphsFromXml(xmlText);

  if (!extracted) {
    throw new Error("This .docx document appears to be empty (no readable text paragraphs found).");
  }

  return extracted;
}

/**
 * Convenience file reader supporting `.docx`, `.txt`, and `.md` uploads.
 */
export async function readScriptFile(file) {
  if (!file) {
    throw new Error("No file selected.");
  }

  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".docx")) {
    return extractTextFromDocx(file);
  }
  if (name.endsWith(".doc")) {
    throw new Error(
      "Legacy .doc format is not supported. In Word or Google Docs, export as .docx or copy-paste the text directly."
    );
  }
  if (
    name.endsWith(".txt") ||
    name.endsWith(".md") ||
    name.endsWith(".markdown") ||
    name.endsWith(".fountain") ||
    file.type.startsWith("text/")
  ) {
    const text = await file.text();
    const cleaned = text.replace(/\r\n?/g, "\n").trim();
    if (!cleaned) {
      throw new Error("This text file appears to be empty.");
    }
    return cleaned;
  }

  throw new Error(
    `Unsupported file type "${file.name}". Please drop a .docx, .txt, or .md file — or paste your script directly.`
  );
}
