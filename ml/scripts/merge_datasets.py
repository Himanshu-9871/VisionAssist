"""
Clean Bounding-Box Dataset Merger for VisionAssistML.

Key safety guarantees:
  1. Preserves all 50 everyday COCO classes (0-49) from sources/coco_cache.
  2. Strictly accepts ONLY valid 5-column YOLO bounding boxes (class xc yc w h)
     with normalized coords in [0, 1] and width/height > 0.
  3. NEVER truncates polygon segmentation coordinates (>5 tokens). If unexpected
     polygons are found, it blocks/warns loudly unless explicitly skipped.
  4. Auto-splits train-only datasets (e.g., coco_cache) into train/val so every
     class has validation coverage.
  5. Supports isolated single-class dataset preparation (--isolated <name>) so
     new datasets (stairs, speed_breaker, etc.) can be trained and verified alone
     before merging into the final model.

Usage:
    python merge_datasets.py                    # Build full unified dataset/
    python merge_datasets.py --isolated stairs  # Build single-class dataset_isolated/stairs/
"""
import argparse
import random
import shutil
import sys
from pathlib import Path

random.seed(42)

BASE_DIR = Path(__file__).resolve().parent.parent
DATASET_DIR = BASE_DIR / "dataset"
ISOLATED_ROOT = BASE_DIR / "dataset_isolated"
SOURCES_DIR = BASE_DIR / "sources"

COCO_50_CLASSES = [
    "person", "bicycle", "car", "motorcycle", "bus",
    "train", "truck", "boat", "traffic light", "stop sign",
    "bench", "bird", "cat", "dog", "horse",
    "sheep", "cow", "elephant", "backpack", "umbrella",
    "handbag", "tie", "suitcase", "sports ball", "bottle",
    "wine glass", "cup", "fork", "knife", "spoon",
    "bowl", "banana", "apple", "sandwich", "orange",
    "chair", "couch", "bed", "dining table", "toilet",
    "tv", "laptop", "remote", "keyboard", "cell phone",
    "microwave", "refrigerator", "book", "clock", "vase",
]

# Full 56-class target ordering matching VisionAssist/src/services/objectDetection/cocoClasses.ts
HAZARD_CLASSES = [
    "pothole",        # 50
    "speed_breaker",  # 51
    "open_drain",     # 52
    "manhole",        # 53
    "stairs",         # 54
    "electric_pole",  # 55
]

MASTER_CLASSES = COCO_50_CLASSES + HAZARD_CLASSES
CLASS_TO_ID = {name: i for i, name in enumerate(MASTER_CLASSES)}

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

# Clean source configurations (update id_map here as new validated datasets are added)
SOURCES_CONFIG = [
    {
        "name": "coco",
        "root": SOURCES_DIR / "coco_cache",
        "id_map": {i: i for i in range(50)},
        "auto_val_ratio": 0.10,
        "skip_polygons": False,
    },
    {
        "name": "pothole",
        "root": SOURCES_DIR / "pothole",
        "fallback_root": Path("D:/DataSets/Pothole detection.v2i.yolo26"),
        "id_map": {
            0: CLASS_TO_ID["pothole"],  # crocodile crack
            1: CLASS_TO_ID["pothole"],  # longitudinal crack
            2: CLASS_TO_ID["pothole"],  # pothole
        },
        "skip_polygons": False,
    },
    {
        "name": "speed_breaker",
        "root": SOURCES_DIR / "speed_breaker",
        "id_map": {0: CLASS_TO_ID["speed_breaker"]},
        "auto_val_ratio": 0.15,
        "skip_polygons": False,
    },
    {
        "name": "open_drain",
        "root": SOURCES_DIR / "open_drain",
        "id_map": {
            1: CLASS_TO_ID["open_drain"],  # drainage overflow-repair-
            3: CLASS_TO_ID["open_drain"],  # open drainage-not overflowing-
            4: CLASS_TO_ID["open_drain"],  # open drainage-overflowing-
            5: CLASS_TO_ID["open_drain"],  # open manhole-not overflowing-
        },
        "skip_polygons": True,  # Safely skips the 4 stray polygon lines out of 265 boxes
    },
    {
        "name": "manhole",
        "root": SOURCES_DIR / "manhole",
        "id_map": {
            0: CLASS_TO_ID["manhole"],  # Broken
            1: CLASS_TO_ID["manhole"],  # Good
            2: CLASS_TO_ID["manhole"],  # Lose
            3: CLASS_TO_ID["manhole"],  # Uncovered
        },
        "skip_polygons": False,
    },
    {
        "name": "stairs",
        "root": SOURCES_DIR / "stairs",
        "id_map": {0: CLASS_TO_ID["stairs"]},
        "auto_val_ratio": 0.15,
        "skip_polygons": False,
    },
    {
        "name": "electric_pole",
        "root": SOURCES_DIR / "electric_pole",
        "id_map": {0: CLASS_TO_ID["electric_pole"]},
        "auto_val_ratio": 0.15,
        "skip_polygons": False,
    },
]


