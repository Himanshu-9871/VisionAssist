/**
 * Unit Tests — grammar.ts
 *
 * Tests the spoken text helpers that every announcement goes through.
 * These are pure functions with no dependencies, so tests are fast and reliable.
 *
 * Clean Code Ch.9 principles applied:
 *  - F.I.R.S.T.: Fast, Independent, Repeatable, Self-validating, Timely
 *  - BUILD-OPERATE-CHECK: each test builds input, calls the function, then checks the result
 *  - One concept per test: each test name describes exactly one behaviour
 */

import { getPluralName, capitalize } from "../grammar";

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
  };
}

// ─── capitalize() ────────────────────────────────────────────────────────────

test("capitalize: uppercases the first letter of a lowercase word", () => {
  // BUILD
  const word = "person";
  // OPERATE
  const result = capitalize(word);
  // CHECK
  expect(result).toBe("Person");
});

test("capitalize: leaves an already-capitalized word unchanged", () => {
  expect(capitalize("Bottle")).toBe("Bottle");
});

test("capitalize: returns empty string when given empty string", () => {
  expect(capitalize("")).toBe("");
});

test("capitalize: handles a single character", () => {
  expect(capitalize("a")).toBe("A");
});

// ─── getPluralName() — count = 1 (singular, no change) ───────────────────────

test("getPluralName: returns singular form unchanged when count is 1", () => {
  // BUILD
  const className = "bottle";
  const count = 1;
  // OPERATE + CHECK
  expect(getPluralName(className, count)).toBe("bottle");
});

test("getPluralName: returns singular form when count is 0", () => {
  expect(getPluralName("chair", 0)).toBe("chair");
});

// ─── getPluralName() — irregular plurals ─────────────────────────────────────

test("getPluralName: returns 'people' for person with count > 1", () => {
  expect(getPluralName("person", 3)).toBe("people");
});

test("getPluralName: returns 'knives' for knife with count > 1", () => {
  expect(getPluralName("knife", 2)).toBe("knives");
});

test("getPluralName: returns 'mice' for mouse with count > 1", () => {
  expect(getPluralName("mouse", 2)).toBe("mice");
});

test("getPluralName: returns 'buses' for bus with count > 1", () => {
  expect(getPluralName("bus", 2)).toBe("buses");
});

// ─── getPluralName() — regular pluralization rules ───────────────────────────

test("getPluralName: adds 'es' to words ending in 'ch'", () => {
  // 'bench' is an irregular plural in the lookup, so test with 'torch'
  expect(getPluralName("torch", 2)).toBe("torches");
});

test("getPluralName: adds 'ies' to words ending in a consonant + y", () => {
  expect(getPluralName("battery", 2)).toBe("batteries");
});

test("getPluralName: adds 's' to a regular word", () => {
  expect(getPluralName("chair", 2)).toBe("chairs");
});

test("getPluralName: adds 's' to a regular word ending in vowel + y", () => {
  // 'key' ends in vowel+y so just adds 's'
  expect(getPluralName("key", 2)).toBe("keys");
});

// ─── getPluralName() — underscore handling ───────────────────────────────────

test("getPluralName: replaces underscores with spaces for display", () => {
  // 'cell_phone' singular — count = 1 so no pluralisation, just clean name
  expect(getPluralName("cell_phone", 1)).toBe("cell phone");
});

test("getPluralName: returns correct plural for underscore class name", () => {
  // 'cell_phone' with count > 1 — matches the irregular plural lookup
  expect(getPluralName("cell_phone", 3)).toBe("cell phones");
});

// ─── Words that are already plural ───────────────────────────────────────────

test("getPluralName: returns 'scissors' unchanged (already plural)", () => {
  expect(getPluralName("scissors", 2)).toBe("scissors");
});

test("getPluralName: returns 'skis' unchanged (already plural)", () => {
  expect(getPluralName("skis", 2)).toBe("skis");
});

// ─── Custom Urban Hazard Classes ─────────────────────────────────────────────

test("getPluralName: handles 'stairs' cleanly without double pluralization", () => {
  expect(getPluralName("stairs", 1)).toBe("stairs");
  expect(getPluralName("stairs", 2)).toBe("stairs");
});

test("getPluralName: handles 'speed_breaker' singular and plural", () => {
  expect(getPluralName("speed_breaker", 1)).toBe("speed breaker");
  expect(getPluralName("speed_breaker", 2)).toBe("speed breakers");
});

test("getPluralName: handles 'open_drain' singular and plural", () => {
  expect(getPluralName("open_drain", 1)).toBe("open drain");
  expect(getPluralName("open_drain", 3)).toBe("open drains");
});

test("getPluralName: handles 'pothole' singular and plural", () => {
  expect(getPluralName("pothole", 1)).toBe("pothole");
  expect(getPluralName("pothole", 4)).toBe("potholes");
});

test("getPluralName: handles 'electric_pole' singular and plural", () => {
  expect(getPluralName("electric_pole", 1)).toBe("electric pole");
  expect(getPluralName("electric_pole", 2)).toBe("electric poles");
});

// ─── Results ─────────────────────────────────────────────────────────────────

console.log(`\nGrammar Tests: ${passed} PASSED, ${failed} FAILED`);
if (failed > 0) process.exit(1);

