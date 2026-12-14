from pathlib import Path
from collections import deque

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import IsolationForest, RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score, silhouette_score
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler

from .preprocessing import build_forecast_dataset, load_telemetry


MODELS_DIRECTORY = Path(__file__).resolve().parent.parent / "models"
LINEAR_MODEL_FILE = MODELS_DIRECTORY / "linear_energy.joblib"
FOREST_MODEL_FILE = MODELS_DIRECTORY / "random_forest_energy.joblib"
ANOMALY_MODEL_FILE = MODELS_DIRECTORY / "isolation_forest.joblib"
CLUSTER_MODEL_FILE = MODELS_DIRECTORY / "energy_kmeans.joblib"

MODELS_DIRECTORY.mkdir(parents=True, exist_ok=True)


def calculate_regression_metrics(actual, predicted) -> dict:
    return {
        "mae": round(float(mean_absolute_error(actual, predicted)), 2),
        "rmse": round(float(np.sqrt(mean_squared_error(actual, predicted))), 2),
        "r2": round(float(r2_score(actual, predicted)), 4),
    }


def train_forecast_models() -> dict:
    """Train and save chronological Linear and Random Forest baseline models."""
    model_data, target_column, feature_columns = build_forecast_dataset()
    if len(model_data) < 20:
        raise ValueError("Not enough rows to train forecast models.")

    features = model_data[feature_columns]
    target = model_data[target_column]

    split_index = int(len(model_data) * 0.8)
    train_features = features.iloc[:split_index]
    test_features = features.iloc[split_index:]
    train_target = target.iloc[:split_index]
    test_target = target.iloc[split_index:]

    linear_model = Pipeline(
        [
            ("scaler", StandardScaler()),
            ("model", LinearRegression()),
        ]
    )
    linear_model.fit(train_features, train_target)

    forest_model = RandomForestRegressor(
        n_estimators=150,
        max_depth=12,
        random_state=42,
        n_jobs=-1,
    )
    forest_model.fit(train_features, train_target)
    dummy_model = DummyRegressor(strategy="mean")
    dummy_model.fit(train_features, train_target)

    linear_predictions = linear_model.predict(test_features)
    forest_predictions = forest_model.predict(test_features)
    dummy_predictions = dummy_model.predict(test_features)

    linear_payload = {
        "model": linear_model,
        "feature_columns": feature_columns,
    }
    forest_payload = {
        "model": forest_model,
        "feature_columns": feature_columns,
    }
    joblib.dump(linear_payload, LINEAR_MODEL_FILE)
    joblib.dump(forest_payload, FOREST_MODEL_FILE)

    comparison_limit = min(300, len(test_target))
    actual_values = test_target.iloc[-comparison_limit:].to_numpy()
    linear_values = linear_predictions[-comparison_limit:]
    forest_values = forest_predictions[-comparison_limit:]

    return {
        "data_status": "simulated_sample",
        "split": {
            "train_rows": int(len(train_target)),
            "test_rows": int(len(test_target)),
            "method": "chronological 80/20 split",
        },
        "linear_regression": calculate_regression_metrics(test_target, linear_predictions),
        "random_forest": calculate_regression_metrics(test_target, forest_predictions),
        "dummy_baseline": calculate_regression_metrics(test_target, dummy_predictions),
        "status": "experimental",
        "status_reason": "The held-out data is limited and no model is shown to outperform the mean baseline.",
        "actual_vs_predicted": [
            {
                "row": split_index + len(test_target) - comparison_limit + position,
                "actual": round(float(actual), 2),
                "linear": round(float(linear), 2),
                "random_forest": round(float(forest), 2),
            }
            for position, (actual, linear, forest) in enumerate(
                zip(actual_values, linear_values, forest_values)
            )
        ],
        "feature_columns": feature_columns,
    }


