import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
  createGestureDispatcher,
  detectSwipeDirection,
  DEFAULT_GESTURE_CONFIG,
} from "./gestureDispatcher";
import type { GestureCallbacks, GestureDispatcherConfig } from "./types";

export interface BlindGestureOverlayProps extends GestureCallbacks {
  children?: React.ReactNode;
  config?: Partial<GestureDispatcherConfig>;
  /** Whether to show a discreet visual hint pill for sighted assistants */
  showVisualHints?: boolean;
  /** Active vision mode name for visual hint display */
  currentMode?: "OBJECTS" | "TEXT";
  /** Active awareness status for visual hint display */
  awarenessActive?: boolean;
}

/**
 * Full-screen accessible gesture recognizer tailored for blind and low-vision users.
 * Converts screen-wide taps, holds, and vertical swipes into discrete navigation actions.
 */
export function BlindGestureOverlay({
  children,
  config,
  showVisualHints = true,
  currentMode = "OBJECTS",
  awarenessActive = false,
  onDoubleTap,
  onTwoFingerTap,
  onTwoFingerDoubleTap,
  onLongPress,
  onSwipeDown,
  onSwipeUp,
}: BlindGestureOverlayProps) {
  const dispatcher = useMemo(() => {
    return createGestureDispatcher(
      {
        onDoubleTap,
        onTwoFingerTap,
        onTwoFingerDoubleTap,
        onLongPress,
        onSwipeDown,
        onSwipeUp,
      },
      config
    );
  }, [
    config,
    onDoubleTap,
    onTwoFingerTap,
    onTwoFingerDoubleTap,
    onLongPress,
    onSwipeDown,
    onSwipeUp,
  ]);

  const gestures = useMemo(() => {
    // 1. Two-Finger Double Tap: Voice accessibility help guide
    const twoFingerDoubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .minPointers(2)
      .runOnJS(true)
      .onEnd(() => {
        dispatcher.dispatch("TWO_FINGER_DOUBLE_TAP");
      });

    // 2. Two-Finger Single Tap: Toggle Vision Mode (Objects vs Text)
    const twoFingerTap = Gesture.Tap()
      .numberOfTaps(1)
      .minPointers(2)
      .runOnJS(true)
      .onEnd(() => {
        dispatcher.dispatch("TWO_FINGER_TAP");
      });

    // 3. Single-Finger Double Tap: Single-shot scan (fails if held down > 300ms)
    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .minPointers(1)
      .maxDuration(300)
      .runOnJS(true)
      .onEnd((_e, success) => {
        if (success) {
          dispatcher.dispatch("DOUBLE_TAP");
        }
      });

    // 4. Long Press (700ms hold): Start/Pause continuous Awareness Mode
    // Activates onStart the instant the duration threshold is reached while holding
    const longPress = Gesture.LongPress()
      .minDuration(config?.longPressDurationMs ?? DEFAULT_GESTURE_CONFIG.longPressDurationMs)
      .maxDistance(40) // Allow natural thumb micro-movement
      .runOnJS(true)
      .onStart(() => {
        console.log("[BlindGestureOverlay] LongPress activated onStart");
        dispatcher.dispatch("LONG_PRESS");
      });

    // 5. Vertical Pan / Swipe: Swipe Down = Silence, Swipe Up = Replay
    // activeOffsetY requires at least 35px vertical travel so small wobbles during hold are ignored
    const panGesture = Gesture.Pan()
      .activeOffsetY([-35, 35])
      .failOffsetX([-30, 30])
      .runOnJS(true)
      .onEnd((e) => {
        const direction = detectSwipeDirection(e.translationY, e.velocityY, config);
        if (direction) {
          dispatcher.dispatch(direction);
        }
      });

    // Taps and LongPress are prioritized exclusively, combined simultaneously with vertical Swipes
    const tapGroup = Gesture.Exclusive(
      twoFingerDoubleTap,
      twoFingerTap,
      doubleTap,
      longPress
    );

    return Gesture.Simultaneous(tapGroup, panGesture);
  }, [dispatcher, config]);

  return (
    <GestureDetector gesture={gestures}>
      <View style={styles.container}>
        {children}

        {showVisualHints && (
          <View pointerEvents="none" style={styles.hintContainer}>
            <View style={styles.hintPill}>
              <Text style={styles.hintTitle}>
                {currentMode === "TEXT" ? "📖 Text Mode" : "👁 Obstacle Mode"}
                {awarenessActive ? " • 🟢 Awareness Active" : ""}
              </Text>
              <Text style={styles.hintSubtitle}>
                Double-Tap: Scan • 2-Fingers: Switch • Hold: Awareness • Swipe ↓: Silence
              </Text>
            </View>
          </View>
        )}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  hintContainer: {
    position: "absolute",
    bottom: 24,
    left: 16,
    right: 16,
    alignItems: "center",
    zIndex: 999,
  },
  hintPill: {
    backgroundColor: "rgba(15, 23, 42, 0.88)",
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.15)",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 8,
  },
  hintTitle: {
    color: "#38BDF8",
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  hintSubtitle: {
    color: "#E2E8F0",
    fontSize: 11,
    fontWeight: "500",
    marginTop: 2,
  },
});
