/**
 * Domain types for On-Device Optical Character Recognition (OCR) and Text Reading.
 */

export interface TextBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextLine {
  text: string;
  confidence?: number;
  boundingBox?: TextBoundingBox;
}

export interface TextBlock {
  text: string;
  lines: TextLine[];
  boundingBox?: TextBoundingBox;
}

export interface OcrResult {
  /** Raw unparsed text string extracted directly from the recognition engine */
  rawText: string;
  /** Filtered, noise-reduced text cleaned of OCR artifacts */
  cleanedText: string;
  /** Natural spoken phrasing tailored specifically for Text-to-Speech (TTS) */
  spokenText: string;
  /** Structured hierarchical blocks (paragraphs and lines) */
  blocks: TextBlock[];
  /** Total count of recognized valid lines */
  lineCount: number;
  /** Whether meaningful text was identified */
  hasText: boolean;
}

export interface OcrProcessingOptions {
  /** Minimum length of line to be considered valid text rather than noise (default: 2) */
  minLineLength?: number;
  /** Filter out non-alphanumeric single character noise like |, ~, ^ (default: true) */
  filterArtifacts?: boolean;
  /** Max words before prefixing announcement with a summary overview (default: 15) */
  longTextThresholdWords?: number;
}
