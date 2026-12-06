import { CameraView as ExpoCameraView, useCameraPermissions } from "expo-camera";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { captureFrame } from "./cameraService";
import { verifyOnnxRuntime, type OnnxVerificationResult } from "../onnx";
import type { Frame } from "../../shared/types";
import type { Detection } from "../objectDetection";
import { isHazard } from "../objectDetection/cocoClasses";
import type { AwarenessStatus } from "../awareness";
import { BlindGestureOverlay, type GestureCallbacks } from "../gestures";
import {
  CameraPermissionView,
  AwarenessStatusBadge,
  OnnxDiagnosticsCard,
  AwarenessSummaryCard,
  SpeechControlCard,
  AwarenessActionControls,
  SpatialViewfinderHUD,
  GestureGuideModal,
} from "./components";

export interface CameraPreviewHandle {
  capture: () => Promise<Frame>;
  isReady: () => boolean;
  triggerScan: () => Promise<void>;
}

export interface CameraPreviewProps {
  onDetect?: (
    imageUri: string,
    width?: number,
    height?: number
  ) => Promise<void> | void;
  isDetecting?: boolean;
  buttonTitle?: string;
  descriptionText?: string | null;
  statusText?: string | null;
  onStopSpeech?: () => void;
  onReplaySpeech?: () => void;
  isSpeaking?: boolean;

  // Vision Mode (Objects vs Text OCR)
  visionMode?: "OBJECTS" | "TEXT";
  onToggleVisionMode?: () => void;

  // Single-shot visual detections
  singleShotDetections?: Detection[];

  // Optional full-screen blind gesture callbacks layered on the viewfinder
  gestureHandlers?: GestureCallbacks;
  onSpeakGestureGuide?: () => void;

  // Automatic Awareness Mode Integration
  awarenessStatus?: AwarenessStatus;
  onStartAwareness?: () => void;
  onPauseAwareness?: () => void;
  onResumeAwareness?: () => void;
  onStopAwareness?: () => void;
  isAwarenessProcessing?: boolean;
  lastAnnouncementText?: string | null;
  latestDetections?: Detection[];
  trackedObjectsCount?: number;
  awarenessError?: string | null;
  captureIntervalMs?: number;
}

