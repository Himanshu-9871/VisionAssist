import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { OnnxVerificationResult } from "../../onnx";

interface OnnxDiagnosticsCardProps {
  visible: boolean;
  result: OnnxVerificationResult | null;
  isLoading: boolean;
  onRunTest: () => void;
  onClose?: () => void;
}

/**
 * Diagnostics HUD presenting ONNX Runtime initialization, model status, and inference latency.
 */
export const OnnxDiagnosticsCard: React.FC<OnnxDiagnosticsCardProps> = ({
  visible,
  result,
  isLoading,
  onRunTest,
  onClose,
}) => {
  if (!visible) return null;

  return (
    <View style={styles.onnxCard}>
      <View style={styles.onnxHeader}>
        <View style={styles.titleRow}>
          <Ionicons name="hardware-chip-outline" size={18} color="#38BDF8" />
          <Text style={styles.onnxTitle}>On-Device AI Diagnostics</Text>
        </View>

        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.onnxButton}
            onPress={onRunTest}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel="Run ONNX runtime test"
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.onnxButtonText}>Run Test</Text>
            )}
          </TouchableOpacity>

          {onClose && (
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close diagnostics"
            >
              <Ionicons name="close" size={18} color="#CBD5E1" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {result && (
        <View style={styles.onnxDetails}>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.badge,
                result.success ? styles.badgeSuccess : styles.badgeError,
              ]}
            >
              <Text style={styles.badgeText}>
                {result.success ? "ONNX VERIFIED" : "FAILED"}
              </Text>
            </View>
            {result.success && (
              <Text style={styles.latencyText}>{result.latencyMs} ms</Text>
            )}
          </View>

          {result.success ? (
            <>
              <Text style={styles.onnxText}>
                Vision Model:{" "}
                <Text style={styles.boldText}>YOLO26n (56 classes)</Text>
              </Text>
              <Text style={styles.onnxText}>
                Smoke Check:{" "}
                <Text style={styles.boldText}>mul_1.onnx (Y = X * W)</Text>
              </Text>
              <Text style={styles.onnxSubtext}>
                In: [{result.input.join(", ")}] → Out: [{result.output.join(", ")}]
              </Text>
            </>
          ) : (
            <Text style={styles.errorText}>
              Error: {result.error ?? "Unknown error"}
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  onnxCard: {
    backgroundColor: "rgba(15, 23, 42, 0.96)",
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "rgba(56, 189, 248, 0.35)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 15,
  },
  onnxHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  onnxTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "800",
  },
  headerButtons: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  onnxButton: {
    backgroundColor: "#0284C7",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    minWidth: 76,
    alignItems: "center",
  },
  onnxButtonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  onnxDetails: {
    marginTop: 12,
    gap: 4,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeSuccess: {
    backgroundColor: "#059669",
  },
  badgeError: {
    backgroundColor: "#DC2626",
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  latencyText: {
    color: "#34D399",
    fontSize: 12,
    fontWeight: "700",
  },
  onnxText: {
    color: "#CBD5E1",
    fontSize: 13,
  },
  boldText: {
    fontWeight: "700",
    color: "#F8FAFC",
  },
  onnxSubtext: {
    color: "#94A3B8",
    fontSize: 11,
    fontFamily: "monospace",
    marginTop: 2,
  },
  errorText: {
    color: "#FCA5A5",
    fontSize: 12,
  },
});
