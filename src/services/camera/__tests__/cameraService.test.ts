/**
 * Unit Tests — camera module (cameraService.ts + singleShotDetection.ts)
 *
 * Both cameraService.ts and singleShotDetection.ts import native modules
 * (expo-camera, react-native Image, ONNX) that cannot run in Node.js.
 * We follow the same pattern used in imagePreprocessing.test.ts:
 *   - Copy only the pure logic under test into this file.
 *   - Test all branches: the happy path, the guard clause, and the fallback.
 *
 * Clean Code Ch.9 principles applied:
 *  - F.I.R.S.T.: Fast, Independent, Repeatable, Self-validating, Timely
 *  - BUILD-OPERATE-CHECK structure in every test
 *  - One concept per test
 *  - Meaningful test names that read as specifications
 */

// ─── Pure logic under test (extracted from cameraService.ts) ─────────────────
// resolveImageDimensions has three branches, all pure and testable:
//   1. Both dimensions provided and valid → return them directly (no I/O)
//   2. Dimensions missing → call getImageDimensions() (async, needs mock)
//   3. getImageDimensions() throws → fall back to 640x640 default

async function resolveImageDimensions(
  uri: string,
  providedWidth: number | undefined,
  providedHeight: number | undefined,
  // Injected so tests can replace Image.getSize without native modules
  getImageDimensions: (uri: string) => Promise<{ width: number; height: number }>
): Promise<{ width: number; height: number }> {
  if (providedWidth && providedHeight && providedWidth > 0 && providedHeight > 0) {
    return { width: providedWidth, height: providedHeight };
  }

  try {
    return await getImageDimensions(uri);
  } catch {
    return { width: 640, height: 640 };
  }
}

// ─── Test Runner ─────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void | Promise<void>): void {
  Promise.resolve()
    .then(() => fn())
    .then(() => {
      console.log(`[PASS] ${name}`);
      passed++;
    })
    .catch((err: any) => {
      console.error(`[FAIL] ${name}\n       ${err.message}`);
      failed++;
    });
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

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** A mock that simulates Image.getSize succeeding */
const getImageDimensionsThatSucceeds = async (_uri: string) => ({
  width: 1080,
  height: 1920,
});

/** A mock that simulates Image.getSize failing (e.g. file not found) */
const getImageDimensionsThatFails = async (_uri: string): Promise<never> => {
  throw new Error("Image.getSize failed: file not found");
};

// ─── resolveImageDimensions() — provided dimensions branch ───────────────────

test("resolveImageDimensions: returns provided dimensions without calling getImageDimensions", async () => {
  // BUILD: valid dimensions already known from camera metadata
  let wasCalled = false;
  const getImageDimensionsSpy = async (_uri: string) => {
    wasCalled = true;
    return { width: 999, height: 999 };
  };
  // OPERATE
  const result = await resolveImageDimensions("file://photo.jpg", 1080, 1920, getImageDimensionsSpy);
  // CHECK
  expect(result.width).toBe(1080);
  expect(result.height).toBe(1920);
  expect(wasCalled).toBe(false);
});

test("resolveImageDimensions: returns providedWidth and providedHeight exactly as given", async () => {
  const result = await resolveImageDimensions(
    "file://photo.jpg", 640, 480, getImageDimensionsThatSucceeds
  );
  expect(result.width).toBe(640);
  expect(result.height).toBe(480);
});

test("resolveImageDimensions: ignores provided dimensions when providedWidth is zero", async () => {
  // BUILD: width=0 is invalid — should fall through to getImageDimensions
  const result = await resolveImageDimensions(
    "file://photo.jpg", 0, 1920, getImageDimensionsThatSucceeds
  );
  // CHECK: got the value from the mock, not the invalid zero
  expect(result.width).toBe(1080);
  expect(result.height).toBe(1920);
});

test("resolveImageDimensions: ignores provided dimensions when providedHeight is zero", async () => {
  const result = await resolveImageDimensions(
    "file://photo.jpg", 1080, 0, getImageDimensionsThatSucceeds
  );
  expect(result.height).toBe(1920);
});

test("resolveImageDimensions: ignores provided dimensions when both are undefined", async () => {
  const result = await resolveImageDimensions(
    "file://photo.jpg", undefined, undefined, getImageDimensionsThatSucceeds
  );
  expect(result.width).toBe(1080);
  expect(result.height).toBe(1920);
});

// ─── resolveImageDimensions() — getImageDimensions success branch ─────────────

test("resolveImageDimensions: calls getImageDimensions with the correct URI", async () => {
  // BUILD
  let receivedUri = "";
  const getImageDimensionsSpy = async (uri: string) => {
    receivedUri = uri;
    return { width: 1080, height: 1920 };
  };
  // OPERATE
  await resolveImageDimensions("file://photo.jpg", undefined, undefined, getImageDimensionsSpy);
  // CHECK
  expect(receivedUri).toBe("file://photo.jpg");
});

test("resolveImageDimensions: returns dimensions from getImageDimensions when no dimensions provided", async () => {
  // BUILD
  const result = await resolveImageDimensions(
    "file://photo.jpg", undefined, undefined, getImageDimensionsThatSucceeds
  );
  // OPERATE + CHECK
  expect(result.width).toBe(1080);
  expect(result.height).toBe(1920);
});

// ─── resolveImageDimensions() — fallback branch ───────────────────────────────

test("resolveImageDimensions: falls back to 640x640 when getImageDimensions throws", async () => {
  // BUILD: simulate a broken or missing image file
  const result = await resolveImageDimensions(
    "file://missing.jpg", undefined, undefined, getImageDimensionsThatFails
  );
  // CHECK: must return the safe default, not crash
  expect(result.width).toBe(640);
  expect(result.height).toBe(640);
});

test("resolveImageDimensions: fallback width is 640", async () => {
  const result = await resolveImageDimensions(
    "file://missing.jpg", undefined, undefined, getImageDimensionsThatFails
  );
  expect(result.width).toBe(640);
});

test("resolveImageDimensions: fallback height is 640", async () => {
  const result = await resolveImageDimensions(
    "file://missing.jpg", undefined, undefined, getImageDimensionsThatFails
  );
  expect(result.height).toBe(640);
});

// ─── Print Results (after all async tests settle) ────────────────────────────

setTimeout(() => {
  console.log(`\nCamera Service Tests: ${passed} PASSED, ${failed} FAILED`);
  if (failed > 0) process.exit(1);
}, 500);