const CameraPreview = forwardRef<CameraPreviewHandle, CameraPreviewProps>(
  (
    {
      visionMode = "OBJECTS",
      onToggleVisionMode,
      onDetect,
      isDetecting = false,
      buttonTitle = "Scan Scene",
      descriptionText = null,
      statusText = null,
      onStopSpeech,
      onReplaySpeech,
      isSpeaking = false,
      singleShotDetections = [],
      gestureHandlers,
      onSpeakGestureGuide,
      awarenessStatus = "INACTIVE",
      onStartAwareness,
      onPauseAwareness,
      onResumeAwareness,
      onStopAwareness,
      isAwarenessProcessing = false,
      lastAnnouncementText = null,
      latestDetections = [],
      awarenessError = null,
      captureIntervalMs = 2500,
    },
    ref
  ) => {
    const insets = useSafeAreaInsets();
    const [permission, requestPermission] = useCameraPermissions();
    const [cameraReady, setCameraReady] = useState(false);
    const [onnxResult, setOnnxResult] =
      useState<OnnxVerificationResult | null>(null);
    const [onnxLoading, setOnnxLoading] = useState(false);
    const [showOnnxDetails, setShowOnnxDetails] = useState(false);
    const [showGestureGuide, setShowGestureGuide] = useState(false);
    const [topStackHeight, setTopStackHeight] = useState(64);
    const [bottomStackHeight, setBottomStackHeight] = useState(184);
    const [lastFrameDimensions, setLastFrameDimensions] = useState<{
      width: number;
      height: number;
    } | null>(null);

    const cameraRef = useRef<ExpoCameraView>(null);

    const runOnnxVerification = useCallback(async () => {
      setOnnxLoading(true);
      try {
        const result = await verifyOnnxRuntime();
        setOnnxResult(result);
        console.log("[ONNX Verification]", result);
      } catch (err) {
        console.error("[ONNX Verification Exception]", err);
      } finally {
        setOnnxLoading(false);
      }
    }, []);

    useEffect(() => {
      runOnnxVerification();
    }, [runOnnxVerification]);

    const handleSingleShotDetect = async () => {
      if (!cameraRef.current || !cameraReady || isDetecting) {
        if (!cameraReady) {
          console.warn("[Camera] Camera is not ready yet.");
        }
        return;
      }

      try {
        const frame = await captureFrame(cameraRef.current);
        setLastFrameDimensions({ width: frame.width, height: frame.height });
        console.log(
          `[Camera] Frame captured silently: ${frame.uri} (${frame.width}x${frame.height})`
        );

        if (onDetect) {
          await onDetect(frame.uri, frame.width, frame.height);
        }
      } catch (error) {
        console.error("[Camera] Capture failed:", error);
      }
    };

    useImperativeHandle(ref, () => ({
      capture: async () => {
        if (!cameraRef.current) {
          throw new Error("Camera is not mounted.");
        }
        const frame = await captureFrame(cameraRef.current);
        setLastFrameDimensions({ width: frame.width, height: frame.height });
        return frame;
      },
      isReady: () => cameraReady,
      triggerScan: async () => {
        await handleSingleShotDetect();
      },
    }));

    if (!permission || !permission.granted) {
      return (
        <CameraPermissionView
          permission={permission}
          onRequestPermission={requestPermission}
        />
      );
    }

    const activeDetections =
      visionMode === "TEXT"
        ? []
        : awarenessStatus === "ACTIVE" || latestDetections.length > 0
        ? latestDetections
        : singleShotDetections;

    const hasHazards = activeDetections.some((d) => isHazard(d.className));
    const topBarMargin = Math.max(12, insets.top + 6);

    const handleTopStackLayout = (event: LayoutChangeEvent) => {
      const next = Math.round(event.nativeEvent.layout.height);
      if (Math.abs(next - topStackHeight) > 2) {
        setTopStackHeight(next);
      }
    };

    const handleBottomStackLayout = (event: LayoutChangeEvent) => {
      const next = Math.round(event.nativeEvent.layout.height);
      if (Math.abs(next - bottomStackHeight) > 2) {
        setBottomStackHeight(next);
      }
    };

    const viewfinderContent = (
      <View style={styles.viewfinderWrapper}>
        <ExpoCameraView
          ref={cameraRef}
          style={styles.camera}
          facing="back"
          animateShutter={false}
          onCameraReady={() => setCameraReady(true)}
        />

        <SpatialViewfinderHUD
          visionMode={visionMode}
          awarenessStatus={awarenessStatus}
          isScanning={isDetecting || isAwarenessProcessing}
          detections={activeDetections}
          frameDimensions={lastFrameDimensions}
          topOffset={topBarMargin + topStackHeight + 8}
          bottomOffset={bottomStackHeight + 12}
        />
      </View>
    );

    return (
      <View style={styles.container}>
        {/* Full-screen blind gesture surface wraps viewfinder underneath interactive controls */}
        {gestureHandlers ? (
          <BlindGestureOverlay
            showVisualHints={false}
            currentMode={visionMode}
            awarenessActive={awarenessStatus === "ACTIVE"}
            onDoubleTap={gestureHandlers.onDoubleTap}
            onTwoFingerTap={gestureHandlers.onTwoFingerTap}
            onTwoFingerDoubleTap={gestureHandlers.onTwoFingerDoubleTap}
            onLongPress={gestureHandlers.onLongPress}
            onSwipeDown={gestureHandlers.onSwipeDown}
            onSwipeUp={gestureHandlers.onSwipeUp}
          >
            {viewfinderContent}
          </BlindGestureOverlay>
        ) : (
          viewfinderContent
        )}

        {/* Non-overlapping Top Flex Stack: Status Bar + Diagnostics / Detection Chips */}
        <View
          pointerEvents="box-none"
          onLayout={handleTopStackLayout}
          style={[styles.topStack, { top: topBarMargin }]}
        >
          <AwarenessStatusBadge
            status={awarenessStatus}
            isProcessing={isAwarenessProcessing}
            isOnnxVerified={Boolean(onnxResult?.success)}
            onToggleOnnx={() => setShowOnnxDetails((prev) => !prev)}
            hasHazards={hasHazards}
            onOpenHelp={() => setShowGestureGuide(true)}
          />

          <OnnxDiagnosticsCard
            visible={showOnnxDetails}
            result={onnxResult}
            isLoading={onnxLoading}
            onRunTest={runOnnxVerification}
            onClose={() => setShowOnnxDetails(false)}
          />

          <AwarenessSummaryCard
            status={awarenessStatus}
            error={awarenessError}
            lastAnnouncementText={lastAnnouncementText}
            latestDetections={activeDetections}
            isProcessing={isAwarenessProcessing}
            captureIntervalMs={captureIntervalMs}
          />
        </View>

        {/* Non-overlapping Bottom Flex Stack: Spoken Caption Card + Control Dock */}
        <View
          pointerEvents="box-none"
          onLayout={handleBottomStackLayout}
          style={styles.bottomStack}
        >
          <SpeechControlCard
            descriptionText={descriptionText}
            statusText={statusText}
            isDetecting={isDetecting}
            isSpeaking={isSpeaking}
            hasHazards={hasHazards}
            onStopSpeech={onStopSpeech}
            onReplaySpeech={onReplaySpeech}
          />

          <AwarenessActionControls
            awarenessStatus={awarenessStatus}
            isDetecting={isDetecting}
            cameraReady={cameraReady}
            buttonTitle={buttonTitle}
            visionMode={visionMode}
            onToggleVisionMode={onToggleVisionMode}
            onStartAwareness={onStartAwareness}
            onPauseAwareness={onPauseAwareness}
            onResumeAwareness={onResumeAwareness}
            onStopAwareness={onStopAwareness}
            onDetect={handleSingleShotDetect}
          />
        </View>

        {/* Accessible Gesture Guide Sheet */}
        <GestureGuideModal
          visible={showGestureGuide}
          onClose={() => setShowGestureGuide(false)}
          onSpeakGuide={() => onSpeakGestureGuide?.()}
        />
      </View>
    );
  }
);

CameraPreview.displayName = "CameraPreview";

export default CameraPreview;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050811",
  },
  viewfinderWrapper: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  topStack: {
    position: "absolute",
    left: 14,
    right: 14,
    gap: 8,
    zIndex: 20,
  },
  bottomStack: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    gap: 10,
    zIndex: 20,
  },
});
