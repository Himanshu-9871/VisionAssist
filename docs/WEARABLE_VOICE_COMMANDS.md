# VisionAssist — Wearable Voice Command System (Hands-Free Mode Switching)

This document explains the architecture, design rationale, and implementation of the **Wearable Voice Command System** built for `VisionAssist`.

---

## 1. Why Hands-Free Voice Control? (The Wearable Neck-Mount Concept)

In real-world assistive mobility:
- A visually impaired user typically mounts their smartphone facing forward in a **chest harness or flexible neck mount**.
- Their hands are actively engaged holding a **white mobility cane**, holding a guide dog harness, or navigating physical obstacles.
- **Why Touch Buttons & Gestures Fail Here:** Reaching up to press buttons or swipe a phone dangling around the neck is inconvenient, unstable, and distracts the user from walking.
- **The Solution:** A **continuous hands-free voice command system** utilizing two distinct operational keywords:
  1. **`"start listening"`** — Wakes up active command listening.
  2. **`"stop listening"`** — Deactivates active command listening and returns to standby.

---

## 2. Two-State Wake-Word & Command Architecture

```mermaid
stateDiagram-v2
    [*] --> Standby: App Launches
    
    state "👂 Standby (Listening for Wake-Word)" as Standby {
        [*] --> Waiting
        Waiting --> Waiting: Ambient noise & talk (Ignored)
    }

    Standby --> Active: User says "Start Listening"
    
    state "🎙️ Active Command Mode" as Active {
        [*] --> CommandListening
        CommandListening --> ModeSwitch: "Obstacle detection mode" / "Text reader mode"
        CommandListening --> AwarenessCtrl: "Start awareness" / "Pause awareness"
        CommandListening --> ScanCtrl: "Scan" / "What is this"
        ModeSwitch --> CommandListening: Voice Confirmation Spoken
        AwarenessCtrl --> CommandListening: Voice Confirmation Spoken
    }

    Active --> Standby: User says "Stop Listening" (or 10s Inactivity Timeout)
```

---

## 3. Directory Structure

The voice command system is isolated in [`VisionAssist/src/services/voiceCommands/`](file:///d:/BlindVision/VisionAssist/src/services/voiceCommands/):

```
VisionAssist/src/services/voiceCommands/
├── types.ts                     # Intent types, result interfaces, callback contracts
├── commandParser.ts             # Natural language parser, regex matchers & text normalizer
├── voiceCommandService.ts       # Command executor with error handling and logging
├── useWearableVoiceCommands.ts  # Continuous background SpeechRecognizer hook
├── VoiceCommandBar.tsx          # Glassmorphic top HUD banner with live speech feedback
├── index.ts                     # Clean public barrel exports
└── __tests__/
    └── commandParser.test.ts    # 30 automated unit tests
```

---

## 4. Supported Voice Commands & Actions

| State | Spoken Voice Phrase | Action Performed | Spoken Audio Feedback |
| :--- | :--- | :--- | :--- |
| **Standby** | *"Start listening"*, *"Vision start listening"* | Activates Command Listening | *"Listening. Say obstacle detection mode, text reader mode, or start awareness."* |
| **Active** | *"Stop listening"*, *"Exit listening"* | Deactivates Command Mode | *"Stopped listening."* (Returns to Standby) |
| **Active** | *"Obstacle detection mode"*, *"Obstacle mode"*, *"Obstacles"* | Switches to YOLO Hazard & Obstacle Detection | *"Obstacle detection mode activated."* |
| **Active** | *"Text reader mode"*, *"Text mode"*, *"Read text"*, *"OCR"* | Switches to Printed Text OCR Reader | *"Text reader mode activated."* |
| **Active** | *"Start awareness"*, *"Continuous mode"* | Starts continuous real-time spatial awareness | *"Awareness mode started."* |
| **Active** | *"Pause awareness"*, *"Stop awareness"* | Pauses real-time awareness monitoring | *"Awareness paused."* |
| **Active** | *"Scan"*, *"What is this"*, *"Take picture"* | Triggers immediate single-shot camera scan | Speaks detected objects or read text |
| **Active** | *"Stop"*, *"Silence"*, *"Be quiet"* | Immediately halts active TTS speech | Halts speech immediately |
| **Active** | *"Help"*, *"Commands"* | Plays spoken guide of all commands | Full audio guide |

---

## 5. Technical Implementation Details

### A. Real-Time Hardware Speech Recognition (`expo-speech-recognition`)
- Installed `expo-speech-recognition` and registered it in `app.json` with `android.permission.RECORD_AUDIO`.
- Continuously listens via Android's `SpeechRecognizer` native service.
- When an Android recognition session ends, [`useWearableVoiceCommands.ts`](file:///d:/BlindVision/VisionAssist/src/services/voiceCommands/useWearableVoiceCommands.ts) automatically restarts the listener in 300ms, maintaining a continuous listening loop without requiring the user to press any button.

### B. Self-Speech Echo Prevention
- Before processing any speech transcript, the hook checks `isSpeakingCheck()`.
- If the phone's Text-To-Speech (TTS) engine is currently speaking, the input is discarded so the phone never accidentally triggers commands based on its own voice!

### C. Inactivity Timeout Guard
- When in `ACTIVE_LISTENING` mode, a 10-second safety timer is maintained.
- If the user doesn't issue a command within 10 seconds, the app automatically and safely returns to `WAITING_FOR_WAKEWORD` mode so normal room conversation is not misinterpreted as commands.

---

## 6. Verification & Test Suite

The voice command system is backed by **30 automated unit tests** in [`VisionAssist/src/services/voiceCommands/__tests__/commandParser.test.ts`](file:///d:/BlindVision/VisionAssist/src/services/voiceCommands/__tests__/commandParser.test.ts):
- Wake-word keyword verification (`"start listening"`).
- Sleep-word keyword verification (`"stop listening"`).
- Intent classification for `"obstacle detection mode"` and `"text reader mode"`.
- Continuous awareness start/pause intents.
- Dispatching verification with async callbacks.

**All 30 voice tests pass with 0 failures** in `run-tests.ts` (Total project test suite: **157 PASSED, 0 FAILED**).
