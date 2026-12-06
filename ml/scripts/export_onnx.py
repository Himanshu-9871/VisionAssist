"""
ONNX Export and Deployment Script for VisionAssist.
Exports the trained PyTorch model to ONNX with mobile-optimized end-to-end NMS,
verifies input/output tensor shapes, and automatically installs it into VisionAssist/assets/models.
"""
import sys
import shutil
from pathlib import Path

try:
    from ultralytics import YOLO
    import onnx
except ImportError:
    print("Error: Required packages missing.")
    print("Install with: pip install ultralytics onnx onnxslim")
    sys.exit(1)

def main():
    script_dir = Path(__file__).resolve().parent
    base_dir = script_dir.parent
    workspace_root = base_dir.parent.parent

    # Find best.pt from latest training run
    training_dir = base_dir / "training"
    runs = list(training_dir.glob("visionassist_yolo26n*"))
    
    weights_path = None
    if runs:
        # Sort by modification time to get latest run
        runs.sort(key=lambda p: p.stat().st_mtime, reverse=True)
        candidate = runs[0] / "weights" / "best.pt"
        if candidate.exists():
            weights_path = candidate

    if not weights_path:
        default_candidate = training_dir / "visionassist_yolo26n" / "weights" / "best.pt"
        if default_candidate.exists():
            weights_path = default_candidate

    if not weights_path or not weights_path.exists():
        print(f"Error: Could not locate trained weights 'best.pt' in {training_dir}")
        print("Please run train.py first or specify your .pt path.")
        sys.exit(1)

    print(f"Found trained weights: {weights_path}")
    model = YOLO(str(weights_path))

    # Export to ONNX with mobile settings & embedded NMS ([1, 300, 6])
    print("Exporting to ONNX (imgsz=640, simplify=True, opset=17, nms=True, conf=0.10)...")
    exported_onnx_path = model.export(
        format="onnx",
        imgsz=640,
        simplify=True,
        opset=17,
        dynamic=False,
        batch=1,
        nms=True,
        conf=0.10,
    )

    exported_file = Path(exported_onnx_path)
    print(f"Generated ONNX file: {exported_file}")

    # Inspect and verify ONNX model graph
    onnx_model = onnx.load(str(exported_file))
    print("\n--- Model Tensor Signatures ---")
    for inp in onnx_model.graph.input:
        shape = [d.dim_value for d in inp.type.tensor_type.shape.dim]
        print(f"  Input:  {inp.name} -> {shape}")

    for out in onnx_model.graph.output:
        shape = [d.dim_value for d in out.type.tensor_type.shape.dim]
        print(f"  Output: {out.name} -> {shape}")
    print("--------------------------------\n")

    # Save copy in exported_models
    exported_backup_dir = base_dir / "exported_models"
    exported_backup_dir.mkdir(parents=True, exist_ok=True)
    backup_file = exported_backup_dir / "yolo26n_custom.onnx"
    shutil.copy2(exported_file, backup_file)
    print(f"Saved copy to: {backup_file}")

    # Auto-deploy to VisionAssist assets
    target_asset = workspace_root / "VisionAssist" / "assets" / "models" / "yolo26n.onnx"
    if target_asset.parent.exists():
        shutil.copy2(exported_file, target_asset)
        print(f"[SUCCESS] Deployed to VisionAssist: {target_asset}")
        print("Remember to restart your Expo bundler with: npx expo start -c")
    else:
        print(f"Warning: VisionAssist asset directory not found at {target_asset.parent}")

if __name__ == "__main__":
    main()
