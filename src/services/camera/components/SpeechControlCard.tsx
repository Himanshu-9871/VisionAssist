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
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { Ionicons } from "@expo/vector-icons";

interface SpeechControlCardProps {
  descriptionText: string | null;
  statusText: string | null;
  isDetecting: boolean;
  isSpeaking: boolean;
  hasHazards?: boolean;
  bottomOffset?: number;
  onStopSpeech?: () => void;
  onReplaySpeech?: () => void;
}

const VoiceBar: React.FC<{ active: boolean; delayMs: number; color: string }> = ({
  active,
  delayMs,
  color,
}) => {
  const height = useSharedValue(4);

  useEffect(() => {
    if (active) {
      const timer = setTimeout(() => {
        height.value = withRepeat(
          withSequence(
            withTiming(15, { duration: 240 }),
            withTiming(5, { duration: 240 })
          ),
          -1,
          true
        );
      }, delayMs);
      return () => clearTimeout(timer);
    }
    height.value = withTiming(4, { duration: 150 });
    return undefined;
  }, [active, delayMs, height]);

  const barStyle = useAnimatedStyle(() => ({
    height: height.value,
    backgroundColor: color,
  }));

  return <Animated.View style={[styles.voiceBar, barStyle]} />;
};

/**
 * High-contrast live caption HUD displaying spoken descriptions, animated speech waveform,
 * hazard emphasis, and quick one-tap Silence / Replay controls.
 */
export const SpeechControlCard: React.FC<SpeechControlCardProps> = ({
  descriptionText,
  statusText,
  isDetecting,
  isSpeaking,
  hasHazards = false,
  onStopSpeech,
  onReplaySpeech,
}) => {
  const isVisible = Boolean(descriptionText || statusText || isDetecting);
  if (!isVisible) return null;

  const accentColor = hasHazards
    ? "#EF4444"
    : isSpeaking
    ? "#10B981"
    : isDetecting
    ? "#38BDF8"
    : "#60A5FA";

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.descriptionCard,
        {
          borderColor: hasHazards
            ? "rgba(239, 68, 68, 0.72)"
            : isSpeaking
            ? "rgba(16, 185, 129, 0.58)"
            : "rgba(56, 189, 248, 0.35)",
        },
      ]}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
    >
      <View style={styles.descriptionHeader}>
        <View style={styles.headerIndicatorRow}>
          {isSpeaking ? (
            <View style={styles.waveform}>
              <VoiceBar active={isSpeaking} delayMs={0} color={accentColor} />
              <VoiceBar active={isSpeaking} delayMs={90} color={accentColor} />
              <VoiceBar active={isSpeaking} delayMs={180} color={accentColor} />
              <VoiceBar active={isSpeaking} delayMs={120} color={accentColor} />
            </View>
          ) : (
            <View
              style={[styles.statusDot, { backgroundColor: accentColor }]}
            />
          )}

          <Text style={[styles.descriptionLabel, { color: hasHazards ? "#FCA5A5" : "#93C5FD" }]}>
            {isDetecting
              ? "Analyzing Scene"
              : hasHazards
              ? "Hazard Alert"
              : isSpeaking
              ? "Speaking Aloud"
              : "Last Spoken"}
          </Text>
        </View>

        <View style={styles.headerActions}>
          {isSpeaking && onStopSpeech ? (
            <TouchableOpacity
              style={[styles.miniActionBtn, styles.silenceBtn]}
              onPress={onStopSpeech}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Silence speech"
            >
              <Ionicons name="volume-mute" size={14} color="#FECACA" />
              <Text style={styles.silenceBtnText}>Silence</Text>
            </TouchableOpacity>
          ) : (
            descriptionText &&
            onReplaySpeech && (
              <TouchableOpacity
                style={[styles.miniActionBtn, styles.replayBtn]}
                onPress={onReplaySpeech}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Replay last announcement"
              >
                <Ionicons name="volume-high" size={14} color="#BAE6FD" />
                <Text style={styles.replayBtnText}>Replay</Text>
              </TouchableOpacity>
            )
          )}
        </View>
      </View>

      {isDetecting ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color="#38BDF8" />
          <Text style={styles.statusText}>
            {statusText ?? "Detecting objects & analyzing surroundings..."}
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
    marginHorizontal: 14,
    backgroundColor: "rgba(8, 13, 26, 0.92)",
    borderRadius: 18,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.42,
    shadowRadius: 10,
    elevation: 10,
  },
  descriptionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  headerIndicatorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  waveform: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2.5,
    height: 16,
  },
  voiceBar: {
    width: 3,
    borderRadius: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  descriptionLabel: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.9,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  miniActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  silenceBtn: {
    backgroundColor: "rgba(185, 28, 28, 0.35)",
    borderColor: "rgba(248, 113, 113, 0.55)",
  },
  silenceBtnText: {
    color: "#FECACA",
    fontSize: 11,
    fontWeight: "700",
  },
  replayBtn: {
    backgroundColor: "rgba(14, 116, 144, 0.35)",
    borderColor: "rgba(56, 189, 248, 0.45)",
  },
  replayBtnText: {
    color: "#BAE6FD",
    fontSize: 11,
    fontWeight: "700",
  },
  descriptionText: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  statusText: {
    color: "#CBD5E1",
    fontSize: 14,
    fontWeight: "500",
  },
});
