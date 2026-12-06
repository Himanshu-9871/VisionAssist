# VisionAssist — Custom Model Training & Export Guide

> **Target Audience:** Anyone building or maintaining VisionAssist, with **zero background in Python, Deep Learning, or Machine Learning required**.

---

## 1. The Big Picture — How Does VisionAssist "See"?

Imagine teaching a person who has never seen an Indian road before how to guide someone safely:

1. **Studying (Offline on PC/Cloud):** First, you show them thousands of flashcards (photos of potholes, stairs, speed breakers, auto rickshaws). They study these flashcards repeatedly until they recognize them instantly.
2. **Taking the Exam (Frozen Brain):** Once they master the flashcards, their brain is "frozen" into a fixed book of knowledge.
3. **Guiding in Real Time (Mobile App):** On the phone, they don't study anymore. They just look through the camera lens, recognize obstacles in a split second, and speak out loud to the user: *"Pothole ahead in the center."*

```
┌────────────────────────────────────────────────────────────────────────┐
│ PHASE 1: PREPARATION & TRAINING (Done ONCE on Computer)                │
│                                                                        │
│   Photos & Labels (Flashcards)                                         │
│              ↓                                                         │
│   merge_datasets.py (Organizes all cards into 1 clean deck)            │
│              ↓                                                         │
│   train.py (AI studies the cards for hours and learns shapes)          │
│              ↓                                                         │
│   export_onnx.py (Packs the trained AI into a single portable file)    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │ 'yolo26n.onnx' file
                                    ▼
┌────────────────────────────────────────────────────────────────────────┐
│ PHASE 2: MOBILE RUNTIME (VisionAssist App on Android Phone)            │
│                                                                        │
│   Phone Camera ──> yolo26n.onnx ──> Identifies Objects ──> Phone Speaks│
│                                                                        │
│   * 100% Offline! No Python, no training scripts running on phone.     │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Key Terms Explained in Plain English

| Term | What It Means (Simple Analogy) |
|:---|:---|
| **YOLO** *(You Only Look Once)* | The "AI Brain" architecture. It looks at an image once and instantly detects what objects exist and where their bounding boxes are. |
| **Dataset** | A collection of thousands of photos accompanied by small text files that show where each object is located. |
| **Annotation (`.txt` file)** | The "cheat sheet" for an image. For each photo, a text file lists: `class_number x_center y_center width height`. |
| **Weights (`.pt` file)** | The learned memory of the AI. As it studies, its weights get better and better at guessing correctly. |
| **ONNX (`.onnx` file)** | A universal, ultra-fast file format. It's like converting a draft document into a read-only PDF so any mobile app can run it without needing Python. |
| **Inference** | When the trained model makes a real-time prediction on a new photo. |
| **Epoch** | One complete round of studying through all 5,000+ photos. If training runs for 100 epochs, the AI reviews the entire flashcard deck 100 times. |

---

## 3. Why We Needed Multiple Datasets & The "Label Clash" Problem

### The Problem
You wanted VisionAssist to detect **8 critical street hazards** for visually impaired users:
1. `auto_rickshaw`
2. `pothole`
3. `speed_breaker`
4. `open_drain`
5. `manhole`
6. `stairs`
7. `electric_pole`
8. `road_barrier`

No single public dataset in the world contains all 8 of these specific Indian road hazards in one place. So, we had to download separate specialized datasets from **Roboflow Universe**:
* A dataset for potholes
* A dataset for stairs
* A dataset for manholes
* A dataset for speed bumps, etc.

### The "Label Clash" Disaster (Why you can't just combine them raw)
Computers do not read words like `"pothole"` or `"stairs"`. **They only read numbers starting from 0.**
* In the Pothole dataset: `0 = crack`, `1 = crack`, `2 = pothole`
* In the Stairs dataset: `0 = stairs`
* In the Speed Breaker dataset: `0 = speed bump`

If you put those files together without translating them, the AI gets confused:
> *"Wait, is object #0 a crack, a staircase, or a speed bump?!"*

### The Solution: `merge_datasets.py` (The Universal Translator)
`merge_datasets.py` acts as a translator:
1. It creates one **Master Class List** from `0` to `7`:
   - `0`: auto_rickshaw
   - `1`: pothole
   - `2`: speed_breaker
   - `3`: open_drain
   - `4`: manhole
   - `5`: stairs
   - `6`: electric_pole
   - `7`: road_barrier
2. It opens every single text file from all your datasets and rewrites the numbers so they all agree.
3. It copies all photos into `CustomModel/VisionAssistML/dataset/images/` and all renumbered labels into `CustomModel/VisionAssistML/dataset/labels/`.
4. It writes [data.yaml](file:///d:/BlindVision/CustomModel/VisionAssistML/dataset/data.yaml), which tells YOLO the names of all 8 classes.

---

## 4. Why We Removed Duplicate COCO Classes

Previously, your app had standard **COCO classes** (`person`, `car`, `dog`, `bicycle`, `bus`, `truck`, etc.) mixed into the hazard list.

### Why separating them was critical:
* Standard COCO objects are **everyday objects** (chairs, cups, cars, people).
* Hazard classes are **physical obstacles and safety dangers** (open manholes, broken roads, stairs, auto rickshaws).
* Mixing them made the class list bloated (20+ classes) with duplicates.
* By keeping COCO separate and having an 8-class **`HAZARD_CLASSES`** profile, the model focuses 100% of its learning capacity on detecting street hazards accurately.

---

## 5. The 3 Python Scripts Explained

Inside `CustomModel/VisionAssistML/scripts/`, there are only 3 scripts. Here is what each one does:

```
CustomModel/VisionAssistML/scripts/
├── merge_datasets.py   ─── Step 1: Organizes and renumbers all datasets
├── train.py            ─── Step 2: Trains the AI model
└── export_onnx.py       ─── Step 3: Converts & copies model into the mobile app
```

---

### Script 1: `merge_datasets.py`
* **What it does:** Reads raw downloaded datasets from `sources/` or `D:\DataSets\`, translates their numbers to `0..7`, and puts them neatly into `dataset/` (split into `train`, `val`, and `test`).
* **When to run it:** Run it once after downloading new datasets.
* **Command:**
  ```bash
  python merge_datasets.py
  ```

---

### Script 2: `train.py`
* **What it does:** Starts the AI learning process using **Transfer Learning**:
  1. It takes a pre-trained base model (`yolo26n.pt` or `yolo11n.pt`) which already understands basic visual concepts (lines, curves, lighting).
  2. It shows the AI your 5,700+ hazard images over **100 epochs**.
  3. Every time the AI makes a wrong guess, it adjusts its internal weights to get closer to the real answer.
  4. At the end of each round, it calculates accuracy (Precision & Recall) and saves the best version as `best.pt` inside `training/visionassist_yolo26n/weights/`.
* **When to run it:** Run it once after all datasets are merged.
* **Command:**
  ```bash
  python train.py
  ```

> [!IMPORTANT]
> **GPU vs CPU (Crucial Time Difference):**
> * On a standard computer **CPU**, training 5,700 images across 100 epochs takes **4 to 8+ hours**.
> * On a free **Google Colab GPU (T4)**, the exact same training takes **15 to 20 minutes**.

---

### Script 3: `export_onnx.py`
* **What it does:** Mobile phones cannot run PyTorch training code (`.pt` files). They need a frozen, lightweight **ONNX** model:
  1. Takes the trained `best.pt` file.
  2. Embeds **End-to-End NMS** (`[1, 300, 6]` tensor shape) directly inside the model graph so the phone doesn't have to do complicated math to filter duplicate boxes.
  3. Automatically copies the finished model to:
     ```text
     VisionAssist/assets/models/yolo26n.onnx
     ```
* **When to run it:** Run it once immediately after `train.py` completes.
* **Command:**
  ```bash
  python export_onnx.py
  ```

---

## 6. How VisionAssist Uses the Finished Model

Once `yolo26n.onnx` is copied into `VisionAssist/assets/models/`:

1. **Camera Capture (`cameraService.ts`):**  
   The phone's camera captures a photo when the user taps the screen or during background continuous awareness.
2. **Preprocessing (`imagePreprocessing.ts`):**  
   The photo is resized to `640x640` pixels, converted to standard YOLO gray padding (letterboxing), and normalized.
3. **ONNX Runtime (`objectDetectionService.ts`):**  
   The `yolo26n.onnx` model executes on the phone's processor in ~50-100 milliseconds and outputs up to 300 detected objects.
4. **Class Name Lookup (`cocoClasses.ts`):**  
   The app reads the class ID number:
   - ID `1` becomes `"pothole"`
   - ID `5` becomes `"stairs"`
   - ID `2` becomes `"speed breaker"`
5. **Spatial Positioning (`spatialAwarenessService.ts`):**  
   Determines if the hazard is on the left, in the center, or on the right.
6. **Voice Speech (`ttsService.ts` & `grammar.ts`):**  
   Converts the detection into natural English voice output:
   > *"Pothole in the center. Stairs on the left."*

---

## 7. Complete Step-by-Step Execution Checklist

Follow these steps when you are ready to train and deploy:

### Step 1: Ensure All Datasets Are in Place
Make sure your datasets are placed in `CustomModel/VisionAssistML/sources/`:
- `sources/potholes/` *(or `D:\DataSets\Pothole detection...`)*
- `sources/stairs/`
- `sources/speed_breaker/`
- `sources/open_drain/`
- `sources/manhole/`
- `sources/electric_pole/`
- `sources/auto_rickshaw/` *(download working version with labels)*
- `sources/road_barrier/`

### Step 2: Merge the Datasets
Open PowerShell in the scripts folder:
```powershell
cd D:\BlindVision\CustomModel\VisionAssistML\scripts
python merge_datasets.py
```
*Output will confirm: `Merge Complete! Total active images in dataset: X`*

### Step 3: Train the Model
```powershell
python train.py
```
*(Or zip `dataset/` and run on Google Colab for 15-minute GPU speed)*

### Step 4: Export to ONNX
```powershell
python export_onnx.py
```
*Output will confirm: `[SUCCESS] Deployed to VisionAssist: .../yolo26n.onnx`*

### Step 5: Activate and Run in VisionAssist
1. In `VisionAssist/src/services/objectDetection/cocoClasses.ts`, activate the hazard profile:
   ```typescript
   setActiveModelProfile("hazard");
   ```
2. Clear the Metro cache and launch the app:
   ```powershell
   cd D:\BlindVision\VisionAssist
   npx expo start -c
   ```
   Your app is now running your custom-trained street hazard detector!
