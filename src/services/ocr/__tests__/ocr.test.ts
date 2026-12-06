/**
 * Unit Tests — OCR Text Formatting & Processing (src/services/ocr/textFormatting.ts)
 */

import {
  isArtifactNoise,
  cleanOcrText,
  formatSpokenOcrText,
  buildOcrResult,
} from "../textFormatting";

// ─── Test Runner ─────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`[FAIL] ${name}\n       ${err.message}`);
    failed++;
  }
}

function expect(actual: unknown) {
  return {
    toBe(expected: unknown) {
      if (actual !== expected) {
        throw new Error(`Expected "${expected}" but got "${actual}"`);
      }
    },
    toEqual(expected: unknown) {
      const a = JSON.stringify(actual);
      const b = JSON.stringify(expected);
      if (a !== b) {
        throw new Error(`Expected ${b} but got ${a}`);
      }
    },
  };
}

// ─── isArtifactNoise() ───────────────────────────────────────────────────────

test("isArtifactNoise: identifies empty or whitespace string as noise", () => {
  expect(isArtifactNoise("")).toBe(true);
  expect(isArtifactNoise("   ")).toBe(true);
});

test("isArtifactNoise: identifies repetitive symbol streaks as noise", () => {
  expect(isArtifactNoise("-----")).toBe(true);
  expect(isArtifactNoise(".....")).toBe(true);
  expect(isArtifactNoise("|||||")).toBe(true);
  expect(isArtifactNoise("~~~~~")).toBe(true);
});

test("isArtifactNoise: identifies single symbol or non-alphanumeric character as noise", () => {
  expect(isArtifactNoise("|")).toBe(true);
  expect(isArtifactNoise("^")).toBe(true);
  expect(isArtifactNoise("~")).toBe(true);
  expect(isArtifactNoise("°")).toBe(true);
});

test("isArtifactNoise: preserves valid short signs and codes", () => {
  expect(isArtifactNoise("Exit")).toBe(false);
  expect(isArtifactNoise("A1")).toBe(false);
  expect(isArtifactNoise("No")).toBe(false);
  expect(isArtifactNoise("Room 304")).toBe(false);
});

test("isArtifactNoise: filters browser URLs, search parameters, and browser tab headers", () => {
  expect(isArtifactNoise("ww.google.com/search?q=quotes&client=firefox-b-d")).toBe(true);
  expect(isArtifactNoise("1dm=2&biw=1410&bih=747")).toBe(true);
  expect(isArtifactNoise("quotes - Google Search")).toBe(true);
  expect(isArtifactNoise("weights - Google Drive")).toBe(true);
  expect(isArtifactNoise("Git. • MovieRecommen. • Al Agents.")).toBe(true);
});

// ─── cleanOcrText() ──────────────────────────────────────────────────────────

test("cleanOcrText: safely handles null or undefined input", () => {
  expect(cleanOcrText(null)).toBe("");
  expect(cleanOcrText(undefined)).toBe("");
  expect(cleanOcrText("")).toBe("");
});

test("cleanOcrText: filters out noisy lines while preserving legitimate text", () => {
  const rawInput = "-----\nPharmacy Entrance\n||||\nOpen 24 Hours\n.....";
  const cleaned = cleanOcrText(rawInput);
  expect(cleaned).toBe("Pharmacy Entrance\nOpen 24 Hours");
});

test("cleanOcrText: normalizes Windows and legacy line breaks", () => {
  const rawInput = "First Line\r\nSecond Line\rThird Line";
  const cleaned = cleanOcrText(rawInput);
  expect(cleaned).toBe("First Line\nSecond Line\nThird Line");
});

test("cleanOcrText: collapses redundant whitespace within lines", () => {
  const rawInput = "Caution:     Wet    Floor";
  const cleaned = cleanOcrText(rawInput);
  expect(cleaned).toBe("Caution: Wet Floor");
});

// ─── formatSpokenOcrText() ───────────────────────────────────────────────────

test("formatSpokenOcrText: returns fallback message when input is empty or whitespace", () => {
  expect(formatSpokenOcrText("")).toBe("No text detected.");
  expect(formatSpokenOcrText("   ")).toBe("No text detected.");
});

test("formatSpokenOcrText: formats short sign or label directly without prefix", () => {
  const signText = "Emergency Exit";
  expect(formatSpokenOcrText(signText)).toBe("Emergency Exit.");
});

test("formatSpokenOcrText: ensures period between lines so speech engine pauses naturally", () => {
  const multilineSign = "Gate 14\nBoarding Now";
  expect(formatSpokenOcrText(multilineSign)).toBe("Gate 14. Boarding Now.");
});

test("formatSpokenOcrText: preserves existing terminal punctuation", () => {
  const punctuatedSign = "Stop! Do not enter.";
  expect(formatSpokenOcrText(punctuatedSign)).toBe("Stop! Do not enter.");
});

test("formatSpokenOcrText: smoothly joins wrapped quote lines without robotic mid-sentence periods", () => {
  const quote =
    '"You yourself, as much as\nanybody in the entire\nuniverse deserve your love\nand affection."\nBuddha';
  const spoken = formatSpokenOcrText(quote);
  expect(spoken).toBe(
    '"You yourself, as much as anybody in the entire universe deserve your love and affection." Buddha.'
  );
});

// ─── buildOcrResult() ────────────────────────────────────────────────────────

test("buildOcrResult: builds valid OcrResult for recognized sign", () => {
  const raw = "Room 102\nDr. Smith";
  const result = buildOcrResult(raw);

  expect(result.hasText).toBe(true);
  expect(result.lineCount).toBe(2);
  expect(result.cleanedText).toBe("Room 102\nDr. Smith");
  expect(result.spokenText).toBe("Room 102. Dr. Smith.");
});

test("buildOcrResult: builds empty OcrResult when given only noise", () => {
  const raw = "-----\n|||\n~~~";
  const result = buildOcrResult(raw);

  expect(result.hasText).toBe(false);
  expect(result.lineCount).toBe(0);
  expect(result.cleanedText).toBe("");
  expect(result.spokenText).toBe("No text detected.");
});

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\nOCR Tests: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
