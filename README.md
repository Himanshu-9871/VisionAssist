# VisionAssist — Offline AI Mobility Assistant

> **On-device computer vision, spatial audio awareness, and accessible tactile navigation for the visually impaired.**

VisionAssist is a React Native (Expo) + ONNX Runtime Android application designed to help blind and visually impaired users navigate indoor and outdoor environments **100% offline**, using a custom-trained **56-class YOLO26n** neural network, a **3-zone spatial audio engine**, **dual-engine OCR**, and a **full-screen blind-friendly gesture interface**.

---

## Key Capabilities

### 1. On-Device 56-Class Object & Urban Hazard Detection
* **Custom YOLO26n ONNX Runtime Engine** (`assets/models/yolo26n.onnx`, ~9.5 MB, output shape `[1, 300, 6]` with embedded NMS).
* **50 Everyday COCO Navigation Classes (`0–49`):** `person`, `bicycle`, `car`, `motorcycle`, `bus`, `chair`, `bottle`, `laptop`, `cell phone`, `backpack`, `traffic light`, `stop sign`, etc.
* **6 Critical Road & Accessibility Hazards (`50–55`):**
  * `pothole` (`50`)
  * `speed_breaker` (`51`)
  * `open_drain` (`52`)
  * `manhole` (`53`)
  * `stairs` (`54`)
  * `electric_pole` (`55`)
* **Calibrated Thresholds:** `0.25` for `stairs` and everyday objects; `0.15` for urban road hazards to maximize safety recall without indoor false alarms.

### 2. Spatial Awareness & Cognitive-Load Audio Engine
* Maps every detected bounding box into **`LEFT`**, **`CENTER`**, or **`RIGHT`** lateral regions.
* Consolidates repeated objects naturally (e.g., *"2 chairs in the center"*) and prioritizes hazards with immediate warnings (*"Caution: stairs in the center."*).
* Guards against TTS overlap and skips redundant announcements when objects remain stationary.

### 3. Hands-Free Continuous Awareness Mode
* Runs an autonomous **2.5-second** capture, detection, and IoU scene-comparison loop while carried in hand or worn in a neck/chest mount.
* Speaks **only** when new obstacles appear or tracked objects move significantly across spatial zones.

### 4. Dual-Engine Printed Text Reader (OCR)
* Uses native on-device **Google ML Kit Text Recognition** first, with automatic image optimization (1600px downscaling), artifact noise filtering, and natural sentence formatting for TTS playback.

### 5. Accessible Full-Screen Gesture Canvas & Haptics
Designed so visually impaired users never have to aim for tiny touch targets:

| Gesture | Action | Feedback |
| :--- | :--- | :--- |
| **Double-Tap Anywhere** | Single-shot object scan / OCR text read | Light tactile pulse + spoken description |
| **Two-Finger Tap** | Toggle **Obstacle Detection** ↔ **Text Reader** | Crisp click haptic + mode announcement |
| **Press & Hold (900ms)** | Start / Pause **Continuous Awareness Mode** | Heavy toggle pulse + status announcement |
| **Swipe Down (↓)** | Immediately silence ongoing speech | Soft confirmation tick |
| **Swipe Up (↑)** | Replay last spoken announcement | Notification pulse |
| **Two-Finger Double-Tap** | Speak complete audio gesture guide | Triple success vibration |

---

## Repository Structure

```text
VisionAssist/
├── app/                              # Expo Router entry & HomeScreen coordinator
│   ├── _layout.tsx                   # GestureHandlerRootView & SafeAreaProvider root
│   └── index.tsx                     # App state, gestures, TTS, awareness, & OCR loop
├── assets/
│   ├── models/                       # Bundled ONNX Runtime models (yolo26n.onnx, mul_1.onnx)
│   ├── images/                       # App icons & splash assets
│   └── test/                         # Regression test photo
├── src/
│   ├── services/
│   │   ├── awareness/                # IoU scene tracker, announcement engine, lifecycle controller
│   │   ├── camera/                   # Camera service, single-shot pipeline, HUD & UI components
│   │   ├── gestures/                 # Full-screen RNGH detector, dispatcher, & unit tests
│   │   ├── objectDetection/          # Letterbox preprocessing, 56-class map, ONNX inference
│   │   ├── onnx/                     # On-device ONNX Runtime startup verification
│   │   ├── ocr/                      # ML Kit text recognition, noise filtering, formatting
│   │   ├── spatialAwareness/         # Lateral zone classifier & spoken phrasing generator
│   │   └── tts/                      # Speech synthesis wrapper with collision guards
│   ├── shared/                       # Shared domain types & constants
│   └── utils/                        # Grammar pluralization & tactile haptic patterns
├── ml/                               # Custom dataset validation, merging, training & ONNX export
│   ├── README.md
│   └── scripts/
│       ├── validate_dataset.py       # Gatekeeper rejecting polygons/corrupt labels before merge
│       ├── merge_datasets.py         # Clean 56-class bounding-box dataset merger
│       ├── train.py                  # YOLO26n transfer learning script
│       └── export_onnx.py            # Mobile ONNX exporter (opset 17, nms=True, conf=0.10)
├── docs/                             # Engineering architecture & module deep-dives
├── run-tests.ts                      # Headless Node.js test runner (145 unit tests)
└── package.json
```

---

## Getting Started

### Prerequisites
* Node.js `>= 18`
* Android Studio / Android SDK (for local native builds)
* Python `3.10+` with `ultralytics`, `onnx`, `onnxslim` (only if retraining custom models in `ml/`)

### Install & Verify Locally

```bash
# 1. Install JavaScript dependencies
npm install

# 2. Run TypeScript type check
npm run typecheck

# 3. Run all 145 unit tests
npm test
```

### Run & Build on Android

```bash
# Run in development client on a connected Android device
npx expo run:android

# Build a standalone offline Release APK
cd android && ./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

---

## Documentation

* [Engineering Report](docs/ENGINEERING_REPORT.md)
* [Camera & YOLO Integration](docs/CAMERA_YOLO_INTEGRATION.md)
* [Blind-Friendly Gesture System](docs/GESTURE_SYSTEM_EXPLANATION.md)
* [OCR Module Architecture](docs/OCR_MODULE_EXPLANATION.md)
* [Performance Optimization](docs/PERFORMANCE_OPTIMIZATION.md)
* [Custom Model Training Pipeline](ml/README.md)
