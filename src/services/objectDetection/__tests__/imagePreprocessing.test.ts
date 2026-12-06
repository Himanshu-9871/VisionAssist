

import { COCO_CLASSES } from "../cocoClasses";
import type { Detection } from "../../../shared/types";

// ─── Constants (copied from imagePreprocessing.ts) ────────────────────────────

const DEFAULT_CONFIDENCE_THRESHOLD = 0.25;
const STAIRS_CONFIDENCE_THRESHOLD = 0.25;
const HAZARD_CONFIDENCE_THRESHOLD = 0.15;
const VALUES_PER_DETECTION = 6;
const MAX_DETECTIONS_COUNT = 300;

// ─── Types (copied from imagePreprocessing.ts) ────────────────────────────────

interface LetterboxInfo {
  scale: number;
  padX: number;
  padY: number;
  sourceWidth: number;
  sourceHeight: number;
}

// ─── Pure functions under test (copied from imagePreprocessing.ts) ────────────
// Copying is intentional: the production file imports native modules (expo-asset,
// onnxruntime-react-native) that cannot load in Node.js. The logic itself has
// zero native dependencies and is fully testable in isolation.

function getClassName(classId: number): string {
  return COCO_CLASSES[classId] ?? "unknown";
}

function getConfidenceThresholdForClass(
  className: string,
  userThreshold?: number
): number {
  if (
    userThreshold !== undefined &&
    userThreshold !== DEFAULT_CONFIDENCE_THRESHOLD
  ) {
    return userThreshold;
  }
  if (className === "stairs") {
    return STAIRS_CONFIDENCE_THRESHOLD;
  }
  if (
    className === "pothole" ||
    className === "speed_breaker" ||
    className === "open_drain" ||
    className === "manhole" ||
    className === "electric_pole"
  ) {
    return HAZARD_CONFIDENCE_THRESHOLD;
  }
  return DEFAULT_CONFIDENCE_THRESHOLD;
}

function parseDetections(
  output: Float32Array | number[],
  letterbox?: LetterboxInfo,
  confidenceThreshold: number = DEFAULT_CONFIDENCE_THRESHOLD
): Detection[] {
  const detections: Detection[] = [];

  for (let i = 0; i < MAX_DETECTIONS_COUNT; i++) {
    const offset = i * VALUES_PER_DETECTION;

    let x1 = output[offset];
    let y1 = output[offset + 1];
    let x2 = output[offset + 2];
    let y2 = output[offset + 3];
    const confidence = output[offset + 4];
    const classId = Math.round(output[offset + 5]);

    const className = getClassName(classId);
    const minThreshold = getConfidenceThresholdForClass(
      className,
      confidenceThreshold
    );

    if (!Number.isFinite(confidence) || confidence < minThreshold) continue;
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) continue;

    if (letterbox) {
      const { scale, padX, padY, sourceWidth, sourceHeight } = letterbox;
      x1 = Math.max(0, Math.min(sourceWidth, (x1 - padX) / scale));
      y1 = Math.max(0, Math.min(sourceHeight, (y1 - padY) / scale));
      x2 = Math.max(0, Math.min(sourceWidth, (x2 - padX) / scale));
      y2 = Math.max(0, Math.min(sourceHeight, (y2 - padY) / scale));
    }

    detections.push({
      classId,
      className,
      confidence,
      boundingBox: { x: x1, y: y1, width: x2 - x1, height: y2 - y1 },
    });
  }

  return detections;
}