def resolve_source_root(src: dict) -> Path | None:
    root = Path(src["root"])
    if root.exists() and any(root.iterdir()):
        return root
    fallback = src.get("fallback_root")
    if fallback and Path(fallback).exists() and any(Path(fallback).iterdir()):
        return Path(fallback)
    return None


def prepare_output_dirs(out_dir: Path) -> None:
    for split in ["train", "val", "test"]:
        for sub in ["images", "labels"]:
            target = out_dir / sub / split
            if target.exists():
                shutil.rmtree(target)
            target.mkdir(parents=True, exist_ok=True)


def parse_valid_bbox_lines(
    lbl_path: Path,
    id_map: dict[int, int] | None,
    skip_polygons: bool,
    single_class_mode: bool,
) -> tuple[list[str], int, int]:
    """
    Parses a label file strictly as 5-column YOLO bounding boxes.
    Returns (valid_lines, skipped_polygons, rejected_invalid).
    """
    valid_lines = []
    skipped_polygons = 0
    rejected_invalid = 0

    content = lbl_path.read_text(encoding="utf-8", errors="ignore")
    for raw_line in content.splitlines():
        parts = raw_line.strip().split()
        if not parts:
            continue

        if len(parts) > 5:
            if skip_polygons:
                skipped_polygons += 1
                continue
            raise ValueError(
                f"Polygon annotation ({len(parts)} tokens) detected in {lbl_path}! "
                "Refusing to truncate polygons into corrupt bounding boxes."
            )

        if len(parts) < 5:
            rejected_invalid += 1
            continue

        try:
            src_id = int(float(parts[0]))
            xc, yc, w, h = [float(x) for x in parts[1:5]]
        except ValueError:
            rejected_invalid += 1
            continue

        if not all(0.0 <= v <= 1.0 for v in (xc, yc, w, h)) or w <= 0.0 or h <= 0.0:
            rejected_invalid += 1
            continue

        if id_map is not None and src_id not in id_map:
            continue

        target_id = 0 if single_class_mode else (id_map[src_id] if id_map else src_id)
        valid_lines.append(f"{target_id} {xc:.6f} {yc:.6f} {w:.6f} {h:.6f}")

    return valid_lines, skipped_polygons, rejected_invalid


def collect_split_items(root: Path) -> dict[str, list[tuple[Path, Path]]]:
    splits: dict[str, list[tuple[Path, Path]]] = {"train": [], "val": [], "test": []}
    mapping = [("train", "train"), ("valid", "val"), ("val", "val"), ("test", "test")]
    seen_dirs = set()

    for src_sub, dst_split in mapping:
        if (root / src_sub / "images").exists():
            img_dir = root / src_sub / "images"
            lbl_dir = root / src_sub / "labels"
        elif (root / "images" / src_sub).exists():
            img_dir = root / "images" / src_sub
            lbl_dir = root / "labels" / src_sub
        else:
            img_dir = root / src_sub
            lbl_dir = root / src_sub

        if not img_dir.exists() or not lbl_dir.exists():
            continue
        if img_dir.resolve() in seen_dirs:
            continue
        seen_dirs.add(img_dir.resolve())

        for img_path in sorted(img_dir.iterdir()):
            if not img_path.is_file() or img_path.suffix.lower() not in IMAGE_EXTS:
                continue
            lbl_path = lbl_dir / f"{img_path.stem}.txt"
            if lbl_path.exists():
                splits[dst_split].append((img_path, lbl_path))

    return splits


