import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AwarenessStatus } from "../../awareness";

interface AwarenessActionControlsProps {
  awarenessStatus: AwarenessStatus;
  isDetecting: boolean;
  cameraReady: boolean;
  buttonTitle: string;
  visionMode?: "OBJECTS" | "TEXT";
  onToggleVisionMode?: () => void;
  onStartAwareness?: () => void;
  onPauseAwareness?: () => void;
  onResumeAwareness?: () => void;
  onStopAwareness?: () => void;
  onDetect: () => void;
}

/**
 * Ergonomic bottom control dock providing high-contrast, single-tap controls
 * for vision mode switching, primary scene/text scanning, and continuous Awareness Mode.
 */
export const AwarenessActionControls: React.FC<AwarenessActionControlsProps> = ({
  awarenessStatus,
  isDetecting,
  cameraReady,
  buttonTitle,
  visionMode = "OBJECTS",
  onToggleVisionMode,
  onStartAwareness,
  onPauseAwareness,
  onResumeAwareness,
  onStopAwareness,
  onDetect,
}) => {
  const insets = useSafeAreaInsets();
  const isScanDisabled = !cameraReady || isDetecting;
  const isAwarenessDisabled = !cameraReady || isDetecting;

  const isTextMode = visionMode === "TEXT";
  const scanLabel = isTextMode ? "Read Text" : buttonTitle || "Scan Scene";

  return (
    <View
      style={[
        styles.dockContainer,
        { paddingBottom: Math.max(14, insets.bottom + 8) },
      ]}
    >
      {/* Segmented Vision Mode Switcher */}
      {onToggleVisionMode && (
        <View
          style={styles.modeSwitcher}
          accessibilityRole="tablist"
          accessibilityLabel="Vision mode selector"
        >
          <TouchableOpacity
            style={[
              styles.modeSegment,
              !isTextMode && styles.modeSegmentObjectsActive,
            ]}
            onPress={() => {
              if (isTextMode) onToggleVisionMode();
            }}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={{ selected: !isTextMode }}
            accessibilityLabel="Obstacle and hazard detection mode"
          >
            <Ionicons
              name="eye-outline"
              size={16}
              color={!isTextMode ? "#FFFFFF" : "#94A3B8"}
            />
            <Text
              style={[
                styles.modeSegmentText,
                !isTextMode && styles.modeSegmentTextActive,
              ]}
            >
              Obstacles
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.modeSegment,
              isTextMode && styles.modeSegmentTextActiveBg,
            ]}
            onPress={() => {
              if (!isTextMode) onToggleVisionMode();
            }}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={{ selected: isTextMode }}
            accessibilityLabel="Printed text reader mode"
          >
            <Ionicons
              name="document-text-outline"
              size={16}
              color={isTextMode ? "#0F172A" : "#94A3B8"}
            />
            <Text
              style={[
                styles.modeSegmentText,
                isTextMode && styles.modeSegmentTextModeActive,
              ]}
            >
              Read Text
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Primary Action Row: Scan CTA + Continuous Awareness Controls */}
      <View style={styles.actionsRow}>
        {/* Primary Single-Shot Scan Button */}
        <TouchableOpacity
          style={[
            styles.scanButton,
            isTextMode ? styles.scanButtonTextMode : styles.scanButtonObjectMode,
            isScanDisabled && styles.buttonDisabled,
          ]}
          onPress={onDetect}
          disabled={isScanDisabled}
          activeOpacity={0.82}
          accessibilityRole="button"
          accessibilityLabel={scanLabel}
          accessibilityHint={
            isTextMode
              ? "Captures a photo and reads printed text aloud"
              : "Captures a photo, detects objects and hazards, and speaks their location"
          }
        >
          {isDetecting ? (
            <View style={styles.scanBtnContent}>
              <ActivityIndicator
                size="small"
                color={isTextMode ? "#0F172A" : "#FFFFFF"}
              />
              <Text
                style={[
                  styles.scanBtnText,
                  isTextMode && styles.scanBtnTextDark,
                ]}
              >
                Scanning...
              </Text>
            </View>
          ) : (
            <View style={styles.scanBtnContent}>
              <Ionicons
                name={isTextMode ? "text" : "scan"}
                size={20}
                color={isTextMode ? "#0F172A" : "#FFFFFF"}
              />
              <Text
                style={[
                  styles.scanBtnText,
                  isTextMode && styles.scanBtnTextDark,
                ]}
              >
                {scanLabel}
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Continuous Awareness Mode Controls */}
        {awarenessStatus === "INACTIVE" && onStartAwareness && (
          <TouchableOpacity
            style={[
              styles.awarenessStartBtn,
              isAwarenessDisabled && styles.buttonDisabled,
            ]}
            onPress={onStartAwareness}
            disabled={isAwarenessDisabled}
            activeOpacity={0.82}
            accessibilityRole="button"
            accessibilityLabel="Start continuous Awareness Mode"
            accessibilityHint="Continuously monitors your surroundings and announces new or moved objects"
          >
            <Ionicons name="radio-outline" size={19} color="#34D399" />
            <Text style={styles.awarenessStartText}>Awareness</Text>
          </TouchableOpacity>
        )}

        {awarenessStatus === "ACTIVE" && (
          <View style={styles.awarenessSplitGroup}>
            {onPauseAwareness && (
              <TouchableOpacity
                style={styles.pauseBtn}
                onPress={onPauseAwareness}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Pause Awareness"
              >
                <Ionicons name="pause" size={18} color="#FDE68A" />
                <Text style={styles.pauseBtnText}>Pause</Text>
              </TouchableOpacity>
            )}
            {onStopAwareness && (
              <TouchableOpacity
                style={styles.stopBtn}
                onPress={onStopAwareness}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Stop Awareness"
              >
                <Ionicons name="stop" size={18} color="#FECACA" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {awarenessStatus === "PAUSED" && (
          <View style={styles.awarenessSplitGroup}>
            {onResumeAwareness && (
              <TouchableOpacity
                style={styles.resumeBtn}
                onPress={onResumeAwareness}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Resume Awareness"
              >
                <Ionicons name="play" size={18} color="#A7F3D0" />
                <Text style={styles.resumeBtnText}>Resume</Text>
              </TouchableOpacity>
            )}
            {onStopAwareness && (
              <TouchableOpacity
                style={styles.stopBtn}
                onPress={onStopAwareness}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Stop Awareness"
              >
                <Ionicons name="stop" size={18} color="#FECACA" />
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>

      {/* Subtle Gesture Quick-Tip */}
      <Text style={styles.gestureFooterHint} numberOfLines={1}>
        Double-tap screen: Scan • 2-finger tap: Mode • Hold: Awareness
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  dockContainer: {
    backgroundColor: "rgba(8, 13, 26, 0.94)",
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.18)",
    paddingTop: 12,
    paddingHorizontal: 14,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    elevation: 18,
  },
  modeSwitcher: {
    flexDirection: "row",
    backgroundColor: "rgba(15, 23, 42, 0.95)",
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.16)",
  },
  modeSegment: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  modeSegmentObjectsActive: {
    backgroundColor: "#0284C7",
  },
  modeSegmentTextActiveBg: {
    backgroundColor: "#FBBF24",
  },
  modeSegmentText: {
    color: "#94A3B8",
    fontSize: 13,
    fontWeight: "700",
  },
  modeSegmentTextActive: {
    color: "#FFFFFF",
  },
  modeSegmentTextModeActive: {
    color: "#0F172A",
    fontWeight: "800",
  },
  actionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  scanButton: {
    flex: 1.25,
    minHeight: 52,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  scanButtonObjectMode: {
    backgroundColor: "#0EA5E9",
  },
  scanButtonTextMode: {
    backgroundColor: "#FBBF24",
  },
  scanBtnContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  scanBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  scanBtnTextDark: {
    color: "#0F172A",
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  awarenessStartBtn: {
    flex: 1,
    minHeight: 52,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: "rgba(6, 78, 59, 0.85)",
    borderWidth: 1.5,
    borderColor: "#10B981",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  awarenessStartText: {
    color: "#A7F3D0",
    fontSize: 13,
    fontWeight: "800",
    flexShrink: 1,
  },
  awarenessSplitGroup: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    minHeight: 52,
  },
  pauseBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: "rgba(120, 53, 15, 0.88)",
    borderWidth: 1.5,
    borderColor: "#F59E0B",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  pauseBtnText: {
    color: "#FDE68A",
    fontSize: 13,
    fontWeight: "800",
  },
  resumeBtn: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 16,
    backgroundColor: "rgba(6, 78, 59, 0.9)",
    borderWidth: 1.5,
    borderColor: "#10B981",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  resumeBtnText: {
    color: "#A7F3D0",
    fontSize: 13,
    fontWeight: "800",
  },
  stopBtn: {
    width: 46,
    minHeight: 52,
    borderRadius: 16,
    backgroundColor: "rgba(153, 27, 27, 0.9)",
    borderWidth: 1.5,
    borderColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
  },
  gestureFooterHint: {
    color: "#64748B",
    fontSize: 11,
    fontWeight: "600",
    textAlign: "center",
  },
});