function remapCoordinatesToOriginalDimensions(
  detections: Detection[],
  originalWidth: number,
  originalHeight: number,
  processedWidth: number,
  processedHeight: number
): void {
  if (!originalWidth || !originalHeight || !processedWidth || !processedHeight
    || originalWidth <= 0 || originalHeight <= 0) {
    return;
  }

  const scaleFactorX = originalWidth / processedWidth;
  const scaleFactorY = originalHeight / processedHeight;

  for (const det of detections) {
    det.boundingBox.x = Math.round(det.boundingBox.x * scaleFactorX);
    det.boundingBox.y = Math.round(det.boundingBox.y * scaleFactorY);
    det.boundingBox.width = Math.round(det.boundingBox.width * scaleFactorX);
    det.boundingBox.height = Math.round(det.boundingBox.height * scaleFactorY);
  }
}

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
        throw new Error(`Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
      }
    },
  };
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function buildRawOutput(rows: number[][]): Float32Array {
  const output = new Float32Array(MAX_DETECTIONS_COUNT * VALUES_PER_DETECTION);
  rows.forEach((row, index) => {
    const offset = index * VALUES_PER_DETECTION;
    row.forEach((value, col) => { output[offset + col] = value; });
  });
  return output;
}

// ─── parseDetections() — confidence filtering ────────────────────────────────

test("parseDetections: returns empty array when all confidences are below threshold", () => {
  // BUILD: confidence 0.10 is below the 0.25 threshold
  const rawOutput = buildRawOutput([[10, 20, 100, 200, 0.10, 0]]);
  // OPERATE
  const detections = parseDetections(rawOutput);
  // CHECK
  expect(detections.length).toBe(0);
});

test("parseDetections: returns empty array for all-zero output (no real detections)", () => {
  const rawOutput = new Float32Array(MAX_DETECTIONS_COUNT * VALUES_PER_DETECTION);
  expect(parseDetections(rawOutput).length).toBe(0);
});

test("parseDetections: includes a detection whose confidence meets the threshold exactly", () => {
  // BUILD: confidence exactly at the default threshold (0.25)
  const rawOutput = buildRawOutput([[10, 20, 110, 220, DEFAULT_CONFIDENCE_THRESHOLD, 0]]);
  // OPERATE
  const detections = parseDetections(rawOutput);
  // CHECK
  expect(detections.length).toBe(1);
});

test("parseDetections: filters out detection with NaN confidence", () => {
  const rawOutput = buildRawOutput([[10, 20, 100, 200, NaN, 0]]);
  expect(parseDetections(rawOutput).length).toBe(0);
});

// ─── parseDetections() — bounding box conversion ─────────────────────────────

test("parseDetections: converts x1,y1,x2,y2 format into x,y,width,height bounding box", () => {
  // BUILD: x1=50, y1=100, x2=150, y2=300 → width=100, height=200
  const rawOutput = buildRawOutput([[50, 100, 150, 300, 0.9, 0]]);
  // OPERATE
  const detections = parseDetections(rawOutput);
  const box = detections[0].boundingBox;
  // CHECK
  expect(box.x).toBe(50);
  expect(box.y).toBe(100);
  expect(box.width).toBe(100);
  expect(box.height).toBe(200);
});

test("parseDetections: maps classId 0 to class name 'person'", () => {
  // BUILD: classId 0 = "person" in COCO_CLASSES
  const rawOutput = buildRawOutput([[0, 0, 100, 100, 0.9, 0]]);
  // OPERATE
  const detections = parseDetections(rawOutput);
  // CHECK
  expect(detections[0].className).toBe("person");
});

test("parseDetections: parses two valid detections from one output array", () => {
  // BUILD
  const rawOutput = buildRawOutput([
    [10, 10, 100, 100, 0.8, 0],
    [300, 50, 400, 200, 0.6, 1],
  ]);
  // OPERATE + CHECK
  expect(parseDetections(rawOutput).length).toBe(2);
});

test("parseDetections: skips rows with non-finite coordinate values", () => {
  const rawOutput = buildRawOutput([[Infinity, 10, 100, 100, 0.9, 0]]);
  expect(parseDetections(rawOutput).length).toBe(0);
});

// ─── parseDetections() — letterbox coordinate remapping ──────────────────────

test("parseDetections: applies letterbox inverse mapping to bounding box", () => {
  // BUILD: 320x320 source scaled 2x to fit 640x640 → scale=2, padX=0, padY=0
  // Detection at x1=100 in letterbox space → x_original = (100-0)/2 = 50
  const letterbox: LetterboxInfo = { scale: 2.0, padX: 0, padY: 0, sourceWidth: 320, sourceHeight: 320 };
  const rawOutput = buildRawOutput([[100, 100, 200, 200, 0.9, 0]]);
  // OPERATE
  const detections = parseDetections(rawOutput, letterbox);
  // CHECK
  expect(detections[0].boundingBox.x).toBe(50);
  expect(detections[0].boundingBox.y).toBe(50);
  expect(detections[0].boundingBox.width).toBe(50);
  expect(detections[0].boundingBox.height).toBe(50);
});

test("parseDetections: detects stairs with calibrated 0.25 threshold", () => {
  // Class 54 is stairs. Confidence 0.59 meets STAIRS_CONFIDENCE_THRESHOLD (0.25)
  const rawOutput = buildRawOutput([[10, 20, 100, 150, 0.59, 54]]);
  const detections = parseDetections(rawOutput);
  expect(detections.length).toBe(1);
  expect(detections[0].className).toBe("stairs");
  expect(detections[0].classId).toBe(54);
});

test("parseDetections: filters low-confidence non-hazard objects while accepting calibrated road hazards", () => {
  // Person (class 0) at 0.18 (below 0.25) -> filtered out
  // Manhole (class 53) at 0.18 (above 0.15) -> accepted
  // Electric pole (class 55) at 0.18 (above 0.15) -> accepted
  const rawOutput = buildRawOutput([
    [10, 10, 50, 50, 0.18, 0],
    [60, 60, 120, 120, 0.18, 53],
    [130, 20, 160, 200, 0.18, 55],
  ]);
  const detections = parseDetections(rawOutput);
  expect(detections.length).toBe(2);
  expect(detections[0].className).toBe("manhole");
  expect(detections[1].className).toBe("electric_pole");
});

// ─── remapCoordinatesToOriginalDimensions() ───────────────────────────────────

test("remapCoordinatesToOriginalDimensions: scales bounding box to original photo dimensions", () => {
  // BUILD: detection made on 640x640, original photo 1280x1280 → scale factor 2
  const detections: Detection[] = [{
    classId: 0, className: "person", confidence: 0.9,
    boundingBox: { x: 100, y: 100, width: 50, height: 80 },
  }];
  // OPERATE
  remapCoordinatesToOriginalDimensions(detections, 1280, 1280, 640, 640);
  // CHECK
  expect(detections[0].boundingBox.x).toBe(200);
  expect(detections[0].boundingBox.y).toBe(200);
  expect(detections[0].boundingBox.width).toBe(100);
  expect(detections[0].boundingBox.height).toBe(160);
});

test("remapCoordinatesToOriginalDimensions: is a no-op when originalWidth is zero", () => {
  // BUILD: invalid dimensions must leave the bounding box unchanged
  const detections: Detection[] = [{
    classId: 0, className: "person", confidence: 0.9,
    boundingBox: { x: 100, y: 100, width: 50, height: 80 },
  }];
  // OPERATE
  remapCoordinatesToOriginalDimensions(detections, 0, 1280, 640, 640);
  // CHECK
  expect(detections[0].boundingBox.x).toBe(100);
});

test("remapCoordinatesToOriginalDimensions: does not crash on empty detections array", () => {
  remapCoordinatesToOriginalDimensions([], 1280, 1280, 640, 640);
  expect(0).toBe(0); // confirms no exception was thrown
});

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\nImage Preprocessing Tests: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);
