"""Small, dependency-free version of the address-mining assignment pipeline.

The original course work used a much larger private address dataset and
scikit-learn notebooks. This module preserves the main ideas with synthetic
records so the public repository stays understandable and runnable.
"""

from __future__ import annotations

import csv
import math
import re
from dataclasses import asdict, dataclass
from html import unescape
from pathlib import Path
from typing import Iterable, Sequence


@dataclass(frozen=True)
class AddressRecord:
    address: str
    label: str
    latitude: float
    longitude: float


ABBREVIATIONS = (
    (r"\bmah\.", "mahallesi"),
    (r"\bmh\.", "mahallesi"),
    (r"\bmah\b", "mahallesi"),
    (r"\bsok\.", "sokagi"),
    (r"\bsk\.", "sokagi"),
    (r"\bsokak\b", "sokagi"),
    (r"\bcad\.", "caddesi"),
    (r"\bcd\.", "caddesi"),
    (r"\bcad\b", "caddesi"),
    (r"\bno\s*[:.]?", "no "),
)


def normalize_address(address: str) -> str:
    """Normalize the address text without retaining apartment-level details."""

    if not isinstance(address, str) or not address.strip():
        raise ValueError("Adres boş olamaz.")

    value = unescape(address.strip())
    value = value.replace("İ", "i").replace("I", "ı").lower()

    for pattern, replacement in ABBREVIATIONS:
        value = re.sub(pattern, replacement, value)

    value = re.sub(r"\b(?:kat|daire)\s*[:.]?\s*\d+\b", " ", value)
    value = re.sub(r"[^0-9a-zçğıöşü\s]", " ", value)
    value = re.sub(r"\s+", " ", value).strip()

    if len(value) < 2:
        raise ValueError("Normalizasyon sonrası adres çok kısa kaldı.")

    return value


def load_demo_records(path: str | Path) -> list[AddressRecord]:
    """Load the intentionally synthetic CSV distributed with this repository."""

    records: list[AddressRecord] = []
    with Path(path).open(encoding="utf-8", newline="") as source:
        for row in csv.DictReader(source):
            records.append(
                AddressRecord(
                    address=row["address"],
                    label=row["label"],
                    latitude=float(row["latitude"]),
                    longitude=float(row["longitude"]),
                )
            )

    if not records:
        raise ValueError("Demo veri dosyası boş.")

    return records


def _coordinate_stats(
    records: Sequence[AddressRecord],
) -> tuple[tuple[float, float], tuple[float, float]]:
    latitudes = [record.latitude for record in records]
    longitudes = [record.longitude for record in records]
    means = (
        sum(latitudes) / len(latitudes),
        sum(longitudes) / len(longitudes),
    )
    scales = (
        math.sqrt(
            sum((value - means[0]) ** 2 for value in latitudes) / len(latitudes)
        )
        or 1.0,
        math.sqrt(
            sum((value - means[1]) ** 2 for value in longitudes)
            / len(longitudes)
        )
        or 1.0,
    )
    return means, scales


def _scale_point(
    latitude: float,
    longitude: float,
    means: Sequence[float],
    scales: Sequence[float],
) -> tuple[float, float]:
    return (
        (latitude - means[0]) / scales[0],
        (longitude - means[1]) / scales[1],
    )


def _centroid(
    indexes: Sequence[int], points: Sequence[tuple[float, float]]
) -> tuple[float, float]:
    return (
        sum(points[index][0] for index in indexes) / len(indexes),
        sum(points[index][1] for index in indexes) / len(indexes),
    )


def _within_cluster_sse(
    indexes: Sequence[int], points: Sequence[tuple[float, float]]
) -> float:
    center = _centroid(indexes, points)
    return sum(
        (points[index][0] - center[0]) ** 2
        + (points[index][1] - center[1]) ** 2
        for index in indexes
    )


