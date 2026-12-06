/**
 * Unit Tests — Blind Gesture Logic & Dispatcher (src/services/gestures/)
 */

import {
  createGestureDispatcher,
  detectSwipeDirection,
  GESTURE_HELP_GUIDE_TEXT,
  DEFAULT_GESTURE_CONFIG,
} from "../gestureDispatcher";

// ─── Test Runner ─────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void | Promise<void>): void {
  try {
    const res = fn();
    if (res instanceof Promise) {
      res
        .then(() => {
          console.log(`[PASS] ${name}`);
          passed++;
        })
        .catch((err) => {
          console.error(`[FAIL] ${name}\n       ${err.message}`);
          failed++;
        });
    } else {
      console.log(`[PASS] ${name}`);
      passed++;
    }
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
    toBeNull() {
      if (actual !== null) {
        throw new Error(`Expected null but got "${actual}"`);
      }
    },
    toContain(substr: string) {
      if (typeof actual !== "string" || !actual.includes(substr)) {
        throw new Error(`Expected string to contain "${substr}"`);
      }
    },
    toBeGreaterThan(expected: number) {
      if (typeof actual !== "number" || actual <= expected) {
        throw new Error(`Expected ${actual} > ${expected}`);
      }
    },
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

console.log("=================================================");
console.log("--- Starting Gesture Verification Tests ---");
console.log("=================================================");

// 1. Swipe Direction Detection
test("detectSwipeDirection: returns SWIPE_DOWN for positive travel & velocity", () => {
  const result = detectSwipeDirection(60, 350);
  expect(result).toBe("SWIPE_DOWN");
});

test("detectSwipeDirection: returns SWIPE_UP for negative travel & velocity", () => {
  const result = detectSwipeDirection(-60, -350);
  expect(result).toBe("SWIPE_UP");
});

test("detectSwipeDirection: returns null when vertical travel is below distance threshold", () => {
  const result = detectSwipeDirection(20, 500); // Only 20px travel (< 45px)
  expect(result).toBeNull();
});

test("detectSwipeDirection: returns null when velocity is below velocity threshold", () => {
  const result = detectSwipeDirection(80, 100); // 80px travel but slow (< 250px/s)
  expect(result).toBeNull();
});

test("detectSwipeDirection: returns null when travel and velocity have mismatched directions", () => {
  const result = detectSwipeDirection(80, -300); // moved down but negative velocity
  expect(result).toBeNull();
});

test("detectSwipeDirection: respects custom configuration thresholds", () => {
  const customConfig = { swipeMinDistance: 100, swipeMinVelocity: 500 };
  const rejected = detectSwipeDirection(80, 400, customConfig);
  expect(rejected).toBeNull();

  const accepted = detectSwipeDirection(120, 600, customConfig);
  expect(accepted).toBe("SWIPE_DOWN");
});

// 2. Gesture Dispatching & Routing
test("createGestureDispatcher: routes DOUBLE_TAP to onDoubleTap callback", async () => {
  let doubleTapCalled = false;
  const dispatcher = createGestureDispatcher({
    onDoubleTap: () => {
      doubleTapCalled = true;
    },
  });

  const success = await dispatcher.dispatch("DOUBLE_TAP");
  expect(success).toBe(true);
  expect(doubleTapCalled).toBe(true);
  expect(dispatcher.getLastDispatchedGesture()).toBe("DOUBLE_TAP");
});

test("createGestureDispatcher: routes TWO_FINGER_TAP to onTwoFingerTap callback", async () => {
  let modeToggleCalled = false;
  const dispatcher = createGestureDispatcher({
    onTwoFingerTap: () => {
      modeToggleCalled = true;
    },
  });

  const success = await dispatcher.dispatch("TWO_FINGER_TAP");
  expect(success).toBe(true);
  expect(modeToggleCalled).toBe(true);
  expect(dispatcher.getLastDispatchedGesture()).toBe("TWO_FINGER_TAP");
});

test("createGestureDispatcher: routes LONG_PRESS to onLongPress callback", async () => {
  let longPressCalled = false;
  const dispatcher = createGestureDispatcher({
    onLongPress: () => {
      longPressCalled = true;
    },
  });

  const success = await dispatcher.dispatch("LONG_PRESS");
  expect(success).toBe(true);
  expect(longPressCalled).toBe(true);
  expect(dispatcher.getLastDispatchedGesture()).toBe("LONG_PRESS");
});

test("createGestureDispatcher: routes SWIPE_DOWN to onSwipeDown callback", async () => {
  let silenceCalled = false;
  const dispatcher = createGestureDispatcher({
    onSwipeDown: () => {
      silenceCalled = true;
    },
  });

  const success = await dispatcher.dispatch("SWIPE_DOWN");
  expect(success).toBe(true);
  expect(silenceCalled).toBe(true);
  expect(dispatcher.getLastDispatchedGesture()).toBe("SWIPE_DOWN");
});

test("createGestureDispatcher: routes SWIPE_UP to onSwipeUp callback", async () => {
  let replayCalled = false;
  const dispatcher = createGestureDispatcher({
    onSwipeUp: () => {
      replayCalled = true;
    },
  });

  const success = await dispatcher.dispatch("SWIPE_UP");
  expect(success).toBe(true);
  expect(replayCalled).toBe(true);
  expect(dispatcher.getLastDispatchedGesture()).toBe("SWIPE_UP");
});

test("createGestureDispatcher: routes TWO_FINGER_DOUBLE_TAP to onTwoFingerDoubleTap", async () => {
  let helpCalled = false;
  const dispatcher = createGestureDispatcher({
    onTwoFingerDoubleTap: () => {
      helpCalled = true;
    },
  });

  const success = await dispatcher.dispatch("TWO_FINGER_DOUBLE_TAP");
  expect(success).toBe(true);
  expect(helpCalled).toBe(true);
  expect(dispatcher.getLastDispatchedGesture()).toBe("TWO_FINGER_DOUBLE_TAP");
});

// 3. Debouncing & Cooldown Safety
test("createGestureDispatcher: rejects rapid duplicate triggers within debounce window", async () => {
  let callCount = 0;
  const dispatcher = createGestureDispatcher(
    {
      onDoubleTap: () => {
        callCount++;
      },
    },
    { debounceMs: 500 }
  );

  const first = await dispatcher.dispatch("DOUBLE_TAP");
  expect(first).toBe(true);

  // Immediately dispatch again (0ms later)
  const second = await dispatcher.dispatch("DOUBLE_TAP");
  expect(second).toBe(false);
  expect(callCount).toBe(1);
});

test("createGestureDispatcher: reset() clears last dispatched gesture", async () => {
  const dispatcher = createGestureDispatcher({});
  await dispatcher.dispatch("SWIPE_UP");
  expect(dispatcher.getLastDispatchedGesture()).toBe("SWIPE_UP");

  dispatcher.reset();
  expect(dispatcher.getLastDispatchedGesture()).toBeNull();
  expect(dispatcher.getLastDispatchedTime()).toBe(0);
});

// 4. Voice Help Guide Contents
test("GESTURE_HELP_GUIDE_TEXT: includes all essential blind-user instructions", () => {
  expect(GESTURE_HELP_GUIDE_TEXT).toContain("Double tap anywhere");
  expect(GESTURE_HELP_GUIDE_TEXT).toContain("two fingers");
  expect(GESTURE_HELP_GUIDE_TEXT).toContain("Press and hold");
  expect(GESTURE_HELP_GUIDE_TEXT).toContain("Swipe down");
  expect(GESTURE_HELP_GUIDE_TEXT).toContain("Swipe up");
});

// 5. Default Configuration Integrity
test("DEFAULT_GESTURE_CONFIG: sets safe accessible baseline constants", () => {
  expect(DEFAULT_GESTURE_CONFIG.debounceMs).toBe(400);
  expect(DEFAULT_GESTURE_CONFIG.swipeMinDistance).toBe(45);
  expect(DEFAULT_GESTURE_CONFIG.swipeMinVelocity).toBe(250);
  expect(DEFAULT_GESTURE_CONFIG.longPressDurationMs).toBe(900);
});

// Wait for any microtasks to settle and print summary
setTimeout(() => {
  console.log("\n=================================================");
  console.log(`Results: ${passed} PASSED, ${failed} FAILED`);
  console.log("=================================================");
  process.exit(failed > 0 ? 1 : 0);
}, 50);

