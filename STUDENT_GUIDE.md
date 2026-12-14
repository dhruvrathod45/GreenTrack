# GreenTrack Student Guide

## 1. Overall Architecture

GreenTrack uses a simple two-part architecture:

```text
React frontend -> HTTP API requests -> FastAPI -> Pandas / Scikit-learn -> CSV files
```

FastAPI prepares data and ML results. React does not calculate the important business formulas; it displays the API responses.

## 2. React and FastAPI Communication

The frontend uses `frontend/src/services/api.js`:

1. React calls `fetch`.
2. FastAPI receives the route.
3. Pandas reads or aggregates the CSV.
4. FastAPI returns JSON.
5. Recharts renders the JSON arrays.

Example route: `GET /api/overview`.

## 3. CSV Loading and Preprocessing

`backend/anomaly_detection_results.csv` contains 2514 rich telemetry rows. `backend/data.csv` contains 11 timestamped sample readings.

Pandas converts numeric columns and replaces invalid values with zero where needed. The richer CSV has no real timestamps and no production-tonnage column, so row order is used for the chronological ML demonstration and production is reported as unavailable.

## 4. Energy Consumption

For timestamped samples:

```text
Electricity kWh = net power kW / 60
Gas volume Nm3 = gas flow Nm3/h / 60
Fuel kWh = gas volume Nm3 * 9.082 * 1.163
Total energy kWh = electricity kWh + fuel kWh
```

The minute conversion assumes the readings represent one-minute samples.

## 5. CO2 Emissions

```text
Electricity emissions = electricity kWh * factor
Fuel emissions = fuel kWh * factor
Total emissions = electricity emissions + fuel emissions
```

The project uses configurable illustrative factors of 0.202 kg/kWh. They are demonstration assumptions, not authoritative emission factors.

## 6. Energy per Tonne

```text
Energy per tonne = total energy kWh / production tonnes
```

The project returns `None` when production is missing or zero. This prevents division by zero and avoids inventing production values.

## 7. Charts

FastAPI creates arrays of objects. React passes those arrays directly to Recharts:

- `LineChart`: trends over time.
- `BarChart`: source comparisons.
- `ScatterChart`: anomaly and cluster plots.

## 8. Linear Regression

- **Problem:** predict input energy from earlier energy and operating measurements.
- **Why suitable:** simple supervised baseline.
- **Input:** lag values, rolling average, gas flow, net power and efficiency.
- **Output:** predicted energy.
- **How it works:** fits a straight-line relationship between features and target.
- **Limitations:** may miss nonlinear relationships.
- **Example:** if earlier energy is 300 kW, a learned coefficient predicts the next value.

## 9. Random Forest Regression

- **Problem:** nonlinear future energy prediction.
- **Why suitable:** combines many decision trees and handles nonlinear patterns.
- **Input:** same prior-row features.
- **Output:** predicted energy.
- **How it works:** averages predictions from many randomised trees.
- **Limitations:** harder to explain than Linear Regression and may not extrapolate well.
- **Example:** several trees see high gas flow and produce high/medium/low estimates; the average is the forecast.

## 10. Train/Test Split

The model uses the first 80% of row order for training and the latest 20% for testing. This is a chronological split, so future rows are not used to train the model. The evaluation metrics are:

- **MAE:** average absolute prediction error.
- **RMSE:** error size that gives larger mistakes more influence.
- **R²:** how much target variation the model explains; negative values mean the model performs worse than predicting the target mean.

The held-out result is currently experimental: Linear Regression has MAE 21.06 kW, RMSE 140.56 kW and R² -0.0036; Random Forest has MAE 23.87 kW, RMSE 146.02 kW and R² -0.0831. A mean DummyRegressor baseline has MAE 20.07 kW, RMSE 140.31 kW and R² approximately 0.0. Therefore, neither model demonstrates reliable predictive improvement and should not be presented as a validated industrial forecast.

## 11. Isolation Forest

- **Problem:** identify unusual reading combinations.
- **Why suitable:** an unsupervised method that does not need labelled failure examples.
- **Input:** energy, output, energy delta, efficiency, gas flow and net power.
- **Output:** normal or anomaly label.
- **How it works:** random trees isolate unusual points with fewer splits.
- **Limitations:** an anomaly is not proof of failure.
- **Example:** a reading with normal power but extreme energy delta may be unusual.

Isolation Forest is fitted with scaled six-feature input and `contamination=0.03`, which tells it to mark about 3% of the sample as unusual. The current model identified 76 of 2514 rich rows. Example flagged rows include low-net-power, high-efficiency and extreme-energy-delta combinations. This is an unsupervised statistical label, not evidence of confirmed equipment failure.

## 12. K-Means Clustering

- **Problem:** group similar consumption patterns.
- **Why suitable:** simple unsupervised grouping.
- **Input:** input energy, gas flow and net power.
- **Output:** cluster number and relative consumption profile.
- **How it works:** StandardScaler places features on comparable scales, and K-Means assigns each reading to the nearest cluster centre.
- **Limitations:** cluster interpretation depends on the data and a chosen K.
- **Example:** three groups may represent lower, medium and higher relative energy readings.

The implementation tries 2, 3 and 4 clusters on a sample and saves the cluster count with the highest silhouette score.

In the current audit, 2 clusters received the highest silhouette score (`0.9822`, versus `0.9775` for 3 and `0.4246` for 4). The resulting groups contain 2507 high-energy readings and 7 low-energy readings. This high score does not prove operational usefulness; the small second group and the lack of timestamps or process labels require further domain validation.

## 13. Saved ML Models

Trained Joblib files are stored in `backend/models/`:

- `linear_energy.joblib`
- `random_forest_energy.joblib`
- `isolation_forest.joblib`
- `energy_kmeans.joblib`

The application loads existing models instead of retraining every time. If a model file is missing, it trains once and saves it.

## 14. Monthly Reports

The report API uses the timestamped sample CSV, calculates monthly energy and emissions, and lists previous-month totals. CSV download uses the same report data and streams a CSV file.

No PDF is used because CSV is simpler and reliable with the existing stack.

## 15. Running the Project

Backend:

```powershell
cd D:\GreenTrack\backend
python -m uvicorn main:app --reload --port 8000
```

Frontend:

```powershell
cd D:\GreenTrack\frontend
npm run dev -- --host 0.0.0.0
```

## 16. Interview Questions

**Why FastAPI?**
It provides clear, typed Python REST routes, automatic API documentation and good Pandas integration.

**Why is Random Forest used?**
It captures nonlinear relationships without complex neural-network training. It is easy to demonstrate and evaluate at undergraduate level.

**Why a chronological split?**
Forecasting must not train on future observations. A random split would leak future patterns into training.

**What is MAE?**
The average absolute difference between actual and predicted values.

**What is RMSE?**
It is the square root of average squared error and gives larger errors more impact.

**What is R²?**
It compares the model with a simple average prediction. Negative values indicate the model is worse than that baseline.

**Why Isolation Forest?**
It learns unusual combinations without labelled anomaly examples.

**Why does an anomaly not mean failure?**
The model detects statistical unusualness. Operational or engineering context is required to confirm failure.

**Why use K-Means?**
It is a straightforward clustering method for grouping similar operating readings.

**Why no database?**
The project only needs local CSV files, and adding a database would add setup and complexity beyond the project goals.

**Why are emission factors illustrative?**
The repository contains no verified electricity or fuel inventory factors, so no official carbon claim should be made.
