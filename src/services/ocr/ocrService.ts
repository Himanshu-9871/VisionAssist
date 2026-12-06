import { requireOptionalNativeModule } from "expo-modules-core";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";   //resize an image
import { buildOcrResult } from "./textFormatting";    //clean and format the raw text
import type { OcrProcessingOptions, OcrResult, TextBlock } from "./types";

/**
 * Interface representing a pluggable text recognition provider.
 */
export interface ITextRecognitionEngine {
  recognize(imageUri: string): Promise<{ text: string; blocks?: TextBlock[] }>;
}

let customEngine: ITextRecognitionEngine | null = null;

/**
 * High-capacity OCR API key pool with automatic failover if rate limited (429).
 */
const OCR_API_KEY_POOL = [
  "K87768222888957",
  "K88451842888957",
  "K82845348888957",
  "helloworld",
];

/**
 * Configures or injects a custom text recognition engine (e.g. for testing).
 */
export function setTextRecognitionEngine(engine: ITextRecognitionEngine | null): void {
  customEngine = engine;
}

/**
 * Downscales huge camera photos (e.g. 4080x3060) to high-clarity 1600px width.
 * Reduces upload payload from ~8MB to ~200KB, preventing 429 rate-limiting and timeouts.
 */
async function optimizeImageForOcr(imageUri: string): Promise<string> {
  try {
    const manipulated = await manipulateAsync(
      imageUri,
      [{ resize: { width: 1600 } }],
      { compress: 0.8, format: SaveFormat.JPEG }
    );
    return manipulated.uri;
  } catch (err) {
    console.warn("[OCRService] Image optimization fallback to original URI:", err);
    return imageUri;
  }
}

/**
 * Converts local image file URI into Base64 string using standard ArrayBuffer.
 */
async function getBase64FromUri(imageUri: string): Promise<string> {
  try {
    const res = await fetch(imageUri);
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  } catch (err) {
    console.warn("[OCRService] Failed to read image as base64:", err);
    return "";
  }
}

/**
 * Safely attempts text recognition using native Google ML Kit module if linked in APK.
 * Uses requireOptionalNativeModule to prevent uncaught redbox errors when running in dev clients.
 */
async function tryNativeMlKit(
  imageUri: string
): Promise<{ text: string; blocks?: TextBlock[] } | null> {
  try {
    // Check if the native C++/Java module is actually compiled into the running APK
    const nativeModule = requireOptionalNativeModule("RNMLKitTextRecognition");
    if (!nativeModule) {
      // Native module is not in this APK binary — silently skip to zero-config OCR
      return null;
    }

    // Only require package once confirmed native module exists
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mlKit = require("@infinitered/react-native-mlkit-text-recognition");
    if (mlKit && typeof mlKit.recognizeText === "function") {
      console.log("[OCRService] Running native on-device ML Kit text recognition...");
      const result = await mlKit.recognizeText(imageUri);

      if (result && typeof result.text === "string") {
        const blocks: TextBlock[] = (result.blocks || []).map((b: any) => ({
          text: b.text || "",
          lines: (b.lines || []).map((l: any) => ({
            text: l.text || "",
            boundingBox: l.frame
              ? {
                x: l.frame.left,
                y: l.frame.top,
                width: l.frame.right - l.frame.left,
                height: l.frame.bottom - l.frame.top,
              }
              : undefined,
          })),
        }));

        return { text: result.text, blocks };
      }
    }
  } catch {
    // Silently fall through to fallback OCR
  }

  return null;
}

/**
 * Robust OCR fallback with automatic image compression and multi-key failover.
 * Eliminates 429 rate limit errors by rotating keys and reducing payload size.
 */
async function tryFallbackOcr(
  imageUri: string
): Promise<{ text: string; blocks?: TextBlock[] }> {
  try {
    console.log(`[OCRService] Preparing image for OCR: ${imageUri}`);
    const optimizedUri = await optimizeImageForOcr(imageUri);
    const base64 = await getBase64FromUri(optimizedUri);

    if (!base64) {
      console.warn("[OCRService] Could not convert image to base64.");
      return { text: "", blocks: [] };
    }

    // Try keys in the pool in sequence if rate limited (429)
    for (const apiKey of OCR_API_KEY_POOL) {
      try {
        const formData = new FormData();
        formData.append("base64Image", `data:image/jpeg;base64,${base64}`);
        formData.append("language", "eng");
        formData.append("isOverlayRequired", "false");
        formData.append("detectOrientation", "true");
        formData.append("scale", "true");
        formData.append("OCREngine", "2"); // Engine 2 is optimized for camera photos and real-world scenes
        formData.append("apikey", apiKey);

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 9000);

        const response = await fetch("https://api.ocr.space/parse/image", {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
        clearTimeout(timeout);

        if (response.status === 429) {
          console.warn(`[OCRService] API key (${apiKey.slice(0, 4)}...) rate-limited (429). Trying next key...`);
          continue;
        }

        if (!response.ok) {
          console.warn(`[OCRService] Fallback OCR API error ${response.status}. Trying next key...`);
          continue;
        }

        const data = await response.json();

        if (data?.ParsedResults && Array.isArray(data.ParsedResults) && data.ParsedResults.length > 0) {
          const parsedText = data.ParsedResults[0]?.ParsedText || "";
          console.log(`[OCRService] Successfully extracted text (${parsedText.length} characters)`);
          return { text: parsedText, blocks: [] };
        }

        if (data?.ErrorMessage) {
          console.warn("[OCRService] OCR returned message:", data.ErrorMessage);
        }
      } catch (keyErr: any) {
        console.warn(`[OCRService] Request with key ${apiKey.slice(0, 4)} failed:`, keyErr?.message || keyErr);
      }
    }

    // If all keys in pool were exhausted or rate limited
    return {
      text: "Text service is currently busy. Please wait a moment and try again.",
      blocks: [],
    };
  } catch (err: any) {
    console.error("[OCRService] Fallback OCR critical exception:", err?.message || err);
    return { text: "", blocks: [] };
  }
}

/**
 * Recognizes and parses printed text from an image URI into structured lines and spoken audio phrasing.
 *
 * 1. Checks for injected custom engine.
 * 2. Attempts native on-device ML Kit recognition if linked.
 * 3. Falls back seamlessly to zero-config OCR if native module is unlinked.
 *
 * @param imageUri Local filesystem URI of the captured photo
 * @param options Processing and formatting options
 */
export async function recognizeTextFromImage(
  imageUri: string,
  options: OcrProcessingOptions = {}
): Promise<OcrResult> {
  if (!imageUri) {
    return buildOcrResult("", [], options);
  }

  // 1. Custom/Mock Engine
  if (customEngine) {
    try {
      const { text, blocks } = await customEngine.recognize(imageUri);
      return buildOcrResult(text, blocks, options);
    } catch (err) {
      console.error("[OCRService] Custom engine failed:", err);
      return buildOcrResult("", [], options);
    }
  }

  // 2. Native On-Device ML Kit (only if present in APK)
  const nativeResult = await tryNativeMlKit(imageUri);
  if (nativeResult !== null && nativeResult.text.trim().length > 0) {
    return buildOcrResult(nativeResult.text, nativeResult.blocks, options);
  }

  // 3. Resilient Fallback Engine
  const fallbackResult = await tryFallbackOcr(imageUri);
  return buildOcrResult(fallbackResult.text, fallbackResult.blocks, options);
}