def fit_geo_clusters(
    records: Sequence[AddressRecord], n_clusters: int = 2
) -> dict[str, object]:
    """Fit a tiny Ward-style agglomerative model for the public demo.

    At every step, the pair causing the smallest increase in within-cluster
    squared error is merged. This mirrors Ward's core decision rule and is
    intended for the small synthetic dataset, not large-scale training.
    """

    if not 1 <= n_clusters <= len(records):
        raise ValueError("Cluster sayısı kayıt sayısı aralığında olmalı.")

    means, scales = _coordinate_stats(records)
    points = [
        _scale_point(record.latitude, record.longitude, means, scales)
        for record in records
    ]
    clusters: list[list[int]] = [[index] for index in range(len(points))]

    while len(clusters) > n_clusters:
        candidates: list[tuple[float, int, int]] = []
        for left in range(len(clusters)):
            for right in range(left + 1, len(clusters)):
                merged = clusters[left] + clusters[right]
                increase = (
                    _within_cluster_sse(merged, points)
                    - _within_cluster_sse(clusters[left], points)
                    - _within_cluster_sse(clusters[right], points)
                )
                candidates.append((increase, left, right))

        _, left, right = min(candidates)
        clusters[left] = clusters[left] + clusters[right]
        del clusters[right]

    clusters.sort(key=lambda indexes: _centroid(indexes, points))
    centroids_scaled = [_centroid(indexes, points) for indexes in clusters]
    assignments = [0] * len(records)
    for cluster_id, indexes in enumerate(clusters):
        for index in indexes:
            assignments[index] = cluster_id

    return {
        "algorithm": "ward_style_agglomerative_demo",
        "feature_columns": ["latitude", "longitude"],
        "means": list(means),
        "scales": list(scales),
        "centroids_scaled": [list(value) for value in centroids_scaled],
        "assignments": assignments,
    }


def _distance(point_a: Sequence[float], point_b: Sequence[float]) -> float:
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(point_a, point_b)))


def predict_cluster(
    model: dict[str, object], latitude: float, longitude: float
) -> dict[str, float | int]:
    point = _scale_point(
        latitude,
        longitude,
        model["means"],  # type: ignore[arg-type]
        model["scales"],  # type: ignore[arg-type]
    )
    distances = [
        _distance(point, centroid)
        for centroid in model["centroids_scaled"]  # type: ignore[union-attr]
    ]
    cluster = min(range(len(distances)), key=distances.__getitem__)
    return {"cluster": cluster, "centroid_distance": distances[cluster]}


def predict_label(
    records: Sequence[AddressRecord],
    latitude: float,
    longitude: float,
    k: int = 3,
) -> dict[str, object]:
    """Predict a label with distance-weighted KNN on standardized coordinates."""

    if k < 1:
        raise ValueError("k en az 1 olmalı.")

    means, scales = _coordinate_stats(records)
    query = _scale_point(latitude, longitude, means, scales)
    neighbors = sorted(
        (
            _distance(
                query,
                _scale_point(
                    record.latitude, record.longitude, means, scales
                ),
            ),
            record,
        )
        for record in records
    )[: min(k, len(records))]

    votes: dict[str, float] = {}
    for distance, record in neighbors:
        weight = 1_000_000.0 if distance == 0 else 1.0 / distance
        votes[record.label] = votes.get(record.label, 0.0) + weight

    label = max(sorted(votes), key=votes.__getitem__)
    total_weight = sum(votes.values())
    return {
        "label": label,
        "confidence": votes[label] / total_weight,
        "neighbors": [
            {
                "label": record.label,
                "distance": round(distance, 6),
                "normalized_address": normalize_address(record.address),
            }
            for distance, record in neighbors
        ],
    }


def export_public_model(
    records: Sequence[AddressRecord],
    output_path: str | Path,
    n_clusters: int = 2,
    k: int = 3,
) -> None:
    """Export a transparent JSON model built only from synthetic records."""

    import json

    model = fit_geo_clusters(records, n_clusters=n_clusters)
    public_bundle = {
        "scope": "synthetic_public_demo",
        "cluster_model": model,
        "knn": {
            "n_neighbors": k,
            "weights": "distance",
            "metric": "euclidean_on_standardized_coordinates",
            "records": [asdict(record) for record in records],
        },
    }
    target = Path(output_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        json.dumps(public_bundle, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def summarize_demo(
    records: Iterable[AddressRecord],
) -> list[dict[str, str]]:
    return [
        {
            "raw": record.address,
            "normalized": normalize_address(record.address),
            "label": record.label,
        }
        for record in records
    ]
