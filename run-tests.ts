/**
 * run-tests.ts
 *
 * Runs all unit test suites in the project sequentially.
 * Usage: node node_modules\sucrase\bin\sucrase-node run-tests.ts
 */

import { execSync } from "child_process";
import path from "path";

const ROOT_DIR = __dirname;
const SUCRASE_NODE = path.join(ROOT_DIR, "node_modules", "sucrase", "bin", "sucrase-node");

const testFiles = [
  "src/utils/__tests__/grammar.test.ts",
  "src/services/awareness/__tests__/awareness.test.ts",
  "src/services/spatialAwareness/__tests__/spatialAwareness.test.ts",
  "src/services/objectDetection/__tests__/imagePreprocessing.test.ts",
  "src/services/camera/__tests__/cameraService.test.ts",
  "src/services/ocr/__tests__/ocr.test.ts",
  "src/services/gestures/__tests__/gestureLogic.test.ts",
].map((file) => path.join(ROOT_DIR, file));

let totalPassed = 0;
let totalFailed = 0;
const failedSuites: string[] = [];

console.log("=".repeat(60));
console.log("  VisionAssist — Test Runner");
console.log("=".repeat(60));

for (const file of testFiles) {
  const suiteName = path.basename(file, ".test.ts");
  console.log(`\n▶  Running: ${suiteName}`);
  console.log("-".repeat(60));

  try {
    const output = execSync(`node ${SUCRASE_NODE} ${file}`, {
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    });

    console.log(output.trim());

    // Parse "X PASSED, Y FAILED" from last line
    const match = output.match(/(\d+) PASSED,\s*(\d+) FAILED/);
    if (match) {
      totalPassed += parseInt(match[1]);
      totalFailed += parseInt(match[2]);
      if (parseInt(match[2]) > 0) failedSuites.push(suiteName);
    }
  } catch (err: any) {
    // execSync throws when exit code != 0
    const output = (err.stdout ?? "") + (err.stderr ?? "");
    console.log(output.trim());

    const match = output.match(/(\d+) PASSED,\s*(\d+) FAILED/);
    if (match) {
      totalPassed += parseInt(match[1]);
      totalFailed += parseInt(match[2]);
    } else {
      totalFailed += 1;
    }
    failedSuites.push(suiteName);
  }
}

console.log("\n" + "=".repeat(60));
console.log("  TOTAL RESULTS");
console.log("=".repeat(60));
console.log(`  ✅ Passed : ${totalPassed}`);
console.log(`  ❌ Failed : ${totalFailed}`);

if (failedSuites.length > 0) {
  console.log(`\n  Failed suites:`);
  for (const suite of failedSuites) {
    console.log(`    • ${suite}`);
  }
}

console.log("=".repeat(60));

if (totalFailed > 0) process.exit(1);

