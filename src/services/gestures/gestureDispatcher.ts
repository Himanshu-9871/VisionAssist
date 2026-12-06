import type {
  GestureCallbacks,
  GestureDispatcher,
  GestureDispatcherConfig,
  VisionGestureType,
} from "./types";

export const GESTURE_HELP_GUIDE_TEXT =
  "Blind Vision Assist gesture guide: " +
  "Double tap anywhere on the screen to scan. " +
  "Tap with two fingers to switch between obstacle and text reading modes. " +
  "Press and hold for one second to start or pause continuous awareness. " +
  "Swipe down anywhere to silence speech. " +
  "Swipe up to replay the last announcement. " +
  "Double tap with two fingers anytime to hear this guide again.";

export const DEFAULT_GESTURE_CONFIG: Required<GestureDispatcherConfig> = {
  debounceMs: 400,
  swipeMinDistance: 45,
  swipeMinVelocity: 250,
  longPressDurationMs: 900,
};

/**
 * Determines whether a vertical pan motion represents a deliberate swipe up or down.
 */
export function detectSwipeDirection(
  translationY: number,
  velocityY: number,
  config: Partial<GestureDispatcherConfig> = {}
): "SWIPE_UP" | "SWIPE_DOWN" | null {
  const minDistance = config.swipeMinDistance ?? DEFAULT_GESTURE_CONFIG.swipeMinDistance;
  const minVelocity = config.swipeMinVelocity ?? DEFAULT_GESTURE_CONFIG.swipeMinVelocity;

  if (Math.abs(translationY) < minDistance) {
    return null;
  }

  // Swipe Down: Positive vertical displacement and positive velocity
  if (translationY > minDistance && velocityY > minVelocity) {
    return "SWIPE_DOWN";
  }

  // Swipe Up: Negative vertical displacement and negative velocity
  if (translationY < -minDistance && velocityY < -minVelocity) {
    return "SWIPE_UP";
  }

  return null;
}

/**
 * Creates a stateful gesture dispatcher with debouncing and safe async execution.
 */
export function createGestureDispatcher(
  callbacks: GestureCallbacks,
  config: Partial<GestureDispatcherConfig> = {}
): GestureDispatcher {
  const resolvedConfig = { ...DEFAULT_GESTURE_CONFIG, ...config };
  let lastGesture: VisionGestureType | null = null;
  let lastDispatchTime = 0;

  const dispatch = async (gesture: VisionGestureType): Promise<boolean> => {
    const now = Date.now();
    const timeSinceLast = now - lastDispatchTime;

    // Reject rapid repeated triggers within the debounce window
    if (timeSinceLast < resolvedConfig.debounceMs) {
      return false;
    }

    lastGesture = gesture;
    lastDispatchTime = now;

    try {
      switch (gesture) {
        case "DOUBLE_TAP":
          await callbacks.onDoubleTap?.();
          break;
        case "TWO_FINGER_TAP":
          await callbacks.onTwoFingerTap?.();
          break;
        case "TWO_FINGER_DOUBLE_TAP":
          await callbacks.onTwoFingerDoubleTap?.();
          break;
        case "LONG_PRESS":
          await callbacks.onLongPress?.();
          break;
        case "SWIPE_DOWN":
          await callbacks.onSwipeDown?.();
          break;
        case "SWIPE_UP":
          await callbacks.onSwipeUp?.();
          break;
      }
      return true;
    } catch (err) {
      console.error(`[GestureDispatcher] Error handling gesture ${gesture}:`, err);
      return false;
    }
  };

  return {
    dispatch,
    getLastDispatchedGesture: () => lastGesture,
    getLastDispatchedTime: () => lastDispatchTime,
    reset: () => {
      lastGesture = null;
      lastDispatchTime = 0;
    },
  };
}

