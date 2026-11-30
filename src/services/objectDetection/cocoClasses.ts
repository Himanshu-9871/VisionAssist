/**
 * Class labels for VisionAssist YOLO model (57 classes matching data.yaml).
 * Includes 50 standard everyday navigation objects and 7 critical urban accessibility hazards.
 */
export const COCO_CLASSES: readonly string[] = [
  "person",          // 0
  "bicycle",         // 1
  "car",             // 2
  "motorcycle",      // 3
  "bus",             // 4
  "train",           // 5
  "truck",           // 6
  "boat",            // 7
  "traffic light",   // 8
  "stop sign",       // 9
  "bench",           // 10
  "bird",            // 11
  "cat",             // 12
  "dog",             // 13
  "horse",           // 14
  "sheep",           // 15
  "cow",             // 16
  "elephant",        // 17
  "backpack",        // 18
  "umbrella",        // 19
  "handbag",         // 20
  "tie",             // 21
  "suitcase",        // 22
  "sports ball",     // 23
  "bottle",          // 24
  "wine glass",      // 25
  "cup",             // 26
  "fork",            // 27
  "knife",           // 28
  "spoon",           // 29
  "bowl",            // 30
  "banana",          // 31
  "apple",           // 32
  "sandwich",        // 33
  "orange",          // 34
  "chair",           // 35
  "couch",           // 36
  "bed",             // 37
  "dining table",    // 38
  "toilet",          // 39
  "tv",              // 40
  "laptop",          // 41
  "remote",          // 42
  "keyboard",        // 43
  "cell phone",      // 44
  "microwave",       // 45
  "refrigerator",    // 46
  "book",            // 47
  "clock",           // 48
  "vase",            // 49
  // Urban Accessibility & Road Hazards (50-56)
  "pothole",         // 50
  "speed_breaker",   // 51
  "open_drain",      // 52
  "manhole",         // 53
  "stairs",          // 54
  "electric_pole",   // 55
  "road_barrier",    // 56
] as const;

export const MODEL_CLASSES = COCO_CLASSES;

/**
 * Set of high-priority urban hazard classes that require immediate user caution.
 */
export const HAZARD_CLASSES: ReadonlySet<string> = new Set([
  "pothole",
  "speed_breaker",
  "open_drain",
  "manhole",
  "stairs",
  "electric_pole",
  "road_barrier",
]);

/**
 * Checks if a detected class is an urgent urban navigation hazard.
 */
export function isHazard(className: string): boolean {
  const normalized = className.toLowerCase().trim().replace(/\s+/g, "_");
  return HAZARD_CLASSES.has(normalized);
}

/**
 * Returns the human-readable class name for a given YOLO class ID.
 */
export function getClassName(classId: number): string {
  return COCO_CLASSES[classId] ?? `class_${classId}`;
}
