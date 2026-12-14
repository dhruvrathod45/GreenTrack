from pathlib import Path

import numpy as np
import pandas as pd


DATA_DIRECTORY = Path(__file__).resolve().parent.parent
TELEMETRY_FILE = DATA_DIRECTORY / "anomaly_detection_results.csv"
TIME_SERIES_FILE = DATA_DIRECTORY / "data.csv"

GAS_FLOW_COLUMN = "Consommation gaz | Débit du gaz naturel moteur en Nm3/h"
NET_POWER_COLUMN = "Energie Moteur | Puissance électrique Brute en KW"


def load_telemetry() -> pd.DataFrame:
    """Load the existing CSV and convert known measurement columns to numbers."""
    data = pd.read_csv(TELEMETRY_FILE)
    data = data.copy()
    data["feature_input_energy_kw"] = pd.to_numeric(
        data.get("feature_input_energy_kw"), errors="coerce"
    )
    data["feature_output_energy_kw"] = pd.to_numeric(
        data.get("feature_output_energy_kw"), errors="coerce"
    )
    data["feature_energy_delta_kw"] = pd.to_numeric(
        data.get("feature_energy_delta_kw"), errors="coerce"
    )
    data["feature_total_efficiency_pct"] = pd.to_numeric(
        data.get("feature_total_efficiency_pct"), errors="coerce"
    )
    data["gas_flow"] = pd.to_numeric(data.get(GAS_FLOW_COLUMN), errors="coerce")
    data["net_power"] = pd.to_numeric(data.get(NET_POWER_COLUMN), errors="coerce")
    return data.fillna(0)


def build_forecast_dataset() -> tuple[pd.DataFrame, str, list[str]]:
    """
    Create features only from earlier rows.

    The sample CSV has no timestamps, so row order is used as chronology.
    Every lag and rolling value must come from previous rows to avoid leakage.
    """
    data = load_telemetry()
    data["lag_1_input"] = data["feature_input_energy_kw"].shift(1)
    data["lag_2_input"] = data["feature_input_energy_kw"].shift(2)
    data["rolling_3_input"] = (
        data["feature_input_energy_kw"].shift(1).rolling(window=3).mean()
    )
    data["lag_1_gas_flow"] = data["gas_flow"].shift(1)
    data["lag_1_net_power"] = data["net_power"].shift(1)
    data["lag_1_efficiency"] = data["feature_total_efficiency_pct"].shift(1)

    feature_columns = [
        "lag_1_input",
        "lag_2_input",
        "rolling_3_input",
        "lag_1_gas_flow",
        "lag_1_net_power",
        "lag_1_efficiency",
    ]
    target_column = "feature_input_energy_kw"

    model_data = data[feature_columns + [target_column]].dropna()
    model_data = model_data.replace([np.inf, -np.inf], np.nan).dropna()
    return model_data, target_column, feature_columns
