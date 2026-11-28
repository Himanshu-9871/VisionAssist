/**
 * COCO dataset class labels used by the YOLO26n base model.
 * Preserves model-specific classes (e.g. index 4: Fan, index 9: light).
 */
export const COCO_CLASSES: readonly string[] = [
  "person",
  "bicycle",
  "car",
  "motorcycle",
  "Fan",
  "bus",
  "train",
  "truck",
  "boat",
  "light",
  "fire hydrant",
  "stop sign",
  "parking meter",
  "bench",
  "bird",
  "cat",
  "dog",
  "horse",
  "sheep",
  "cow",
  "elephant",
  "bear",
  "zebra",
  "giraffe",
  "backpack",
  "umbrella",
  "handbag",
  "tie",
  "suitcase",
  "frisbee",
  "skis",
  "snowboard",
  "sports ball",
  "kite",
  "baseball bat",
  "baseball glove",
  "skateboard",
  "surfboard",
  "tennis racket",
  "bottle",
  "wine glass",
  "cup",
  "fork",
  "knife",
  "spoon",
  "bowl",
  "banana",
  "apple",
  "sandwich",
  "orange",
  "broccoli",
  "carrot",
  "hot dog",
  "pizza",
  "donut",
  "cake",
  "chair",
  "couch",
  "potted plant",
  "bed",
  "dining table",
  "toilet",
  "tv",
  "laptop",
  "mouse",
  "remote",
  "keyboard",
  "cell phone",
  "microwave",
  "oven",
  "toaster",
  "sink",
  "refrigerator",
  "book",
  "clock",
  "vase",
  "scissors",
  "teddy bear",
  "hair drier",
  "toothbrush",
] as const;

/**
 * Pothole & Road Hazard dataset classes (matches CustomModel/VisionAssistML/dataset/data.yaml).
 */
export const POTHOLE_CLASSES: readonly string[] = [
  "crocodile crack",   // 0
  "longitudinal crack",// 1
  "pothole",           // 2
] as const;

/**
 * Custom Urban Hazard & Accessibility classes (non-COCO classes).
 * Specifically targets obstacles and hazards critical for visually impaired navigation.
 * All standard COCO classes (person, car, dog, etc.) have been separated from this list.
 */
export const HAZARD_CLASSES: readonly string[] = [
  "auto_rickshaw",   // 0
  "pothole",         // 1
  "speed_breaker",   // 2
  "open_drain",      // 3
  "manhole",         // 4
  "stairs",          // 5
  "electric_pole",   // 6
  "road_barrier",    // 7
] as const;

export type ModelClassProfile = "coco" | "pothole" | "hazard";

let activeProfile: ModelClassProfile = "coco";

/**
 * Sets the active class label profile for model inference.
 */
export function setActiveModelProfile(profile: ModelClassProfile): void {
  activeProfile = profile;
}

/**
 * Retrieves the currently active model profile.
 */
export function getActiveModelProfile(): ModelClassProfile {
  return activeProfile;
}

/**
 * Returns the human-readable class name for a given YOLO class ID.
 * Defaults to the active profile (COCO by default for backward compatibility).
 */
export function getClassName(
  classId: number,
  profile: ModelClassProfile = activeProfile
): string {
  let list: readonly string[];
  switch (profile) {
    case "pothole":
      list = POTHOLE_CLASSES;
      break;
    case "hazard":
      list = HAZARD_CLASSES;
      break;
    case "coco":
    default:
      list = COCO_CLASSES;
      break;
  }

  return list[classId] ?? `class_${classId}`;
}

