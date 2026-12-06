"""
Dataset Gatekeeper & Validator for VisionAssistML.

Checks any YOLO dataset folder (or zip file) BEFORE merging into the main dataset:
  - Verifies data.yaml exists and has valid classes (nc > 0)
  - Counts images & labels per split (train / valid / test)
  - Detects segmentation polygons (>5 columns) or malformed lines (<5 columns)
  - Checks for empty label files, missing image/label pairs, and out-of-range coordinates
  - Outputs a clear PASS / WARN / REJECT verdict so broken datasets never enter training

Usage:
    python validate_dataset.py <path_to_dataset_folder>
    python validate_dataset.py --all
"""
import argparse
import sys
from pathlib import Path

try:
    import yaml
except ImportError:
    yaml = None

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def parse_yaml_basic(yaml_path: Path) -> dict:
    text = yaml_path.read_text(encoding="utf-8", errors="ignore")
    if yaml is not None:
        try:
            data = yaml.safe_load(text)
            if isinstance(data, dict):
                return data
        except Exception:
            pass
    info = {}
    for line in text.splitlines():
        if ":" in line and not line.strip().startswith("#"):
            k, v = line.split(":", 1)
            k, v = k.strip(), v.strip()
            if k == "nc":
                try:
                    info["nc"] = int(v)
                except ValueError:
                    pass
            elif k == "names" and v:
                info["names_raw"] = v
    return info


def validate_dataset(dataset_path: Path) -> dict:
    result = {
        "path": str(dataset_path),
        "name": dataset_path.name,
        "verdict": "PASS",
        "errors": [],
        "warnings": [],
        "splits": {},
        "total_images": 0,
        "total_labels": 0,
        "empty_labels": 0,
        "missing_labels": 0,
        "bbox_lines": 0,
        "polygon_lines": 0,
        "malformed_lines": 0,
        "bad_coord_lines": 0,
        "class_counts": {},
        "yaml_nc": None,
        "yaml_names": None,
    }

    if not dataset_path.exists() or not dataset_path.is_dir():
        result["verdict"] = "REJECT"
        result["errors"].append(f"Directory does not exist: {dataset_path}")
        return result

    yaml_files = list(dataset_path.glob("*.yaml")) + list(dataset_path.glob("*.yml"))
    if yaml_files:
        ydata = parse_yaml_basic(yaml_files[0])
        result["yaml_names"] = ydata.get("names") or ydata.get("names_raw")
        result["yaml_nc"] = ydata.get("nc")
        if result["yaml_nc"] is None and isinstance(result["yaml_names"], (dict, list)):
            result["yaml_nc"] = len(result["yaml_names"])
        if result["yaml_nc"] == 0:
            result["errors"].append("data.yaml reports nc: 0 (no classes defined).")
    else:
        result["warnings"].append("No .yaml config file found in dataset root.")

    checked_dirs = set()
    for split_name in ["train", "valid", "val", "test"]:
        # Support 1) <split>/images + <split>/labels, 2) images/<split> + labels/<split>, 3) flat <split>
        if (dataset_path / split_name / "images").exists():
            img_dir = dataset_path / split_name / "images"
            lbl_dir = dataset_path / split_name / "labels"
        elif (dataset_path / "images" / split_name).exists():
            img_dir = dataset_path / "images" / split_name
            lbl_dir = dataset_path / "labels" / split_name
        else:
            img_dir = dataset_path / split_name
            lbl_dir = dataset_path / split_name

        if not img_dir.exists() or img_dir.resolve() in checked_dirs:
            continue
        checked_dirs.add(img_dir.resolve())

        imgs = [
            f for f in img_dir.iterdir()
            if f.is_file() and f.suffix.lower() in IMAGE_EXTS
        ]
        lbls = [
            f for f in lbl_dir.iterdir()
            if f.is_file() and f.suffix.lower() == ".txt" and f.name != "classes.txt"
        ] if lbl_dir.exists() else []

        result["splits"][split_name] = {"images": len(imgs), "labels": len(lbls)}
        result["total_images"] += len(imgs)
        result["total_labels"] += len(lbls)

        lbl_map = {f.stem: f for f in lbls}
        for im in imgs:
            if im.stem not in lbl_map:
                result["missing_labels"] += 1

        for lf in lbls:
            content = lf.read_text(encoding="utf-8", errors="ignore").strip()
            if not content:
                result["empty_labels"] += 1
                continue

            for line in content.splitlines():
                parts = line.strip().split()
                if not parts:
                    continue
                try:
                    cid = int(float(parts[0]))
                    result["class_counts"][cid] = result["class_counts"].get(cid, 0) + 1
                except ValueError:
                    result["malformed_lines"] += 1
                    continue

                if len(parts) == 5:
                    result["bbox_lines"] += 1
                    try:
                        xc, yc, w, h = [float(x) for x in parts[1:5]]
                        if (
                            not all(0.0 <= v <= 1.0 for v in (xc, yc, w, h))
                            or w <= 0.0
                            or h <= 0.0
                        ):
                            result["bad_coord_lines"] += 1
                    except ValueError:
                        result["bad_coord_lines"] += 1
                elif len(parts) > 5:
                    result["polygon_lines"] += 1
                else:
                    result["malformed_lines"] += 1

    if result["total_images"] == 0:
        result["errors"].append("Zero images found in train/valid/test splits.")

    total_boxes = result["bbox_lines"] + result["polygon_lines"] + result["malformed_lines"]
    if total_boxes == 0:
        result["errors"].append("Zero annotations found across all label files (empty dataset).")

    if result["polygon_lines"] > 0:
        pct = (result["polygon_lines"] / max(1, total_boxes)) * 100
        msg = (
            f"Found {result['polygon_lines']} segmentation polygon lines ({pct:.1f}% of labels). "
            "YOLO detection expects 5-column bounding boxes (class xc yc w h)."
        )
        if pct > 10.0:
            result["errors"].append(msg + " Download the Object Detection (Bounding Box) export instead.")
        else:
            result["warnings"].append(msg + " Minor polygon lines can be skipped or converted.")

    if result["malformed_lines"] > 0:
        result["errors"].append(f"Found {result['malformed_lines']} malformed lines (<5 tokens).")

    if result["bad_coord_lines"] > 0:
        result["warnings"].append(
            f"Found {result['bad_coord_lines']} boxes with out-of-range [0..1] coords or zero width/height."
        )

    if result["missing_labels"] > 0:
        result["warnings"].append(f"{result['missing_labels']} images are missing matching .txt label files.")

    if "valid" not in result["splits"] and "val" not in result["splits"]:
        result["warnings"].append("No validation split found (merge_datasets.py will auto-split from train).")

    if result["total_images"] > 0 and result["total_images"] < 250:
        result["warnings"].append(
            f"Small dataset ({result['total_images']} images). Recommend 400+ images for robust detection."
        )

    if result["errors"]:
        result["verdict"] = "REJECT"
    elif result["warnings"]:
        result["verdict"] = "WARN"

    return result


