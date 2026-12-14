from io import StringIO
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from ml.models import (
    create_energy_clusters,
    detect_anomalies,
    ensure_forecast_models,
    predict_future_energy,
)


DATA_DIRECTORY = Path(__file__).resolve().parent
TELEMETRY_FILE = DATA_DIRECTORY / "anomaly_detection_results.csv"
TIME_SERIES_FILE = DATA_DIRECTORY / "data.csv"

# Configurable illustrative factors, not official inventory factors.
ELECTRICITY_EMISSION_FACTOR_KG_PER_KWH = 0.202
FUEL_EMISSION_FACTOR_KG_PER_KWH = 0.202
PCI_CONSTANT = 9.082
THERMIE_TO_KWH = 1.163
FUEL_KWH_PER_NM3 = PCI_CONSTANT * THERMIE_TO_KWH

ELECTRICITY_COLUMN = "Consommation Auxiliare | Energie éléctrique en KWh"
FUEL_KWH_COLUMN = "Natural Gas Consumption (kWh)"
GAS_FLOW_COLUMN = "Consommation gaz | Débit du gaz naturel moteur en Nm3/h"
NET_POWER_COLUMN = "Energie Moteur | Puissance électrique Brute en KW"
SAMPLE_GAS_COLUMN = "Débit du gaz naturel moteur en Nm3/h"
SAMPLE_NET_POWER_COLUMN = "Puissance électrique nette"


