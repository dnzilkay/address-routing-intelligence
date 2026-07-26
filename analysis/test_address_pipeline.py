import tempfile
import unittest
from pathlib import Path

from analysis.address_pipeline import (
    export_public_model,
    fit_geo_clusters,
    load_demo_records,
    normalize_address,
    predict_cluster,
    predict_label,
)


ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "data" / "demo_addresses.csv"


class AddressPipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.records = load_demo_records(DATA_PATH)

    def test_normalizes_turkish_address_variants(self):
        normalized = normalize_address("Örnek Mh. Veri Sk. No: 1, Kat: 2")
        self.assertEqual(
            normalized,
            "örnek mahallesi veri sokagi no 1",
        )

    def test_builds_two_geographical_clusters(self):
        model = fit_geo_clusters(self.records, n_clusters=2)
        self.assertEqual(len(model["centroids_scaled"]), 2)
        self.assertEqual(len(set(model["assignments"])), 2)

        prediction = predict_cluster(model, 38.4194, 27.1291)
        self.assertIn(prediction["cluster"], {0, 1})

    def test_knn_predicts_nearby_demo_label(self):
        prediction = predict_label(
            self.records,
            latitude=38.4194,
            longitude=27.1291,
            k=3,
        )
        self.assertEqual(prediction["label"], "demo_merkez")
        self.assertGreater(prediction["confidence"], 0.5)

    def test_exports_only_synthetic_demo_model(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "demo_model.json"
            export_public_model(self.records, output)
            content = output.read_text(encoding="utf-8")
            self.assertIn('"scope": "synthetic_public_demo"', content)
            self.assertNotIn("private", content.lower())


if __name__ == "__main__":
    unittest.main()
