import * as Haptics from "expo-haptics";

/**
 * Triggers an urgent warning vibration pattern for detected road hazards (potholes, open drains, stairs).
 */
export async function triggerHazardHaptics(): Promise<void> {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  } catch {
    // Graceful no-op on platforms without haptic engine (e.g. web/simulators)
  }
}

/**
 * Triggers a crisp tactile pulse indicating a completed camera scan or scan initiation.
 */
export async function triggerScanCompleteHaptics(): Promise<void> {
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // Graceful no-op
  }
}

/**
 * Triggers a distinct double-pulse tactile confirmation when toggling between
 * Obstacle Detection and Printed Text OCR Reader modes.
 */
export async function triggerModeSwitchHaptics(): Promise<void> {
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setTimeout(async () => {
      try {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // Graceful no-op
      }
    }, 120);
  } catch {
    // Graceful no-op
  }
}

/**
 * Triggers a rich tactile confirmation when Continuous Awareness Mode is started or paused.
 */
export async function triggerAwarenessToggleHaptics(active: boolean): Promise<void> {
  try {
    if (active) {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
    }
  } catch {
    // Graceful no-op
  }
}

/**
 * Triggers a subtle tactile tick when the user silences active speech.
 */
export async function triggerSpeechSilenceHaptics(): Promise<void> {
  try {
    await Haptics.selectionAsync();
  } catch {
    // Graceful no-op
  }
}

/**
 * Triggers a light pulse when speech replay is activated.
 */
export async function triggerReplayHaptics(): Promise<void> {
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Graceful no-op
  }
}

/**
 * Triggers an informative notification pulse when the accessibility help guide is invoked.
 */
export async function triggerHelpGuideHaptics(): Promise<void> {
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  } catch {
    // Graceful no-op
  }
}

