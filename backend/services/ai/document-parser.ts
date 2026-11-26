import { inflateSync } from "node:zlib";

export const MAX_EXTRACTED_CHARS = 18000;
export const MIN_EXTRACTED_CHARS = 20;

export class DocumentParseError extends Error {
  status: number;
  code: string;

  constructor(message: string, code = "INVALID_DOCUMENT", status = 400) {
    super(message);
    this.name = "DocumentParseError";
    this.status = status;
    this.code = code;
  }
}

export interface ExtractedDocument {
  text: string;
  fileType: "txt" | "md" | "pdf";
  truncated: boolean;
}

const decodePdfLiteralString = (raw: string): string => {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }

    i++;
    if (i >= raw.length) break;
    const esc = raw[i];

    switch (esc) {
      case "n":
        out += "\n";
        break;
      case "r":
        out += "\r";
        break;
      case "t":
        out += "\t";
        break;
      case "b":
        out += "\b";
        break;
      case "f":
        out += "\f";
        break;
      case "(":
      case ")":
      case "\\":
        out += esc;
        break;
      case "\n":
      case "\r":
        // Line continuation backslash
        if (esc === "\r" && raw[i + 1] === "\n") i++;
        break;
      default: {
        if (esc >= "0" && esc <= "7") {
          let octal = esc;
          for (let k = 0; k < 2 && i + 1 < raw.length; k++) {
            const next = raw[i + 1];
            if (next >= "0" && next <= "7") {
              octal += next;
              i++;
            } else {
              break;
            }
          }
          out += String.fromCharCode(parseInt(octal, 8));
        } else {
          out += esc;
        }
        break;
      }
    }
  }
  return out;
};

const decodePdfHexString = (hexRaw: string): string => {
  const cleaned = hexRaw.replace(/\s+/g, "");
  if (!cleaned) return "";
  const padded = cleaned.length % 2 === 1 ? `${cleaned}0` : cleaned;
  const bytes = Buffer.from(padded, "hex");

  // UTF-16BE BOM (FE FF)
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      const code = (bytes[i] << 8) | bytes[i + 1];
      if (code >= 0x20 || code === 0x0a || code === 0x09) {
        out += String.fromCharCode(code);
      }
    }
    return out;
  }

  return bytes.toString("latin1");
};

const extractTextFromPdfContentStream = (streamText: string): string[] => {
  const chunks: string[] = [];
  const btRegex = /BT[\s\S]*?ET/g;
  const blocks = streamText.match(btRegex) ?? [streamText];

  for (const block of blocks) {
    // Match TJ arrays: [ ... ] TJ
    const tjArrayRegex = /\[((?:[^[\]]|\([^)]*\))*)\]\s*TJ/g;
    let arrayMatch: RegExpExecArray | null;
    while ((arrayMatch = tjArrayRegex.exec(block)) !== null) {
      const inside = arrayMatch[1];
      const parts: string[] = [];
      const itemRegex = /\(((?:\\.|[^\\)])*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g;
      let token: RegExpExecArray | null;
      while ((token = itemRegex.exec(inside)) !== null) {
        if (token[1] !== undefined) {
          parts.push(decodePdfLiteralString(token[1]));
        } else if (token[2] !== undefined) {
          parts.push(decodePdfHexString(token[2]));
        } else if (token[3] !== undefined) {
          const kerning = Number(token[3]);
          if (Number.isFinite(kerning) && kerning < -150) {
            parts.push(" ");
          }
        }
      }
      const joined = parts.join("").trim();
      if (joined) chunks.push(joined);
    }

    // Match Tj, ' or " single string operators
    const singleRegex =
      /(?:\(((?:\\.|[^\\)])*)\)|<([0-9A-Fa-f\s]+)>)\s*(?:Tj|'|")/g;
    let singleMatch: RegExpExecArray | null;
    while ((singleMatch = singleRegex.exec(block)) !== null) {
      const text =
        singleMatch[1] !== undefined
          ? decodePdfLiteralString(singleMatch[1])
          : decodePdfHexString(singleMatch[2] || "");
      const cleaned = text.trim();
      if (cleaned) chunks.push(cleaned);
    }
  }

  return chunks;
};