def process_source(
    src: dict,
    out_dir: Path,
    single_class_mode: bool = False,
) -> dict:
    root = resolve_source_root(src)
    stats = {"name": src["name"], "train": 0, "val": 0, "test": 0, "skipped_poly": 0, "bad_boxes": 0}
    if not root:
        print(f"[-] Skipping '{src['name']}': directory not found or empty.")
        return stats

    splits = collect_split_items(root)

    # Auto-split train into train/val if val is missing and auto_val_ratio is set
    val_ratio = src.get("auto_val_ratio", 0.0)
    if len(splits["val"]) == 0 and len(splits["train"]) > 10 and val_ratio > 0:
        train_items = list(splits["train"])
        random.shuffle(train_items)
        val_count = max(1, int(len(train_items) * val_ratio))
        splits["val"] = train_items[:val_count]
        splits["train"] = train_items[val_count:]
        print(f"[*] '{src['name']}': auto-split {val_count} images into val.")

    id_map = None if single_class_mode else src.get("id_map")

    for split_name in ["train", "val", "test"]:
        dest_img_dir = out_dir / "images" / split_name
        dest_lbl_dir = out_dir / "labels" / split_name
        seen_stems = set()

        for img_path, lbl_path in splits[split_name]:
            lines, skipped_poly, bad_boxes = parse_valid_bbox_lines(
                lbl_path,
                id_map=id_map,
                skip_polygons=src.get("skip_polygons", False),
                single_class_mode=single_class_mode,
            )
            stats["skipped_poly"] += skipped_poly
            stats["bad_boxes"] += bad_boxes

            if not lines:
                continue

            prefix = "" if single_class_mode else f"{src['name']}_"
            out_stem = f"{prefix}{img_path.stem}"
            if out_stem in seen_stems:
                continue
            seen_stems.add(out_stem)

            shutil.copy2(img_path, dest_img_dir / f"{out_stem}{img_path.suffix}")
            (dest_lbl_dir / f"{out_stem}.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
            stats[split_name] += 1

    print(
        f"[+] '{src['name']}': train={stats['train']}, val={stats['val']}, test={stats['test']} "
        f"(skipped_poly={stats['skipped_poly']}, bad_boxes={stats['bad_boxes']})"
    )
    return stats


def write_data_yaml(out_dir: Path, class_names: list[str]) -> None:
    lines = [
        "# Portable relative paths (auto-resolved relative to data.yaml in Colab & Windows)",
        "train: images/train",
        "val: images/val",
        "test: images/test",
        f"nc: {len(class_names)}",
        "names:",
    ]
    for idx, name in enumerate(class_names):
        lines.append(f"  {idx}: {name}")

    yaml_path = out_dir / "data.yaml"
    yaml_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"[+] Wrote {yaml_path} (nc={len(class_names)})")


def main() -> int:
    parser = argparse.ArgumentParser(description="Merge validated bounding-box datasets for VisionAssist.")
    parser.add_argument(
        "--isolated",
        type=str,
        help="Prepare an isolated single-class dataset in dataset_isolated/<name> for quick testing",
    )
    args = parser.parse_args()

    print("=" * 68)
    print("  VisionAssistML — Clean Bounding-Box Dataset Builder")
    print("=" * 68)

    if args.isolated:
        target = next((s for s in SOURCES_CONFIG if s["name"] == args.isolated), None)
        if not target:
            print(f"[ERROR] Unknown source '{args.isolated}'. Available: {[s['name'] for s in SOURCES_CONFIG]}")
            return 1
        out_dir = ISOLATED_ROOT / args.isolated
        prepare_output_dirs(out_dir)
        process_source(target, out_dir, single_class_mode=True)
        write_data_yaml(out_dir, [args.isolated])
        print("=" * 68)
        return 0

    prepare_output_dirs(DATASET_DIR)
    all_stats = []
    for src in SOURCES_CONFIG:
        all_stats.append(process_source(src, DATASET_DIR, single_class_mode=False))

    write_data_yaml(DATASET_DIR, MASTER_CLASSES)

    missing_classes = [s["name"] for s in all_stats if s["train"] == 0]
    if missing_classes:
        print(f"\n[WARN] The following classes currently have 0 training samples: {missing_classes}")
        print("       Add clean bounding-box datasets for these before final training!")

    print("=" * 68)
    return 0


if __name__ == "__main__":
    sys.exit(main())
