/**
 * Unit Tests — Camera Service (resolveImageDimensions)
 *
 * Tests the logic that determines photo dimensions for object detection.
 * Designed like awareness.test.ts:
 *  - Uses an async runTests() function with clean sequential await
 *  - Simple, direct assert(condition, testName) calls
 *  - Clear numbered sections for each behavior
 */

// ---------------------------------------------------------------------------
// Pure logic under test (extracted from cameraService.ts)
//
// In production, cameraService.ts imports React Native native modules
// (expo-camera, react-native Image). We inject `getImageDimensions`
// so we can test all 3 dimension resolution branches in pure Node.js.
// ---------------------------------------------------------------------------

async function resolveImageDimensions(
  uri: string,
  providedWidth: number | undefined,
  providedHeight: number | undefined,
  getImageDimensions: (uri: string) => Promise<{ width: number; height: number }>
): Promise<{ width: number; height: number }> {
  // Branch 1: Camera already provided valid width & height
  if (providedWidth && providedHeight && providedWidth > 0 && providedHeight > 0) {
    return { width: providedWidth, height: providedHeight };
  }

  // Branch 2: Fallback to reading dimensions from the image file
  try {
    return await getImageDimensions(uri);
  } catch {
    // Branch 3: Safe default if file read fails (e.g. broken URI)
    return { width: 640, height: 640 };
  }
}

// ---------------------------------------------------------------------------
// Test Suite Runner
// ---------------------------------------------------------------------------

async function runTests() {
  console.log("=================================================");
  console.log("--- Starting Camera Service Verification Tests ---");
  console.log("=================================================\n");

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName}`);
      failed++;
    }
  }

  // Mock helpers
  const mockSuccessLookup = async (_uri: string) => ({ width: 1080, height: 1920 });
  const mockFailedLookup = async (_uri: string): Promise<never> => {
    throw new Error("File not found");
  };

  // -----------------------------------------------------------------
  // Test 1: Valid dimensions provided by camera metadata
  // -----------------------------------------------------------------
  let wasLookupCalled = false;
  const spyLookup = async (_uri: string) => {
    wasLookupCalled = true;
    return { width: 999, height: 999 };
  };

  const directResult = await resolveImageDimensions("file://photo.jpg", 1080, 1920, spyLookup);
  assert(
    directResult.width === 1080 && directResult.height === 1920,
    "resolveImageDimensions: returns provided dimensions without calling getImageDimensions"
  );
  assert(
    wasLookupCalled === false,
    "resolveImageDimensions: returns providedWidth and providedHeight exactly as given"
  );

  // -----------------------------------------------------------------
  // Test 2: Invalid or missing dimensions fall through to image lookup
  // -----------------------------------------------------------------
  const zeroWidthResult = await resolveImageDimensions("file://photo.jpg", 0, 1920, mockSuccessLookup);
  assert(
    zeroWidthResult.width === 1080,
    "resolveImageDimensions: ignores provided dimensions when providedWidth is zero"
  );

  const zeroHeightResult = await resolveImageDimensions("file://photo.jpg", 1080, 0, mockSuccessLookup);
  assert(
    zeroHeightResult.height === 1920,
    "resolveImageDimensions: ignores provided dimensions when providedHeight is zero"
  );

  const undefinedResult = await resolveImageDimensions("file://photo.jpg", undefined, undefined, mockSuccessLookup);
  assert(
    undefinedResult.width === 1080 && undefinedResult.height === 1920,
    "resolveImageDimensions: ignores provided dimensions when both are undefined"
  );

  // -----------------------------------------------------------------
  // Test 3: Correct URI is forwarded to image lookup
  // -----------------------------------------------------------------
  let capturedUri = "";
  const uriTrackingLookup = async (uri: string) => {
    capturedUri = uri;
    return { width: 1080, height: 1920 };
  };

  await resolveImageDimensions("file://photo.jpg", undefined, undefined, uriTrackingLookup);
  assert(
    capturedUri === "file://photo.jpg",
    "resolveImageDimensions: calls getImageDimensions with the correct URI"
  );

  const lookupResult = await resolveImageDimensions("file://photo.jpg", undefined, undefined, mockSuccessLookup);
  assert(
    lookupResult.width === 1080 && lookupResult.height === 1920,
    "resolveImageDimensions: returns dimensions from getImageDimensions when no dimensions provided"
  );

  // -----------------------------------------------------------------
  // Test 4: Safe 640x640 fallback when image lookup throws an error
  // -----------------------------------------------------------------
  const fallbackResult = await resolveImageDimensions("file://missing.jpg", undefined, undefined, mockFailedLookup);
  assert(
    fallbackResult.width === 640 && fallbackResult.height === 640,
    "resolveImageDimensions: falls back to 640x640 when getImageDimensions throws"
  );
  assert(
    fallbackResult.width === 640,
    "resolveImageDimensions: fallback width is 640"
  );
  assert(
    fallbackResult.height === 640,
    "resolveImageDimensions: fallback height is 640"
  );

  // -----------------------------------------------------------------
  // Results summary
  // -----------------------------------------------------------------
  console.log("\n=================================================");
  console.log(`Results: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================");

  if (failed > 0) process.exit(1);
}

runTests();
