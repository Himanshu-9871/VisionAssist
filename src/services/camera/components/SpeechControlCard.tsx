import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";

interface SpeechControlCardProps {
  descriptionText: string | null;
  statusText: string | null;
  isDetecting: boolean;
  isSpeaking: boolean;
  onStopSpeech?: () => void;
  onReplaySpeech?: () => void;
}

/**
 * Clean non-interactive live caption HUD overlay displaying spoken descriptions
 * and scanning status. Uses pointerEvents="none" so full-screen touch gestures
 * pass through unobstructed without button interference.
 */
export const SpeechControlCard: React.FC<SpeechControlCardProps> = ({
  descriptionText,
  statusText,
  isDetecting,
  isSpeaking,
}) => {
  const isVisible = Boolean(descriptionText || statusText || isDetecting);
  if (!isVisible) return null;

  return (
    <View
      pointerEvents="none"
      style={styles.descriptionCard}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.descriptionHeader}>
        <View style={styles.headerIndicatorRow}>
          <View
            style={[
              styles.statusDot,
              isDetecting
                ? styles.statusDotDetecting
                : isSpeaking
                ? styles.statusDotSpeaking
                : styles.statusDotReady,
            ]}
          />
          <Text style={styles.descriptionLabel}>
            {isDetecting
              ? "Scanning..."
              : isSpeaking
              ? "Speaking"
              : "Spoken Feedback"}
          </Text>
        </View>

        <Text style={styles.gestureHintTag}>
          {isSpeaking ? "Swipe ↓ to Silence" : "Swipe ↑ to Replay"}
        </Text>
      </View>

      {isDetecting ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#38bdf8" />
          <Text style={styles.statusText}>
            {statusText ?? "Detecting & analyzing surroundings..."}
          </Text>
        </View>
      ) : (
        <Text style={styles.descriptionText} numberOfLines={4}>
          {descriptionText}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  descriptionCard: {
    position: "absolute",
    bottom: 82,
    left: 16,
    right: 16,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: "rgba(56, 189, 248, 0.35)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 8,
  },
  descriptionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  headerIndicatorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusDotDetecting: {
    backgroundColor: "#38bdf8",
  },
  statusDotSpeaking: {
    backgroundColor: "#10b981",
  },
  statusDotReady: {
    backgroundColor: "#94a3b8",
  },
  descriptionLabel: {
    color: "#93c5fd",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  gestureHintTag: {
    color: "#94a3b8",
    fontSize: 10,
    fontWeight: "500",
  },
  descriptionText: {
    color: "#f8fafc",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 4,
  },
  statusText: {
    color: "#94a3b8",
    fontSize: 13,
    fontStyle: "italic",
  },
});
