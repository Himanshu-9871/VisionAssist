/**
 * Blind-Friendly Gesture Types and Contracts.
 */

export type VisionGestureType =
  | "DOUBLE_TAP"
  | "TWO_FINGER_TAP"
  | "TWO_FINGER_DOUBLE_TAP"
  | "LONG_PRESS"
  | "SWIPE_DOWN"
  | "SWIPE_UP";

export interface GestureCallbacks {
  /** Double Tap anywhere: Triggers single-shot detection or OCR read */
  onDoubleTap?: () => void | Promise<void>;
  /** Two-Finger Tap anywhere: Toggles between Obstacle Mode and Text Reader Mode */
  onTwoFingerTap?: () => void | Promise<void>;
  /** Two-Finger Double Tap: Spoken accessibility gesture guide */
  onTwoFingerDoubleTap?: () => void | Promise<void>;
  /** Long Press (~700ms) anywhere: Starts or pauses continuous Awareness Mode */
  onLongPress?: () => void | Promise<void>;
  /** Swipe Down anywhere: Immediately silences active speech */
  onSwipeDown?: () => void | Promise<void>;
  /** Swipe Up anywhere: Replays the last spoken announcement or description */
  onSwipeUp?: () => void | Promise<void>;
}

export interface GestureDispatcherConfig {
  /** Cooldown window in ms to prevent duplicate triggers (default: 400ms) */
  debounceMs?: number;
  /** Minimum vertical travel distance in pixels to qualify as a swipe (default: 45px) */
  swipeMinDistance?: number;
  /** Minimum vertical velocity in pixels/second for swipe detection (default: 250px/s) */
  swipeMinVelocity?: number;
  /** Hold duration in ms for long-press trigger (default: 700ms) */
  longPressDurationMs?: number;
}

export interface GestureDispatcher {
  dispatch: (gesture: VisionGestureType) => Promise<boolean>;
  getLastDispatchedGesture: () => VisionGestureType | null;
  getLastDispatchedTime: () => number;
  reset: () => void;
}
