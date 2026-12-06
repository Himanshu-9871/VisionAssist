

import {
  classifyHorizontalPosition,
  analyzeSpatialDetections,
  generateSpokenDescription,
  describeDetections,
  getRegionPhrase,
} from "../spatialAwarenessService";
import type { Detection } from "../../objectDetection";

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

// ─── Helper: build a minimal Detection object ─────────────────────────────────

function makeDetection(
  className: string,
  x: number,
  width: number,
  imageWidth = 640
): Detection {
  return {
    classId: 0,
    className,
    confidence: 0.9,
    boundingBox: { x, y: 0, width, height: 100 },
  };
}

// ─── classifyHorizontalPosition() ────────────────────────────────────────────

test("classifyHorizontalPosition: returns LEFT for normalized x below 0.33", () => {
  // BUILD
  const normalizedX = 0.1;
  // OPERATE
  const region = classifyHorizontalPosition(normalizedX);
  // CHECK
  expect(region).toBe("LEFT");
});

test("classifyHorizontalPosition: returns CENTER for normalized x between 0.33 and 0.66", () => {
  expect(classifyHorizontalPosition(0.5)).toBe("CENTER");
});

test("classifyHorizontalPosition: returns RIGHT for normalized x above 0.66", () => {
  expect(classifyHorizontalPosition(0.9)).toBe("RIGHT");
});

test("classifyHorizontalPosition: returns LEFT at exactly the left boundary (0.0)", () => {
  expect(classifyHorizontalPosition(0.0)).toBe("LEFT");
});

test("classifyHorizontalPosition: returns CENTER at exactly the left threshold (0.33)", () => {
  // 0.33 is <= rightThreshold so it falls into CENTER
  expect(classifyHorizontalPosition(0.33)).toBe("CENTER");
});

test("classifyHorizontalPosition: returns RIGHT at exactly the right boundary (1.0)", () => {
  expect(classifyHorizontalPosition(1.0)).toBe("RIGHT");
});

// ─── getRegionPhrase() ───────────────────────────────────────────────────────

test("getRegionPhrase: returns 'on the left' for LEFT", () => {
  expect(getRegionPhrase("LEFT")).toBe("on the left");
});

test("getRegionPhrase: returns 'in the center' for CENTER", () => {
  expect(getRegionPhrase("CENTER")).toBe("in the center");
});

test("getRegionPhrase: returns 'on the right' for RIGHT", () => {
  expect(getRegionPhrase("RIGHT")).toBe("on the right");
});

// ─── analyzeSpatialDetections() — guard clauses ──────────────────────────────

test("analyzeSpatialDetections: returns empty array when detections list is empty", () => {
  // BUILD
  const emptyDetections: Detection[] = [];
  const imageWidth = 640;
  // OPERATE
  const result = analyzeSpatialDetections(emptyDetections, imageWidth);
  // CHECK
  expect(result.length).toBe(0);
});

test("analyzeSpatialDetections: returns empty array when detections is null", () => {
  expect(analyzeSpatialDetections(null, 640).length).toBe(0);
});

test("analyzeSpatialDetections: returns empty array when imageWidth is zero", () => {
  const detections = [makeDetection("person", 100, 50)];
  expect(analyzeSpatialDetections(detections, 0).length).toBe(0);
});

test("analyzeSpatialDetections: returns empty array when imageWidth is negative", () => {
  const detections = [makeDetection("person", 100, 50)];
  expect(analyzeSpatialDetections(detections, -1).length).toBe(0);
});

test("analyzeSpatialDetections: skips detections that have no boundingBox", () => {
  // BUILD: a detection missing its boundingBox property
  const malformedDetection = { classId: 0, className: "person", confidence: 0.9 } as any;
  // OPERATE
  const result = analyzeSpatialDetections([malformedDetection], 640);
  // CHECK
  expect(result.length).toBe(0);
});

// ─── analyzeSpatialDetections() — correct region assignment ──────────────────

test("analyzeSpatialDetections: assigns LEFT region to object whose center is in left third", () => {
  // BUILD: object center at x=50, width=20 → centerX=60 → normalized=60/640≈0.09
  const detection = makeDetection("chair", 50, 20, 640);
  // OPERATE
  const result = analyzeSpatialDetections([detection], 640);
  // CHECK
  expect(result[0].region).toBe("LEFT");
});

test("analyzeSpatialDetections: assigns CENTER region to object whose center is in middle third", () => {
  // CENTER: normalized center ≈ 0.5 (centerX=320, imageWidth=640)
  const detection = makeDetection("bottle", 310, 20, 640);
  const result = analyzeSpatialDetections([detection], 640);
  expect(result[0].region).toBe("CENTER");
});

