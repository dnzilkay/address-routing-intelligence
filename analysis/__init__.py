"""Public, synthetic companion code for the course assignment."""

from .address_pipeline import (
    AddressRecord,
    fit_geo_clusters,
    load_demo_records,
    normalize_address,
    predict_cluster,
    predict_label,
)

__all__ = [
    "AddressRecord",
    "fit_geo_clusters",
    "load_demo_records",
    "normalize_address",
    "predict_cluster",
    "predict_label",
]
