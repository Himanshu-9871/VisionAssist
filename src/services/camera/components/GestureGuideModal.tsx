import React from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

interface GestureGuideModalProps {
  visible: boolean;
  onClose: () => void;
  onSpeakGuide: () => void;
}

const GESTURE_ITEMS: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  subtitle: string;
}[] = [
  {
    icon: "scan-outline",
    color: "#38BDF8",
    title: "Double-Tap Anywhere",
    subtitle: "Run an instant scan for obstacles or printed text.",
  },
  {
    icon: "swap-horizontal-outline",
    color: "#FBBF24",
    title: "Two-Finger Tap",
    subtitle: "Switch between Obstacle Detection and Text Reader modes.",
  },
  {
    icon: "radio-outline",
    color: "#10B981",
    title: "Press & Hold (1 sec)",
    subtitle: "Start or pause continuous hands-free Awareness Mode.",
  },
  {
    icon: "arrow-down-circle-outline",
    color: "#F87171",
    title: "Swipe Down",
    subtitle: "Silence ongoing voice feedback immediately.",
  },
  {
    icon: "arrow-up-circle-outline",
    color: "#A78BFA",
    title: "Swipe Up",
    subtitle: "Replay the last spoken scene or text announcement.",
  },
  {
    icon: "help-buoy-outline",
    color: "#60A5FA",
    title: "Two-Finger Double-Tap",
    subtitle: "Hear this full accessibility gesture guide spoken aloud.",
  },
];

/**
 * Accessible quick-reference sheet explaining all blind-friendly full-screen gestures
 * and providing a single-tap button to hear the audio guide.
 */
export const GestureGuideModal: React.FC<GestureGuideModalProps> = ({
  visible,
  onClose,
  onSpeakGuide,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIconBadge}>
                <Ionicons name="hand-left-outline" size={20} color="#38BDF8" />
              </View>
              <View>
                <Text style={styles.title}>VisionAssist Gestures</Text>
                <Text style={styles.subtitle}>
                  Works anywhere on the camera screen
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Close gesture guide"
            >
              <Ionicons name="close" size={22} color="#CBD5E1" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {GESTURE_ITEMS.map((item) => (
              <View key={item.title} style={styles.gestureRow}>
                <View
                  style={[
                    styles.gestureIconBox,
                    { borderColor: `${item.color}55`, backgroundColor: `${item.color}18` },
                  ]}
                >
                  <Ionicons name={item.icon} size={22} color={item.color} />
                </View>
                <View style={styles.gestureTextCol}>
                  <Text style={styles.gestureTitle}>{item.title}</Text>
                  <Text style={styles.gestureDesc}>{item.subtitle}</Text>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.speakButton}
              onPress={() => {
                onSpeakGuide();
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel="Read gesture guide aloud"
            >
              <Ionicons name="volume-high" size={20} color="#06121E" />
              <Text style={styles.speakButtonText}>Read Guide Aloud</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.doneButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Done"
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 7, 18, 0.82)",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  sheet: {
    backgroundColor: "#0F172A",
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: "rgba(56, 189, 248, 0.28)",
    padding: 20,
    maxHeight: "82%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  headerIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(56, 189, 248, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: 0.2,
  },
  subtitle: {
    color: "#94A3B8",
    fontSize: 12,
    marginTop: 2,
  },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(30, 41, 59, 0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    gap: 10,
    paddingBottom: 6,
  },
  gestureRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(30, 41, 59, 0.65)",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.12)",
    gap: 12,
  },
  gestureIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  gestureTextCol: {
    flex: 1,
  },
  gestureTitle: {
    color: "#F8FAFC",
    fontSize: 14,
    fontWeight: "700",
  },
  gestureDesc: {
    color: "#CBD5E1",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  speakButton: {
    flex: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#38BDF8",
    paddingVertical: 14,
    borderRadius: 16,
  },
  speakButtonText: {
    color: "#06121E",
    fontSize: 14,
    fontWeight: "800",
  },
  doneButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1E293B",
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.25)",
  },
  doneButtonText: {
    color: "#E2E8F0",
    fontSize: 14,
    fontWeight: "700",
  },
});
