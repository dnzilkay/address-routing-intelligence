"""Build the transparent JSON model included in the public repository."""

from pathlib import Path
import sys


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from analysis.address_pipeline import export_public_model, load_demo_records


DATA_PATH = ROOT / "data" / "demo_addresses.csv"
MODEL_PATH = ROOT / "models" / "demo_model.json"


if __name__ == "__main__":
    demo_records = load_demo_records(DATA_PATH)
    export_public_model(demo_records, MODEL_PATH)
    print(f"Sentetik demo modeli oluşturuldu: {MODEL_PATH}")