def ensure_forecast_models() -> dict:
    """Load saved models; train only once if model files do not exist."""
    if not LINEAR_MODEL_FILE.exists() or not FOREST_MODEL_FILE.exists():
        return train_forecast_models()

    model_data, target_column, feature_columns = build_forecast_dataset()
    split_index = int(len(model_data) * 0.8)
    features = model_data[feature_columns]
    target = model_data[target_column]
    test_features = features.iloc[split_index:]
    test_target = target.iloc[split_index:]

    linear_payload = joblib.load(LINEAR_MODEL_FILE)
    forest_payload = joblib.load(FOREST_MODEL_FILE)
    linear_predictions = linear_payload["model"].predict(test_features)
    forest_predictions = forest_payload["model"].predict(test_features)
    dummy_model = DummyRegressor(strategy="mean")
    dummy_model.fit(features.iloc[:split_index], target.iloc[:split_index])
    dummy_predictions = dummy_model.predict(test_features)

    comparison_limit = min(300, len(test_target))
    actual_values = test_target.iloc[-comparison_limit:].to_numpy()
    linear_values = linear_predictions[-comparison_limit:]
    forest_values = forest_predictions[-comparison_limit:]

    return {
        "data_status": "simulated_sample",
        "split": {
            "train_rows": int(split_index),
            "test_rows": int(len(test_target)),
            "method": "chronological 80/20 split",
        },
        "linear_regression": calculate_regression_metrics(test_target, linear_predictions),
        "random_forest": calculate_regression_metrics(test_target, forest_predictions),
        "dummy_baseline": calculate_regression_metrics(test_target, dummy_predictions),
        "status": "experimental",
        "status_reason": "The held-out data is limited and no model is shown to outperform the mean baseline.",
        "actual_vs_predicted": [
            {
                "row": split_index + len(test_target) - comparison_limit + position,
                "actual": round(float(actual), 2),
                "linear": round(float(linear), 2),
                "random_forest": round(float(forest), 2),
            }
            for position, (actual, linear, forest) in enumerate(
                zip(actual_values, linear_values, forest_values)
            )
        ],
        "feature_columns": feature_columns,
    }


def predict_future_energy(horizon: int) -> dict:
    """Create a readable recursive next-row prediction for 1 to 12 steps."""
    horizon = max(1, min(horizon, 12))
    linear_payload = joblib.load(LINEAR_MODEL_FILE)
    forest_payload = joblib.load(FOREST_MODEL_FILE)
    feature_columns = linear_payload["feature_columns"]

    telemetry = load_telemetry()
    latest = telemetry.iloc[-1]
    lag_one = float(latest["feature_input_energy_kw"])
    lag_two = float(telemetry.iloc[-2]["feature_input_energy_kw"])
    history = deque(
        telemetry["feature_input_energy_kw"].iloc[-3:].astype(float).tolist(),
        maxlen=3,
    )

    linear_predictions = []
    forest_predictions = []
    for step in range(horizon):
        rolling_average = float(np.mean(list(history)))
        feature_row = {
            "lag_1_input": lag_one,
            "lag_2_input": lag_two,
            "rolling_3_input": rolling_average,
            "lag_1_gas_flow": float(latest["gas_flow"]),
            "lag_1_net_power": float(latest["net_power"]),
            "lag_1_efficiency": float(latest["feature_total_efficiency_pct"]),
        }
        feature_frame = pd.DataFrame([[feature_row[name] for name in feature_columns]],
                                     columns=feature_columns)
        linear_prediction = float(linear_payload["model"].predict(feature_frame)[0])
        forest_prediction = float(forest_payload["model"].predict(feature_frame)[0])
        linear_predictions.append(round(linear_prediction, 2))
        forest_predictions.append(round(forest_prediction, 2))

        lag_two = lag_one
        lag_one = forest_prediction
        history.append(forest_prediction)

    return {
        "horizon_steps": horizon,
        "linear_regression": linear_predictions,
        "random_forest": forest_predictions,
        "note": "Recursive demonstration predictions use row-order data, not guaranteed plant forecasts.",
    }


