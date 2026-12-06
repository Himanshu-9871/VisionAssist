import type { OcrProcessingOptions, OcrResult, TextBlock } from "./types";

const DEFAULT_OPTIONS: Required<OcrProcessingOptions> = {
  minLineLength: 2,
  filterArtifacts: true,
  longTextThresholdWords: 15,
};

/**
 * Checks if a candidate line is an OCR sensor artifact, web URL/parameter, or meaningless noise.
 */
export function isArtifactNoise(
  line: string,
  minLineLength = DEFAULT_OPTIONS.minLineLength
): boolean {
  if (!line) return true;
  const trimmed = line.trim();

  // If too short and lacks any alphanumeric character
  if (trimmed.length < minLineLength && !/[a-zA-Z0-9]/.test(trimmed)) {
    return true;
  }

  // Pure symbol sequences commonly output by OCR over textured surfaces
  const pureSymbolsRegex = /^[^a-zA-Z0-9\s]+$/;
  if (pureSymbolsRegex.test(trimmed)) {
    return true;
  }

  // Excessive repetitive punctuation (e.g. ".....", "------", "||||")
  if (/^([._~|\-–—=+*#^])\1+$/.test(trimmed)) {
    return true;
  }

  // Filter Web URLs, URL query parameters, and search query noise
  // (e.g. "ww.google.com/search?q=...", "&biw=1410&bih=747", "client=firefox")
  if (
    /(https?:\/\/|www\.|[a-zA-Z0-9-]+\.(com|org|net|io|gov)\/|\?q=|\&client=|\&biw=|\&bih=)/i.test(
      trimmed
    )
  ) {
    return true;
  }

  // Filter common browser chrome/tab headers when photographing computer screens
  if (
    /(- Google (Search|Drive)|Google Search|weights - Google Drive|Google X)/i.test(
      trimmed
    )
  ) {
    return true;
  }

  // Filter browser bookmark / menu bars with bullet points (e.g. "Git. • MovieRecommen. • Al Agents")
  if (trimmed.includes("•") && !trimmed.includes('"')) {
    return true;
  }

  return false;
}

/**
 * Normalizes raw OCR text by removing noise artifacts, trimming lines,
 * and normalizing internal whitespace.
 */
export function cleanOcrText(
  rawText: string | null | undefined,
  options: OcrProcessingOptions = {}
): string {
  if (!rawText || typeof rawText !== "string") {
    return "";
  }

  const opts = { ...DEFAULT_OPTIONS, ...options };

  // Normalize Unicode line breaks and non-breaking spaces
  const normalized = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u00A0\u2000-\u200B]/g, " ");

  const lines = normalized.split("\n");
  const validLines: string[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim().replace(/\s+/g, " ");
    if (!trimmed) continue;

    if (opts.filterArtifacts && isArtifactNoise(trimmed, opts.minLineLength)) {
      continue;
    }

    validLines.push(trimmed);
  }

  return validLines.join("\n");
}

/**
 * Formats cleaned OCR text for natural, conversational Text-to-Speech (TTS) playback.
 * Connects wrapped sentence lines naturally so speeches flow seamlessly without robotic halts.
 */
export function formatSpokenOcrText(
  cleanedText: string,
  options: OcrProcessingOptions = {}
): string {
  const trimmed = cleanedText.trim();
  if (!trimmed) {
    return "No text detected.";
  }

  const lines = trimmed
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return "No text detected.";
  }

  let formatted = "";
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0) {
      formatted = line;
      continue;
    }

    const prevLine = lines[i - 1];
    const prevLastChar = prevLine.slice(-1);

    // If previous line ends with terminal punctuation (. ! ? : ; " ” '), separate with space
    if (/[.!?:\;”"']$/.test(prevLine)) {
      formatted += " " + line;
      continue;
    }

    // If previous line ended with a comma, continue clause naturally
    if (prevLastChar === ",") {
      formatted += " " + line;
      continue;
    }

    // Check if current line continues previous clause (starts lowercase or prev ends in preposition/conjunction)
    const isContinuation =
      /^[a-z]/.test(line) ||
      /\b(and|or|the|of|in|to|for|with|as|at|by|from|on|into|that|which|who|whom|whose|is|are|was|were)$/i.test(
        prevLine
      );

    if (isContinuation) {
      formatted += " " + line;
    } else {
      // Distinct sign line, room label, or header item (e.g. "Gate 14\nBoarding Now")
      formatted += ". " + line;
    }
  }

  // Ensure overall text ends cleanly with terminal punctuation
  const finalChar = formatted.slice(-1);
  if (/[a-zA-Z0-9]/.test(finalChar)) {
    formatted += ".";
  }

  return formatted;
}

/**
 * Transforms raw recognition outputs into the unified OcrResult interface.
 */
export function buildOcrResult(
  rawText: string | null | undefined,
  blocks: TextBlock[] = [],
  options: OcrProcessingOptions = {}
): OcrResult {
  const safeRaw = rawText ?? "";
  const cleanedText = cleanOcrText(safeRaw, options);
  const spokenText = formatSpokenOcrText(cleanedText, options);

  const lines = cleanedText.split("\n").filter((l) => l.trim().length > 0);
  const hasText = lines.length > 0;

  return {
    rawText: safeRaw,
    cleanedText,
    spokenText,
    blocks,
    lineCount: lines.length,
    hasText,
  };
}
