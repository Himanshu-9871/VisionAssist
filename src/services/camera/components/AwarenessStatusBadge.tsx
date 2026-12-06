import React, { useEffect } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";
import type { AwarenessStatus } from "../../awareness";

interface AwarenessStatusBadgeProps {
  status: AwarenessStatus;
  isProcessing: boolean;
  isOnnxVerified: boolean;
  onToggleOnnx: () => void;
  hasHazards?: boolean;
  onOpenHelp?: () => void;
  visionMode?: "OBJECTS" | "TEXT";
  onToggleVisionMode?: () => void;
}

/**
 * Top command bar displaying live awareness state, hazard alerts, AI engine health,
 * and quick access to the gesture guide.
 */
export const AwarenessStatusBadge: React.FC<AwarenessStatusBadgeProps> = ({
  status,
  isProcessing,
  isOnnxVerified,
  onToggleOnnx,
  hasHazards = false,
  onOpenHelp,
}) => {
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (status === "ACTIVE" || hasHazards) {
      pulse.value = withRepeat(withTiming(0.35, { duration: 750 }), -1, true);
    } else {
      pulse.value = 1;
    }
  }, [status, hasHazards, pulse]);

  const pulseDotStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View style={styles.topBar}>
      {/* Left: Brand / Awareness Live Status + Hazard Pill */}
      <View style={styles.leftGroup}>
        <View
          accessibilityRole="text"
          accessibilityLabel={`VisionAssist status: Awareness ${status.toLowerCase()}`}
          style={[
            styles.statusPill,
            status === "ACTIVE"
              ? styles.statusPillActive
              : status === "PAUSED"
              ? styles.statusPillPaused
              : styles.statusPillIdle,
          ]}
        >
          <Animated.View
            style={[
              styles.statusDot,
              status === "ACTIVE"
                ? styles.dotActive
                : status === "PAUSED"
                ? styles.dotPaused
                : styles.dotIdle,
              status === "ACTIVE" && pulseDotStyle,
            ]}
          />
          <Text
            style={[
              styles.statusText,
              status === "ACTIVE"
                ? styles.textActive
                : status === "PAUSED"
                ? styles.textPaused
                : styles.textIdle,
            ]}
          >
            {status === "ACTIVE"
              ? "LIVE AWARENESS"
              : status === "PAUSED"
              ? "PAUSED"
              : "VISIONASSIST"}
          </Text>
          {isProcessing && status === "ACTIVE" && (
            <ActivityIndicator
              size="small"
              color="#6EE7B7"
              style={styles.spinner}
            />
          )}
        </View>

        {hasHazards && (
          <Animated.View
            style={[styles.hazardPill, pulseDotStyle]}
            accessibilityRole="alert"
            accessibilityLabel="Hazard detected ahead"
          >
            <Ionicons name="warning" size={13} color="#FCA5A5" />
            <Text style={styles.hazardText}>HAZARD</Text>
          </Animated.View>
        )}
      </View>

      {/* Right: ONNX Engine Status & Gesture Guide Help Button */}
      <View style={styles.rightActions}>
        <TouchableOpacity
          style={[
            styles.onnxPill,
            isOnnxVerified ? styles.onnxPillReady : styles.onnxPillPending,
          ]}
          onPress={onToggleOnnx}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={
            isOnnxVerified
              ? "AI engine ready. Tap for ONNX diagnostics."
              : "AI engine checking. Tap for ONNX diagnostics."
          }
        >
          <View
            style={[
              styles.onnxDot,
              { backgroundColor: isOnnxVerified ? "#34D399" : "#FBBF24" },
            ]}
          />
          <Text style={styles.onnxText}>
            {isOnnxVerified ? "AI Ready" : "AI Init"}
          </Text>
        </TouchableOpacity>

        {onOpenHelp && (
          <TouchableOpacity
            style={styles.helpButton}
            onPress={onOpenHelp}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Open gesture guide"
            accessibilityHint="Shows all touch gestures and plays the spoken accessibility guide"
          >
            <Ionicons name="help" size={19} color="#E2E8F0" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
  },
  statusPillActive: {
    backgroundColor: "rgba(6, 78, 59, 0.92)",
    borderColor: "#10B981",
  },
  statusPillPaused: {
    backgroundColor: "rgba(120, 53, 15, 0.92)",
    borderColor: "#F59E0B",
  },
  statusPillIdle: {
    backgroundColor: "rgba(15, 23, 42, 0.88)",
    borderColor: "rgba(56, 189, 248, 0.4)",
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 7,
  },
  dotActive: {
    backgroundColor: "#34D399",
  },
  dotPaused: {
    backgroundColor: "#FBBF24",
  },
  dotIdle: {
    backgroundColor: "#38BDF8",
  },
  statusText: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  textActive: {
    color: "#6EE7B7",
  },
  textPaused: {
    color: "#FDE68A",
  },
  textIdle: {
    color: "#E0F2FE",
  },
  spinner: {
    marginLeft: 6,
  },
  hazardPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(153, 27, 27, 0.94)",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: "#EF4444",
  },
  hazardText: {
    color: "#FEE2E2",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  rightActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  onnxPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 18,
    borderWidth: 1,
    backgroundColor: "rgba(15, 23, 42, 0.88)",
  },
  onnxPillReady: {
    borderColor: "rgba(52, 211, 153, 0.45)",
  },
  onnxPillPending: {
    borderColor: "rgba(251, 191, 36, 0.45)",
  },
  onnxDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  onnxText: {
    color: "#E2E8F0",
    fontSize: 11,
    fontWeight: "700",
  },
  helpButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(15, 23, 42, 0.9)",
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
});
