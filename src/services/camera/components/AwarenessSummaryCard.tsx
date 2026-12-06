import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Detection } from "../../objectDetection";
import { isHazard } from "../../objectDetection/cocoClasses";
import type { AwarenessStatus } from "../../awareness";

interface AwarenessSummaryCardProps {
  status: AwarenessStatus;
  error: string | null;
  lastAnnouncementText: string | null;
  latestDetections: Detection[];
  isProcessing: boolean;
  captureIntervalMs: number;
}

function formatLabel(name: string): string {
  return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Compact non-interactive chip strip below the top bar summarizing detected objects,
 * urgent road hazards, and continuous awareness status.
 */
export const AwarenessSummaryCard: React.FC<AwarenessSummaryCardProps> = ({
  status,
  error,
  latestDetections,
  isProcessing,
  captureIntervalMs,
}) => {
  const isVisible =
    status === "ACTIVE" ||
    status === "PAUSED" ||
    Boolean(error) ||
    latestDetections.length > 0;

  if (!isVisible) return null;

  // Group counts per class and sort hazards first
  const grouped = new Map<
    string,
    { label: string; count: number; hazard: boolean; maxConf: number }
  >();
  for (const det of latestDetections) {
    const key = det.className.toLowerCase().trim();
    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
      existing.maxConf = Math.max(existing.maxConf, det.confidence);
    } else {
      grouped.set(key, {
        label: formatLabel(det.className),
        count: 1,
        hazard: isHazard(det.className),
        maxConf: det.confidence,
      });
    }
  }

  const chips = Array.from(grouped.values()).sort((a, b) => {
    if (a.hazard !== b.hazard) return a.hazard ? -1 : 1;
    return b.maxConf - a.maxConf;
  });

  return (
    <View pointerEvents="none" style={styles.container}>
      {error && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={14} color="#FCA5A5" />
          <Text style={styles.errorBannerText}>{error}</Text>
        </View>
      )}

      {chips.length > 0 ? (
        <View style={styles.chipsRow}>
          {chips.slice(0, 5).map((chip) => (
            <View
              key={chip.label}
              style={[
                styles.chip,
                chip.hazard ? styles.chipHazard : styles.chipStandard,
              ]}
            >
              {chip.hazard && (
                <Ionicons name="warning" size={12} color="#FCA5A5" />
              )}
              <Text
                style={[
                  styles.chipText,
                  chip.hazard ? styles.chipTextHazard : styles.chipTextStandard,
                ]}
              >
                {chip.count > 1 ? `${chip.count}× ` : ""}
                {chip.label}
              </Text>
            </View>
          ))}
          {chips.length > 5 && (
            <View style={styles.chipMore}>
              <Text style={styles.chipMoreText}>+{chips.length - 5}</Text>
            </View>
          )}
        </View>
      ) : status === "ACTIVE" ? (
        <View style={styles.monitoringPill}>
          <Text style={styles.monitoringStatusText}>
            {isProcessing
              ? "Analyzing surroundings..."
              : `Monitoring scene every ${(captureIntervalMs / 1000).toFixed(1)}s`}
          </Text>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(127, 29, 29, 0.92)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.5)",
  },
  errorBannerText: {
    color: "#FECACA",
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
  chipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipHazard: {
    backgroundColor: "rgba(153, 27, 27, 0.9)",
    borderColor: "#EF4444",
  },
  chipStandard: {
    backgroundColor: "rgba(15, 23, 42, 0.86)",
    borderColor: "rgba(56, 189, 248, 0.38)",
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
  },
  chipTextHazard: {
    color: "#FEE2E2",
  },
  chipTextStandard: {
    color: "#E0F2FE",
  },
  chipMore: {
    backgroundColor: "rgba(30, 41, 59, 0.88)",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
  },
  chipMoreText: {
    color: "#94A3B8",
    fontSize: 11,
    fontWeight: "700",
  },
  monitoringPill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(15, 23, 42, 0.82)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(16, 185, 129, 0.3)",
  },
  monitoringStatusText: {
    color: "#A7F3D0",
    fontSize: 12,
    fontWeight: "600",
  },
});
