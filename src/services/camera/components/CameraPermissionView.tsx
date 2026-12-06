import React from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { PermissionResponse } from "expo-camera";

interface CameraPermissionViewProps {
  permission: PermissionResponse | null;
  onRequestPermission: () => void;
}

/**
 * Welcoming high-contrast permission state screen when camera access is pending or not yet granted.
 */
export const CameraPermissionView: React.FC<CameraPermissionViewProps> = ({
  permission,
  onRequestPermission,
}) => {
  if (!permission) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text style={styles.checkingText}>Preparing VisionAssist camera...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconRing}>
          <Ionicons name="eye" size={40} color="#38BDF8" />
        </View>

        <Text style={styles.title}>VisionAssist Camera</Text>
        <Text style={styles.description}>
          Camera access is required to detect nearby obstacles, road hazards, and
          printed text aloud. All AI processing runs privately on your device.
        </Text>

        <TouchableOpacity
          style={styles.allowButton}
          onPress={onRequestPermission}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Allow camera access"
          accessibilityHint="Requests permission to use the rear camera for object and text recognition"
        >
          <Ionicons name="camera" size={20} color="#06121E" />
          <Text style={styles.allowButtonText}>Allow Camera Access</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#060B16",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  checkingText: {
    color: "#94A3B8",
    fontSize: 15,
    fontWeight: "600",
    marginTop: 14,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#0F172A",
    borderRadius: 24,
    padding: 26,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "rgba(56, 189, 248, 0.25)",
  },
  iconRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(56, 189, 248, 0.14)",
    borderWidth: 1.5,
    borderColor: "rgba(56, 189, 248, 0.4)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: {
    color: "#F8FAFC",
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 10,
  },
  description: {
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginBottom: 24,
  },
  allowButton: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#38BDF8",
    paddingVertical: 16,
    borderRadius: 16,
  },
  allowButtonText: {
    color: "#06121E",
    fontSize: 16,
    fontWeight: "800",
  },
});
