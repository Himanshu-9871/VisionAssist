"""
Training script for YOLO26n on custom VisionAssist datasets.
Usage:
    python train.py
"""
import sys
from pathlib import Path

# Try importing ultralytics
try:
    from ultralytics import YOLO
except ImportError:
    print("Error: 'ultralytics' is not installed.")
    print("Install it with: pip install ultralytics onnx onnxslim torch torchvision")
    sys.exit(1)

def main():
    script_dir = Path(__file__).resolve().parent
    base_dir = script_dir.parent
    data_yaml = base_dir / "dataset" / "data.yaml"
    training_project = base_dir / "training"

    if not data_yaml.exists():
        print(f"Error: data.yaml not found at {data_yaml}")
        sys.exit(1)

    print(f"Using dataset config: {data_yaml}")
    
    # Check for pretrained YOLO26n / YOLO11n weights or fallback
    pretrained_weights = "yolo26n.pt"
    print(f"Loading pretrained weights: {pretrained_weights}")
    
    try:
        model = YOLO(pretrained_weights)
    except Exception as e:
        print(f"Warning: Could not load {pretrained_weights} directly ({e}).")
        print("Falling back to standard YOLO nano backbone for transfer learning...")
        model = YOLO("yolo11n.pt")

    # Start training
    print("Starting training session...")
    results = model.train(
        data=str(data_yaml),
        epochs=80,            # Recommended 80-100 epochs
        imgsz=640,             # Keep 640 for VisionAssist mobile pipeline
        batch=16,              # Adjust if GPU VRAM is limited
        patience=20,           # Early stopping
        project=str(training_project),
        name="visionassist_yolo26n",
        save=True,
        plots=True
    )

    best_weights = Path(results.save_dir) / "weights" / "best.pt"
    print(f"\n[SUCCESS] Training completed! Best model saved to:\n  {best_weights}")
    print("\nNext step: Run 'python export_onnx.py' to export and link to VisionAssist.")

if __name__ == "__main__":
    main()
