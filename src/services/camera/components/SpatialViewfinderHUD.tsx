import React, { useEffect, useState } from "react";
import { LayoutChangeEvent, StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import type { Detection } from "../../objectDetection";
import { isHazard } from "../../objectDetection/cocoClasses";
import type { AwarenessStatus } from "../../awareness";

interface SpatialViewfinderHUDProps {
  visionMode: "OBJECTS" | "TEXT";
  awarenessStatus: AwarenessStatus;
  isScanning: boolean;
  detections: Detection[];
  frameDimensions: { width: number; height: number } | null;
  topOffset: number;
  bottomOffset: number;
}

function formatClassLabel(name: string): string {
  return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Non-interactive spatial HUD layered over the live camera preview.
 * Renders spatial LEFT/CENTER/RIGHT zone dividers, corner reticle brackets,
 * an animated scanning beam, and color-coded detection/hazard bounding boxes.
 */
export const SpatialViewfinderHUD: React.FC<SpatialViewfinderHUDProps> = ({
  visionMode,
  awarenessStatus,
  isScanning,
  detections,
  frameDimensions,
  topOffset,
  bottomOffset,
}) => {
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const scanProgress = useSharedValue(0);

  const hasHazards = detections.some((d) => isHazard(d.className));
  // Show subtle sweep animation during explicit single-shot scan; keep Awareness smooth & video-like
  const showScanSweep = isScanning && awarenessStatus !== "ACTIVE";

  useEffect(() => {
    if (showScanSweep) {
      scanProgress.value = 0;
      scanProgress.value = withRepeat(
        withTiming(1, { duration: 1350, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
    } else {
      scanProgress.value = 0;
    }
  }, [showScanSweep, scanProgress]);

  const reticleTop = topOffset;
  const reticleBottom = bottomOffset;
  const reticleHeight = Math.max(180, viewport.height - reticleTop - reticleBottom);

  const scanLineStyle = useAnimatedStyle(() => {
    return {
      transform: [{ translateY: scanProgress.value * (reticleHeight - 4) }],
      opacity: showScanSweep ? 0.95 : 0,
    };
  }, [reticleHeight, showScanSweep]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== viewport.width || height !== viewport.height) {
      setViewport({ width, height });
    }
  };

  // Accent color adapts cleanly to state: Hazard > Awareness Active > Text Mode > Obstacle Mode
  const accentColor = hasHazards
    ? "#EF4444"
    : awarenessStatus === "ACTIVE"
    ? "#10B981"
    : visionMode === "TEXT"
    ? "#FBBF24"
    : "#38BDF8";

  // Map detection boxes from captured frame coordinates into cover-scaled camera viewport coordinates
  const mappedBoxes =
    visionMode === "OBJECTS" &&
    viewport.width > 0 &&
    viewport.height > 0 &&
    frameDimensions &&
    frameDimensions.width > 0 &&
    frameDimensions.height > 0
      ? detections.slice(0, 8).map((det, idx) => {
          const scale = Math.max(
            viewport.width / frameDimensions.width,
            viewport.height / frameDimensions.height
          );
          const renderedWidth = frameDimensions.width * scale;
          const renderedHeight = frameDimensions.height * scale;
          const offsetX = (viewport.width - renderedWidth) / 2;
          const offsetY = (viewport.height - renderedHeight) / 2;

          const rawLeft = det.boundingBox.x * scale + offsetX;
          const rawTop = det.boundingBox.y * scale + offsetY;
          const rawWidth = det.boundingBox.width * scale;
          const rawHeight = det.boundingBox.height * scale;

          const left = Math.max(8, Math.min(viewport.width - 48, rawLeft));
          const top = Math.max(reticleTop + 4, Math.min(viewport.height - reticleBottom - 40, rawTop));
          const width = Math.max(36, Math.min(viewport.width - left - 8, rawWidth));
          const height = Math.max(32, Math.min(viewport.height - reticleBottom - top, rawHeight));

          const hazard = isHazard(det.className);
          return {
            key: `${det.classId}-${idx}-${Math.round(rawLeft)}`,
            label: formatClassLabel(det.className),
            confidence: Math.round(det.confidence * 100),
            hazard,
            left,
            top,
            width,
            height,
          };
        })
      : [];

  return (
    <View
      pointerEvents="none"
      style={styles.overlay}
      onLayout={handleLayout}
    >
      {/* Subtle Spatial Zone Guides for Obstacle Mode */}
      {visionMode === "OBJECTS" && (
        <View
          style={[
            styles.zoneGuidesContainer,
            { top: reticleTop, bottom: reticleBottom },
          ]}
        >
          <View style={[styles.zoneDivider, { left: "33.33%" }]} />
          <View style={[styles.zoneDivider, { left: "66.66%" }]} />

          <View style={styles.zoneLabelsRow}>
            <Text style={styles.zoneLabelText}>LEFT</Text>
            <Text style={styles.zoneLabelText}>CENTER</Text>
            <Text style={styles.zoneLabelText}>RIGHT</Text>
          </View>
        </View>
      )}

      {/* Text Reader Alignment Frame */}
      {visionMode === "TEXT" && (
        <View
          style={[
            styles.textFocusFrame,
            {
              top: reticleTop + 40,
              bottom: reticleBottom + 40,
              borderColor: "rgba(251, 191, 36, 0.35)",
            },
          ]}
        >
          <View style={styles.textGuideBadge}>
            <Text style={styles.textGuideLabel}>ALIGN PRINTED TEXT IN FRAME</Text>
          </View>
        </View>
      )}

      {/* Viewfinder Corner Reticle Brackets */}
      <View
        style={[
          styles.reticleContainer,
          { top: reticleTop, bottom: reticleBottom },
        ]}
      >
        <View
          style={[
            styles.corner,
            styles.cornerTopLeft,
            { borderColor: accentColor },
          ]}
        />
        <View
          style={[
            styles.corner,
            styles.cornerTopRight,
            { borderColor: accentColor },
          ]}
        />
        <View
          style={[
            styles.corner,
            styles.cornerBottomLeft,
            { borderColor: accentColor },
          ]}
        />
        <View
          style={[
            styles.corner,
            styles.cornerBottomRight,
            { borderColor: accentColor },
          ]}
        />

        {/* Animated Scanning Beam (single-shot only so continuous awareness stays calm like live video) */}
        {showScanSweep && (
          <Animated.View
            style={[
              styles.scanBeam,
              {
                backgroundColor: accentColor,
                shadowColor: accentColor,
              },
              scanLineStyle,
            ]}
          />
        )}
      </View>

      {/* Live Detection Bounding Boxes */}
      {mappedBoxes.map((box) => (
        <View
          key={box.key}
          style={[
            styles.boundingBox,
            {
              left: box.left,
              top: box.top,
              width: box.width,
              height: box.height,
              borderColor: box.hazard ? "#EF4444" : "#38BDF8",
              backgroundColor: box.hazard
                ? "rgba(239, 68, 68, 0.14)"
                : "rgba(56, 189, 248, 0.08)",
            },
          ]}
        >
          <View
            style={[
              styles.boxLabelPill,
              { backgroundColor: box.hazard ? "#DC2626" : "#0284C7" },
            ]}
          >
            <Text style={styles.boxLabelText} numberOfLines={1}>
              {box.hazard ? `⚠ ${box.label}` : box.label} {box.confidence}%
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 3,
  },
  zoneGuidesContainer: {
    position: "absolute",
    left: 18,
    right: 18,
  },
  zoneDivider: {
    position: "absolute",
    top: 22,
    bottom: 8,
    width: 1,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
  zoneLabelsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 4,
  },
  zoneLabelText: {
    color: "rgba(226, 232, 240, 0.45)",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.4,
  },
  textFocusFrame: {
    position: "absolute",
    left: 28,
    right: 28,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "flex-start",
    paddingTop: 12,
  },
  textGuideBadge: {
    backgroundColor: "rgba(15, 23, 42, 0.72)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(251, 191, 36, 0.35)",
  },
  textGuideLabel: {
    color: "#FDE68A",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
  },
  reticleContainer: {
    position: "absolute",
    left: 16,
    right: 16,
    overflow: "hidden",
  },
  corner: {
    position: "absolute",
    width: 24,
    height: 24,
    borderWidth: 3,
    borderRadius: 3,
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
  },
  scanBeam: {
    position: "absolute",
    left: 4,
    right: 4,
    height: 3,
    borderRadius: 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
  boundingBox: {
    position: "absolute",
    borderWidth: 2,
    borderRadius: 8,
  },
  boxLabelPill: {
    position: "absolute",
    top: -22,
    left: -2,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    maxWidth: 180,
  },
  boxLabelText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
});