app = FastAPI(
    title="GreenTrack",
    description="Industrial Carbon, Energy and AI Analytics",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ForecastRequest(BaseModel):
    horizon: int = Field(default=1, ge=1, le=12)


def load_csv(file_path: Path) -> pd.DataFrame:
    if not file_path.exists():
        raise HTTPException(status_code=500, detail=f"Data file not found: {file_path.name}")
    if file_path == TIME_SERIES_FILE:
        try:
            return pd.read_csv(file_path, encoding="latin-1")
        except Exception:
            pass
    # Try normal UTF-8 first, then the Windows-encoded sample CSV.
    for encoding in ("utf-8-sig", "latin-1"):
        try:
            return pd.read_csv(file_path, encoding=encoding)
        except Exception:
            continue
    raise HTTPException(status_code=500, detail=f"Could not read {file_path.name}")


def safe_number(value) -> float:
    try:
        number = float(value)
        return number if pd.notna(number) else 0.0
    except (TypeError, ValueError):
        return 0.0


def energy_per_tonne(total_energy_kwh: float, production_tonnes) -> float | None:
    if production_tonnes is None:
        return None
    production_tonnes = safe_number(production_tonnes)
    if production_tonnes <= 0:
        return None
    return round(total_energy_kwh / production_tonnes, 2)


def calculate_emissions(electricity_kwh: float, fuel_kwh: float) -> dict:
    electricity_emissions = electricity_kwh * ELECTRICITY_EMISSION_FACTOR_KG_PER_KWH
    fuel_emissions = fuel_kwh * FUEL_EMISSION_FACTOR_KG_PER_KWH
    return {
        "electricity_emissions_kg": round(electricity_emissions, 2),
        "fuel_emissions_kg": round(fuel_emissions, 2),
        "total_emissions_kg": round(electricity_emissions + fuel_emissions, 2),
    }


def get_main_totals() -> tuple[float, float]:
    data = load_csv(TELEMETRY_FILE)
    if data.empty:
        return 0.0, 0.0
    # These columns are cumulative in the supplied telemetry; use the latest row.
    electricity_kwh = safe_number(data[ELECTRICITY_COLUMN].dropna().iloc[-1])
    fuel_kwh = safe_number(data[FUEL_KWH_COLUMN].dropna().iloc[-1])
    return electricity_kwh, fuel_kwh


def build_time_series() -> tuple[pd.DataFrame, pd.DataFrame]:
    data = load_csv(TIME_SERIES_FILE)
    if "Time" not in data.columns:
        return pd.DataFrame(), pd.DataFrame()

    data["Time"] = pd.to_datetime(data["Time"], errors="coerce")
    data = data.dropna(subset=["Time"])
    gas_column = data.columns[1]
    net_power_column = data.columns[2]
    data[gas_column] = pd.to_numeric(data[gas_column], errors="coerce").fillna(0)
    data[net_power_column] = pd.to_numeric(data[net_power_column], errors="coerce").fillna(0)

    # The sample timestamps are one minute apart.
    data["electricity_kwh"] = data[net_power_column] / 60.0
    data["gas_nm3"] = data[gas_column] / 60.0
    data["fuel_kwh"] = data["gas_nm3"] * FUEL_KWH_PER_NM3
    data["total_energy_kwh"] = data["electricity_kwh"] + data["fuel_kwh"]
    data["date"] = data["Time"].dt.strftime("%Y-%m-%d")
    data["month"] = data["Time"].dt.strftime("%Y-%m")

    daily = data.groupby("date", as_index=False)[
        ["electricity_kwh", "gas_nm3", "fuel_kwh", "total_energy_kwh"]
    ].sum()
    monthly = data.groupby("month", as_index=False)[
        ["electricity_kwh", "gas_nm3", "fuel_kwh", "total_energy_kwh"]
    ].sum()
    return daily, monthly


@app.get("/api/health")
def health():
    return {"status": "ok", "project": "GreenTrack"}


@app.get("/api/overview")
def overview(production_tonnes: float | None = None):
    electricity_kwh, fuel_kwh = get_main_totals()
    total_energy = electricity_kwh + fuel_kwh
    emissions = calculate_emissions(electricity_kwh, fuel_kwh)
    daily, monthly = build_time_series()
    intensity = energy_per_tonne(total_energy, production_tonnes)
    emissions_per_tonne = (
        round(emissions["total_emissions_kg"] / production_tonnes, 2)
        if production_tonnes is not None and production_tonnes > 0
        else None
    )

    monthly_trend = [
        {
            "month": row["month"],
            "total_energy_kwh": round(safe_number(row["total_energy_kwh"]), 2),
        }
        for _, row in monthly.iterrows()
    ]

    return {
        "data_status": "simulated_sample",
        "total_energy_consumption_kwh": round(total_energy, 2),
        "production_output_tonnes": (
            round(production_tonnes, 2)
            if production_tonnes is not None and production_tonnes > 0
            else None
        ),
        "estimated_co2_kg": emissions["total_emissions_kg"],
        "energy_per_tonne_kwh": intensity,
        "emissions_per_tonne_kg": emissions_per_tonne,
        "production_status": (
            "No production-tonnage column exists in the supplied dataset."
            if production_tonnes is None
            else (
                "Production tonnage must be greater than zero."
                if production_tonnes <= 0
                else "Production tonnage supplied for this demonstration calculation."
            )
        ),
        "monthly_energy_trend": monthly_trend,
    }


@app.get("/api/energy")
def energy():
    daily, monthly = build_time_series()
    daily_data = [
        {
            "date": row["date"],
            "electricity_kwh": round(safe_number(row["electricity_kwh"]), 2),
            "fuel_kwh": round(safe_number(row["fuel_kwh"]), 2),
            "gas_nm3": round(safe_number(row["gas_nm3"]), 2),
            "total_energy_kwh": round(safe_number(row["total_energy_kwh"]), 2),
        }
        for _, row in daily.iterrows()
    ]
    monthly_data = [
        {
            "month": row["month"],
            "electricity_kwh": round(safe_number(row["electricity_kwh"]), 2),
            "fuel_kwh": round(safe_number(row["fuel_kwh"]), 2),
            "gas_nm3": round(safe_number(row["gas_nm3"]), 2),
            "total_energy_kwh": round(safe_number(row["total_energy_kwh"]), 2),
        }
        for _, row in monthly.iterrows()
    ]
    return {
        "data_status": "simulated_sample",
        "calculation_note": "Power kW is divided by 60 because each sample is one minute.",
        "daily": daily_data,
        "monthly": monthly_data,
    }


@app.get("/api/carbon")
def carbon(production_tonnes: float | None = None):
    electricity_kwh, fuel_kwh = get_main_totals()
    emissions = calculate_emissions(electricity_kwh, fuel_kwh)
    daily, monthly = build_time_series()
    monthly_trend = []
    for _, row in monthly.iterrows():
        month_electricity = safe_number(row["electricity_kwh"])
        month_fuel = safe_number(row["fuel_kwh"])
        month_emissions = calculate_emissions(month_electricity, month_fuel)
        monthly_trend.append({
            "month": row["month"],
            "total_emissions_kg": month_emissions["total_emissions_kg"],
        })

    emissions_per_tonne = (
        round(emissions["total_emissions_kg"] / production_tonnes, 2)
        if production_tonnes is not None and production_tonnes > 0
        else None
    )
    return {
        "data_status": "simulated_sample",
        "assumption": "Illustrative configurable factors, not official inventory factors.",
        "electricity_kwh": round(electricity_kwh, 2),
        "fuel_kwh": round(fuel_kwh, 2),
        "electricity_emission_factor": ELECTRICITY_EMISSION_FACTOR_KG_PER_KWH,
        "fuel_emission_factor": FUEL_EMISSION_FACTOR_KG_PER_KWH,
        **emissions,
        "emissions_per_tonne_kg": emissions_per_tonne,
        "monthly_trend": monthly_trend,
    }


@app.get("/api/ml/forecast")
def forecast():
    result = ensure_forecast_models()
    return result


@app.post("/api/ml/predict")
def predict(request: ForecastRequest):
    ensure_forecast_models()
    return predict_future_energy(request.horizon)


@app.get("/api/ml/anomalies")
def anomalies():
    return detect_anomalies()


@app.get("/api/ml/clusters")
def clusters():
    return create_energy_clusters()


@app.get("/api/reports")
def monthly_reports(production_tonnes: float | None = None):
    _, monthly = build_time_series()
    reports = []
    for index, row in monthly.iterrows():
        total_energy = safe_number(row["total_energy_kwh"])
        month_emissions = calculate_emissions(
            safe_number(row["electricity_kwh"]),
            safe_number(row["fuel_kwh"]),
        )
        previous = None
        if index > 0:
            previous_row = monthly.iloc[index - 1]
            previous = {
                "month": previous_row["month"],
                "total_energy_kwh": round(safe_number(previous_row["total_energy_kwh"]), 2),
            }

        reports.append({
            "month": row["month"],
            "total_energy_kwh": round(total_energy, 2),
            "total_production_tonnes": round(production_tonnes, 2)
            if production_tonnes is not None and production_tonnes > 0
            else None,
            "estimated_co2_kg": month_emissions["total_emissions_kg"],
            "energy_per_tonne_kwh": energy_per_tonne(total_energy, production_tonnes),
            "previous_month": previous,
            "observations": [
                "The report uses only rows present in the timestamped sample CSV.",
                "Emission values use configurable illustrative factors.",
                "No verified production tonnage was found in the supplied dataset.",
            ],
        })

    return {"data_status": "simulated_sample", "reports": reports}


@app.get("/api/reports/csv")
def monthly_report_csv(production_tonnes: float | None = None):
    report_data = monthly_reports(production_tonnes)
    rows = [
        {
            "month": report["month"],
            "total_energy_kwh": report["total_energy_kwh"],
            "total_production_tonnes": report["total_production_tonnes"] or "",
            "estimated_co2_kg": report["estimated_co2_kg"],
            "energy_per_tonne_kwh": report["energy_per_tonne_kwh"] or "",
        }
        for report in report_data["reports"]
    ]
    output = StringIO()
    pd.DataFrame(rows).to_csv(output, index=False)
    return StreamingResponse(
        iter([output.getvalue().encode("utf-8")]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=greentrack-monthly-report.csv"},
    )