const extractTextFromPdfBuffer = (buffer: Buffer): string => {
  const rawLatin1 = buffer.toString("latin1");
  const pieces: string[] = [];

  // Extract FlateDecode / raw PDF streams cleanly
  let searchIdx = 0;
  while (searchIdx < buffer.length) {
    const streamToken = buffer.indexOf("stream", searchIdx, "latin1");
    if (streamToken === -1) break;

    let dataStart = streamToken + 6;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) {
      dataStart += 2;
    } else if (buffer[dataStart] === 0x0a || buffer[dataStart] === 0x0d) {
      dataStart += 1;
    } else {
      searchIdx = dataStart;
      continue;
    }

    const endStream = buffer.indexOf("endstream", dataStart, "latin1");
    if (endStream === -1) break;

    let dataEnd = endStream;
    while (
      dataEnd > dataStart &&
      (buffer[dataEnd - 1] === 0x0a || buffer[dataEnd - 1] === 0x0d)
    ) {
      dataEnd--;
    }

    const slice = buffer.subarray(dataStart, dataEnd);
    let decodedStream = "";
    try {
      decodedStream = inflateSync(slice).toString("latin1");
    } catch {
      // Not FlateDecode compressed or uses another filter — try raw content stream
      decodedStream = slice.toString("latin1");
    }

    if (decodedStream.includes("BT") || decodedStream.includes("Tj") || decodedStream.includes("TJ")) {
      pieces.push(...extractTextFromPdfContentStream(decodedStream));
    }

    searchIdx = endStream + 9;
  }

  // Fallback for uncompressed PDFs without standard stream newlines
  if (pieces.length === 0) {
    pieces.push(...extractTextFromPdfContentStream(rawLatin1));
  }

  return pieces.join("\n");
};

const normalizeDocumentText = (raw: string): string =>
  raw
    .replace(/^\uFEFF/, "")
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

export function extractTextFromFile(
  buffer: Buffer,
  mimetype: string,
  originalname: string,
): ExtractedDocument {
  if (!buffer || buffer.length === 0) {
    throw new DocumentParseError("Uploaded file is empty", "EMPTY_FILE", 400);
  }

  const ext = originalname.split(".").pop()?.trim().toLowerCase() ?? "";
  const mime = (mimetype || "").toLowerCase();

  let fileType: "txt" | "md" | "pdf";
  if (ext === "pdf" || mime === "application/pdf") {
    fileType = "pdf";
  } else if (ext === "md" || ext === "markdown" || mime === "text/markdown") {
    fileType = "md";
  } else if (
    ext === "txt" ||
    mime === "text/plain" ||
    mime.startsWith("text/")
  ) {
    fileType = "txt";
  } else {
    throw new DocumentParseError(
      "Only .txt, .md, and .pdf files are supported",
      "UNSUPPORTED_FILE_TYPE",
      400,
    );
  }

  let extracted = "";
  if (fileType === "pdf") {
    extracted = extractTextFromPdfBuffer(buffer);
    if (normalizeDocumentText(extracted).length < MIN_EXTRACTED_CHARS) {
      throw new DocumentParseError(
        "Could not extract readable text from this PDF (it may be scanned images or encrypted). Try pasting your notes directly.",
        "PDF_NO_TEXT",
        400,
      );
    }
  } else {
    extracted = buffer.toString("utf8");
  }

  const normalized = normalizeDocumentText(extracted);
  if (normalized.length < MIN_EXTRACTED_CHARS) {
    throw new DocumentParseError(
      `Document must contain at least ${MIN_EXTRACTED_CHARS} readable characters`,
      "TEXT_TOO_SHORT",
      400,
    );
  }

  const truncated = normalized.length > MAX_EXTRACTED_CHARS;
  return {
    text: truncated ? normalized.slice(0, MAX_EXTRACTED_CHARS) : normalized,
    fileType,
    truncated,
  };
}