test("analyzeSpatialDetections: assigns RIGHT region to object whose center is in right third", () => {
  // RIGHT: centerX=600, imageWidth=640 → normalized≈0.94
  const detection = makeDetection("cup", 590, 20, 640);
  const result = analyzeSpatialDetections([detection], 640);
  expect(result[0].region).toBe("RIGHT");
});

test("analyzeSpatialDetections: normalizedCenter is clamped between 0 and 1", () => {
  // Object bounding box that extends past the right edge
  const detection = makeDetection("person", 630, 100, 640);
  const result = analyzeSpatialDetections([detection], 640);
  const normalizedCenter = result[0].normalizedCenter;
  if (normalizedCenter < 0 || normalizedCenter > 1) {
    throw new Error(`normalizedCenter ${normalizedCenter} is outside [0, 1]`);
  }
});

// ─── generateSpokenDescription() ────────────────────────────────────────────

test("generateSpokenDescription: returns fallback message when input is empty array", () => {
  expect(generateSpokenDescription([])).toBe("No objects detected.");
});

test("generateSpokenDescription: returns fallback message when input is null", () => {
  expect(generateSpokenDescription(null)).toBe("No objects detected.");
});

test("generateSpokenDescription: produces correct sentence for a single object on the left", () => {
  // BUILD
  const detection = makeDetection("person", 50, 20, 640);
  const spatialObjects = analyzeSpatialDetections([detection], 640);
  // OPERATE
  const description = generateSpokenDescription(spatialObjects);
  // CHECK
  expect(description).toBe("Person on the left.");
});

test("generateSpokenDescription: produces correct sentence for a single object in the center", () => {
  const detection = makeDetection("bottle", 310, 20, 640);
  const spatialObjects = analyzeSpatialDetections([detection], 640);
  expect(generateSpokenDescription(spatialObjects)).toBe("Bottle in the center.");
});

test("generateSpokenDescription: groups two objects of the same class in the same region as a count", () => {
  // BUILD: two bottles both in the center
  const bottle1 = makeDetection("bottle", 300, 20, 640);
  const bottle2 = makeDetection("bottle", 320, 20, 640);
  const spatialObjects = analyzeSpatialDetections([bottle1, bottle2], 640);
  // OPERATE
  const description = generateSpokenDescription(spatialObjects);
  // CHECK: should say "2 bottles" not "Bottle ... Bottle ..."
  expect(description).toBe("2 bottles in the center.");
});

test("generateSpokenDescription: orders announcements LEFT before CENTER before RIGHT", () => {
  // BUILD: one object in each region
  const leftObject = makeDetection("person", 50, 20, 640);   // normalized ≈ 0.09
  const centerObject = makeDetection("bottle", 310, 20, 640); // normalized ≈ 0.50
  const rightObject = makeDetection("cup", 590, 20, 640);     // normalized ≈ 0.94
  const spatialObjects = analyzeSpatialDetections(
    [rightObject, centerObject, leftObject], // intentionally disordered input
    640
  );
  // OPERATE
  const description = generateSpokenDescription(spatialObjects);
  // CHECK
  expect(description).toBe("Person on the left. Bottle in the center. Cup on the right.");
});

// ─── Hazard Prioritization Tests ─────────────────────────────────────────────

test("generateSpokenDescription: prioritizes hazards first with 'Caution:' prefix", () => {
  // BUILD: a person on the left and a pothole in the center
  const person = makeDetection("person", 50, 20, 640);
  const pothole = makeDetection("pothole", 310, 20, 640);
  const spatialObjects = analyzeSpatialDetections([person, pothole], 640);

  // OPERATE
  const description = generateSpokenDescription(spatialObjects);

  // CHECK: Hazard must come FIRST with Caution prefix
  expect(description).toBe("Caution: pothole in the center. Person on the left.");
});

test("describeDetections: correctly flags hasHazards: true when hazard detected", () => {
  const pothole = makeDetection("pothole", 310, 20, 640);
  const result = describeDetections([pothole], 640);
  expect(result.hasHazards).toBe(true);
  expect(result.hazardCount).toBe(1);
});

test("describeDetections: correctly flags hasHazards: false when no hazards detected", () => {
  const bottle = makeDetection("bottle", 310, 20, 640);
  const result = describeDetections([bottle], 640);
  expect(result.hasHazards).toBe(false);
  expect(result.hazardCount).toBe(0);
});

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\nSpatial Awareness Tests: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);