def print_report(r: dict) -> None:
    print("=" * 68)
    print(f"Dataset : {r['name']} ({r['path']})")
    print(f"Verdict : [{r['verdict']}]")
    print(f"data.yaml : nc={r['yaml_nc']}, names={r['yaml_names']}")
    print(f"Splits  : {r['splits']}")
    print(
        f"Summary : imgs={r['total_images']}, lbls={r['total_labels']}, "
        f"empty_lbls={r['empty_labels']}, missing_lbls={r['missing_labels']}"
    )
    print(
        f"Labels  : bbox(5-col)={r['bbox_lines']}, polygon(>5)={r['polygon_lines']}, "
        f"malformed(<5)={r['malformed_lines']}, bad_coords={r['bad_coord_lines']}"
    )
    print(f"Classes : {dict(sorted(r['class_counts'].items()))}")
    for err in r["errors"]:
        print(f"  [ERROR] {err}")
    for warn in r["warnings"]:
        print(f"  [WARN]  {warn}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate YOLO bounding-box datasets before merging.")
    parser.add_argument("target", nargs="?", help="Path to a single dataset directory")
    parser.add_argument("--all", action="store_true", help="Validate all datasets under sources/ and D:/DataSets")
    args = parser.parse_args()

    script_dir = Path(__file__).resolve().parent
    base_dir = script_dir.parent

    targets = []
    if args.all or not args.target:
        sources_dir = base_dir / "sources"
        if sources_dir.exists():
            targets.extend(sorted(p for p in sources_dir.iterdir() if p.is_dir()))
        pothole_dir = Path("D:/DataSets/Pothole detection.v2i.yolo26")
        if pothole_dir.exists():
            targets.append(pothole_dir)
    else:
        targets.append(Path(args.target))

    has_reject = False
    for t in targets:
        report = validate_dataset(t)
        print_report(report)
        if report["verdict"] == "REJECT":
            has_reject = True

    print("=" * 68)
    return 1 if has_reject else 0


if __name__ == "__main__":
    sys.exit(main())