def detect_anomalies() -> dict:
    """Fit Isolation Forest once and save the model for reuse."""
    telemetry = load_telemetry()
    feature_columns = [
        "feature_input_energy_kw",
        "feature_output_energy_kw",
        "feature_energy_delta_kw",
        "feature_total_efficiency_pct",
        "gas_flow",
        "net_power",
    ]
    features = telemetry[feature_columns]

    if not ANOMALY_MODEL_FILE.exists():
        model = Pipeline(
            [
                ("scaler", StandardScaler()),
                ("detector", IsolationForest(
                    n_estimators=150,
                    contamination=0.03,
                    random_state=42,
                    n_jobs=-1,
                )),
            ]
        )
        model.fit(features)
        joblib.dump({"model": model, "feature_columns": feature_columns}, ANOMALY_MODEL_FILE)
    else:
        model = joblib.load(ANOMALY_MODEL_FILE)["model"]

    predictions = model.predict(features)
    telemetry["is_anomaly"] = predictions == -1

    points = []
    for position, row in telemetry.iloc[-500:].iterrows():
        points.append({
            "row": int(position),
            "input_energy_kw": round(float(row["feature_input_energy_kw"]), 2),
            "net_power_kw": round(float(row["net_power"]), 2),
            "efficiency_pct": round(float(row["feature_total_efficiency_pct"]), 2),
            "is_anomaly": bool(row["is_anomaly"]),
        })

    anomaly_count = int(telemetry["is_anomaly"].sum())
    return {
        "data_status": "simulated_sample",
        "algorithm": "Isolation Forest",
        "contamination": 0.03,
        "anomaly_count": anomaly_count,
        "normal_count": int(len(telemetry) - anomaly_count),
        "points": points,
        "explanation": "An anomaly means the model found an unusual combination of readings, not confirmed equipment failure.",
    }


def create_energy_clusters() -> dict:
    """Create and save a small K-Means grouping for optional pattern analysis."""
    telemetry = load_telemetry()
    feature_columns = ["feature_input_energy_kw", "gas_flow", "net_power"]
    features = telemetry[feature_columns]

    if not CLUSTER_MODEL_FILE.exists():
        sample = features if len(features) <= 500 else features.sample(500, random_state=42)
        scores = {}
        for cluster_count in range(2, 5):
            candidate = Pipeline([
                ("scaler", StandardScaler()),
                ("model", KMeans(n_clusters=cluster_count, random_state=42, n_init=10)),
            ])
            candidate.fit(sample)
            labels = candidate.predict(sample)
            scores[cluster_count] = silhouette_score(candidate["scaler"].transform(sample), labels)

        best_count = max(scores, key=scores.get)
        model = Pipeline([
            ("scaler", StandardScaler()),
            ("model", KMeans(n_clusters=best_count, random_state=42, n_init=10)),
        ])
        model.fit(features)
        joblib.dump(
            {
                "model": model,
                "feature_columns": feature_columns,
                "cluster_count": best_count,
                "silhouette_scores": scores,
            },
            CLUSTER_MODEL_FILE,
        )
    else:
        payload = joblib.load(CLUSTER_MODEL_FILE)
        model = payload["model"]
        best_count = payload["cluster_count"]
        scores = payload["silhouette_scores"]
        feature_columns = payload["feature_columns"]

    labels = model.predict(features)
    profiles = []
    cluster_frame = features.copy()
    cluster_frame["cluster"] = labels
    ranked = cluster_frame.groupby("cluster")["feature_input_energy_kw"].mean().sort_values()
    rank_labels = {cluster: label for label, cluster in enumerate(ranked.index)}

    for cluster in ranked.index:
        group = cluster_frame[cluster_frame["cluster"] == cluster]
        profiles.append({
            "cluster": int(cluster),
            "relative_group": ["lower", "medium", "higher"][rank_labels[cluster]]
            if best_count == 3 else f"group_{rank_labels[cluster] + 1}",
            "average_input_energy_kw": round(float(group["feature_input_energy_kw"].mean()), 2),
            "average_gas_flow": round(float(group["gas_flow"].mean()), 2),
            "average_net_power": round(float(group["net_power"].mean()), 2),
            "reading_count": int(len(group)),
        })

    points = []
    for position, (row, label) in enumerate(zip(features.iloc[-500:].itertuples(index=False),
                                                     labels[-500:])):
        points.append({
            "row": len(features) - 500 + position if len(features) >= 500 else position,
            "input_energy_kw": round(float(row.feature_input_energy_kw), 2),
            "net_power_kw": round(float(row.net_power), 2),
            "cluster": int(label),
        })

    return {
        "data_status": "simulated_sample",
        "algorithm": "K-Means",
        "cluster_count": int(best_count),
        "silhouette_scores": {str(key): round(float(value), 4) for key, value in scores.items()},
        "profiles": profiles,
        "points": points,
    }
