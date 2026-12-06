import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  CameraPreview,
  executeSingleShotScan,
  type CameraPreviewHandle,
} from "../src/services/camera";
import type { Detection } from "../src/services/objectDetection";
import { speak, stopSpeech, isSpeaking } from "../src/services/tts";
import { useAwarenessMode } from "../src/services/awareness";
import { recognizeTextFromImage } from "../src/services/ocr";
import {
  triggerHazardHaptics,
  triggerScanCompleteHaptics,
  triggerModeSwitchHaptics,
  triggerAwarenessToggleHaptics,
  triggerSpeechSilenceHaptics,
  triggerReplayHaptics,
  triggerHelpGuideHaptics,
} from "../src/utils/haptics";
import { GESTURE_HELP_GUIDE_TEXT } from "../src/services/gestures";

/**
 * Main application coordinator screen.
 *
 * Coordinates:
 * - Camera preview and permissions
 * - Dual Vision Mode (Obstacle & Hazard Detection vs. Printed Text OCR Reader)
 * - Automatic Awareness Mode continuous monitoring
 * - Blind-Friendly Full-Screen Gesture interactions:
 *     1. Double-Tap Anywhere: Single-shot scan (Detect obstacles / Read text)
 *     2. Two-Finger Tap: Toggle mode between Obstacle Detection and Text Reader
 *     3. Press and Hold (0.7s): Start / Pause Continuous Awareness Mode
 *     4. Swipe Down: Immediately silence ongoing speech
 *     5. Swipe Up: Replay last spoken description
 *     6. Two-Finger Double-Tap: Spoken accessibility gesture guide
 * - Voice playback, stopping, and replay
 */
function HomeScreen() {
  const [visionMode, setVisionMode] = useState<"OBJECTS" | "TEXT">("OBJECTS");
  const [isDetecting, setIsDetecting] = useState(false);
  const [descriptionText, setDescriptionText] = useState<string | null>(null);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [speakingActive, setSpeakingActive] = useState(false);
  const [lastScanDetections, setLastScanDetections] = useState<Detection[]>([]);

  const cameraPreviewRef = useRef<CameraPreviewHandle>(null);

  // Automatic Awareness Mode Hook
  const awareness = useAwarenessMode({
    cameraRef: cameraPreviewRef,
  });

  // Announce startup orientation audio for blind accessibility
  useEffect(() => {
    const announceStartup = async () => {
      await speak("Vision Assist ready. Double tap anywhere to scan.");
    };
    announceStartup();
  }, []);

  // Poll speaking status periodically when speech is active to keep UI state synchronized
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;

    if (speakingActive) {
      interval = setInterval(async () => {
        const active = await isSpeaking();
        if (!active) {
          setSpeakingActive(false);
        }
      }, 500);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [speakingActive]);

  /**
   * Switches vision mode between Obstacle Detection and Printed Text OCR Reader.
   */
  const handleToggleVisionMode = async () => {
    const nextMode = visionMode === "OBJECTS" ? "TEXT" : "OBJECTS";
    setVisionMode(nextMode);
    if (nextMode === "TEXT") {
      setLastScanDetections([]);
    }
    await triggerModeSwitchHaptics();

    const announcement =
      nextMode === "TEXT"
        ? "Text reader mode."
        : "Obstacle detection mode.";

    setDescriptionText(announcement);
    await stopSpeech();
    await speak(announcement);
  };

  /**
   * Executes a single-shot capture, routing to either YOLO Object Detection or OCR Text Reader.
   */
  const handleDetectAndDescribe = async (
    imageUri: string,
    width?: number,
    height?: number
  ) => {
    if (isDetecting || awareness.isProcessing) {
      return;
    }

    // Temporarily pause awareness during manual single-shot scan
    if (awareness.status === "ACTIVE") {
      await awareness.pauseAwareness();
    }

    try {
      setIsDetecting(true);

      // Stop any ongoing speech before announcing new detection
      await stopSpeech();
      setSpeakingActive(false);

      if (visionMode === "TEXT") {
        // --- OCR Text Reader Pipeline ---
        setStatusText("Reading text...");
        setLastScanDetections([]);
        const ocrResult = await recognizeTextFromImage(imageUri);
        const spoken = ocrResult.spokenText;

        setDescriptionText(spoken);
        setStatusText(null);
        await triggerScanCompleteHaptics();

        setSpeakingActive(true);
        await speak(spoken, {
          onDone: () => setSpeakingActive(false),
          onStopped: () => setSpeakingActive(false),
          onError: () => setSpeakingActive(false),
        });
      } else {
        // --- YOLO Object & Hazard Detection Pipeline ---
        setStatusText("Detecting objects & hazards...");
        const { description, detections, spatialResult } = await executeSingleShotScan(
          imageUri,
          width,
          height
        );

        setLastScanDetections(detections);
        setDescriptionText(description);
        setStatusText(null);

        // Trigger tactile haptic feedback (urgent warning for hazards, light pulse for standard scan)
        if (spatialResult?.hasHazards) {
          await triggerHazardHaptics();
        } else {
          await triggerScanCompleteHaptics();
        }

        // Announce description through on-device TTS
        setSpeakingActive(true);
        await speak(description, {
          onDone: () => setSpeakingActive(false),
          onStopped: () => setSpeakingActive(false),
          onError: () => setSpeakingActive(false),
        });
      }
    } catch (error) {
      console.error("[HomeScreen] Scan failed:", error);
      const errorMessage =
        visionMode === "TEXT"
          ? "Text recognition failed. Please try again."
          : "Detection failed. Please try again.";
      setDescriptionText(errorMessage);

      await speak(errorMessage, {
        onDone: () => setSpeakingActive(false),
        onStopped: () => setSpeakingActive(false),
      });
    } finally {
      setIsDetecting(false);
      setStatusText(null);
    }
  };

  /**
   * Stops ongoing voice speech immediately.
   */
  const handleStopSpeech = async () => {
    await stopSpeech();
    setSpeakingActive(false);
  };

  /**
   * Replays the current description or awareness announcement text.
   */
  const handleReplaySpeech = async () => {
    const textToReplay = descriptionText || awareness.lastAnnouncement;
    if (!textToReplay) return;

    setSpeakingActive(true);
    await speak(textToReplay, {
      onDone: () => setSpeakingActive(false),
      onStopped: () => setSpeakingActive(false),
      onError: () => setSpeakingActive(false),
    });
  };

  // --- Blind-Friendly Gesture Handlers ---

  /**
   * Double Tap anywhere on screen: Executes single-shot scan.
   */
  const handleDoubleTapScan = async () => {
    if (isDetecting || awareness.isProcessing) return;
    await triggerScanCompleteHaptics();
    await cameraPreviewRef.current?.triggerScan();
  };

  /**
   * Long Press (Hold 700ms) anywhere on screen: Toggles continuous Awareness Mode.
   */
  const handleLongPressAwareness = async () => {
    console.log("[HomeScreen] Long press triggered. Current status:", awareness.status);
    if (awareness.status === "ACTIVE") {
      await awareness.pauseAwareness();
      await triggerAwarenessToggleHaptics(false);
    } else {
      await awareness.startAwareness();
      await triggerAwarenessToggleHaptics(true);
    }
  };

  /**
   * Swipe Down anywhere on screen: Immediately silences ongoing speech.
   */
  const handleSwipeDownSilence = async () => {
    await triggerSpeechSilenceHaptics();
    await handleStopSpeech();
  };

  /**
   * Swipe Up anywhere on screen: Replays last spoken description or announcement.
   */
  const handleSwipeUpReplay = async () => {
    await triggerReplayHaptics();
    await handleReplaySpeech();
  };

  /**
   * Two-Finger Double Tap: Speaks the complete audio accessibility gesture guide.
   */
  const handleTwoFingerHelp = async () => {
    await triggerHelpGuideHaptics();
    await stopSpeech();
    setSpeakingActive(true);
    await speak(GESTURE_HELP_GUIDE_TEXT, {
      onDone: () => setSpeakingActive(false),
      onStopped: () => setSpeakingActive(false),
      onError: () => setSpeakingActive(false),
    });
  };

  return (
    <View style={styles.container}>
      <CameraPreview
        ref={cameraPreviewRef}
        onDetect={handleDetectAndDescribe}
        isDetecting={isDetecting}
        buttonTitle={visionMode === "TEXT" ? "Read Text" : "Scan Scene"}
        descriptionText={descriptionText || awareness.lastAnnouncement}
        statusText={statusText}
        onStopSpeech={handleStopSpeech}
        onReplaySpeech={handleReplaySpeech}
        isSpeaking={speakingActive}
        visionMode={visionMode}
        onToggleVisionMode={handleToggleVisionMode}
        singleShotDetections={lastScanDetections}
        gestureHandlers={{
          onDoubleTap: handleDoubleTapScan,
          onTwoFingerTap: handleToggleVisionMode,
          onTwoFingerDoubleTap: handleTwoFingerHelp,
          onLongPress: handleLongPressAwareness,
          onSwipeDown: handleSwipeDownSilence,
          onSwipeUp: handleSwipeUpReplay,
        }}
        onSpeakGestureGuide={handleTwoFingerHelp}
        // Automatic Awareness Mode Controls & State
        awarenessStatus={awareness.status}
        onStartAwareness={awareness.startAwareness}
        onPauseAwareness={awareness.pauseAwareness}
        onResumeAwareness={awareness.resumeAwareness}
        onStopAwareness={awareness.stopAwareness}
        isAwarenessProcessing={awareness.isProcessing}
        lastAnnouncementText={awareness.lastAnnouncement}
        latestDetections={awareness.latestDetections}
        trackedObjectsCount={awareness.trackedObjects.length}
        awarenessError={awareness.error?.message ?? null}
        captureIntervalMs={awareness.captureIntervalMs}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
});

export default HomeScreen;
