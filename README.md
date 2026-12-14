# GreenTrack — Industrial Carbon, Energy &amp; AI Analytics

**Developer:** Dhruv Rathod
**GitHub:** [https://github.com/dhruvrathod45/GreenTrack](https://github.com/dhruvrathod45/GreenTrack)

GreenTrack is an intermediate-level full-stack and machine-learning project that demonstrates energy analytics, carbon estimation, supervised forecasting, anomaly detection and consumption pattern analysis using CSV datasets.

## Problem Statement

Industrial operations produce large volumes of energy and operating measurements. GreenTrack provides a clear dashboard and REST APIs for reviewing sample consumption data, estimating emissions and demonstrating explainable ML workflows.

> **Data transparency:** The supplied CSV files are simulated or sample telemetry. GreenTrack does not have access to real cement plant data and does not claim any verified industrial savings, production improvements or official carbon inventory.

## Key Features

- Overview of energy, emissions and available monthly trends.
- Daily and monthly electricity/fuel analysis with Recharts.
- Configurable illustrative carbon factors.
- Linear Regression baseline and Random Forest forecast.
- Chronological train/test split with MAE, RMSE and R².
- Isolation Forest anomaly detection.
- K-Means pattern grouping.
- Monthly sustainability reports and CSV download.

## Technology Stack

| Area | Technology |
| --- | --- |
| Frontend | React, Vite, React Router, Tailwind CSS, Recharts |
| Backend | Python, FastAPI, Pandas, NumPy |
| Machine learning | Scikit-learn, Joblib |
| Data | Existing local CSV files |
| Deployment | Docker and Docker Compose |

## Architecture

```text
CSV datasets
  -> Pandas data loading
  -> FastAPI calculation and ML endpoints
  -> React API service
  -> Dashboard pages and charts
```

No database or cloud service is required for the normal demo.

## Dataset and Calculations

The primary rich telemetry file is `backend/anomaly_detection_results.csv` (2514 rows). It contains electricity, natural-gas, power and precomputed efficiency fields, but no production-tonnage column.

Dataset audit: the rich CSV has 3 duplicate rows and no missing values in the loaded dataset. Selected measurement columns contain no negative values. The timestamped sample file has 11 observations, no duplicates and no missing values. Only the timestamped file provides usable chronological timestamps; the rich telemetry is ordered by CSV row for the experimental forecast.

The timestamped sample file is `backend/data.csv`. It contains 11 readings from 2023-01-01 at one-minute intervals. The application assumes each power reading represents one minute:

```text
Electricity kWh = net power kW / 60
Fuel kWh = (gas flow Nm3/h / 60) × 9.082 × 1.163
```

Carbon estimates use:

```text
Electricity CO2 kg = electricity kWh × configurable electricity factor
Fuel CO2 kg = fuel kWh × configurable fuel factor
Total CO2 kg = electricity CO2 + fuel CO2
```

The current project factors are **0.202 kg CO2/kWh** for both sources. These are editable illustrative assumptions, not authoritative emission factors.

Energy intensity is only calculated when the user supplies non-zero production tonnes:

```text
Energy per tonne = total energy kWh / production tonnes
```

## Machine Learning

- **Linear Regression:** baseline supervised model for input-energy prediction.
- **Random Forest Regressor:** nonlinear supervised main model.
- **Chronological split:** 80% earlier rows for training and 20% later rows for testing.
- **Measured held-out results:** Linear Regression MAE 21.06 kW, RMSE 140.56 kW, R² -0.0036; Random Forest MAE 23.87 kW, RMSE 146.02 kW, R² -0.0831. A mean DummyRegressor baseline reports MAE 20.07 kW, RMSE 140.31 kW and R² approximately 0.0.
- **Forecast status:** Experimental. Neither model is shown to outperform the mean baseline, and the rich telemetry has no real timestamps.
- **Isolation Forest:** flags unusual combinations of energy and operating measurements.
- **K-Means:** groups similar operating readings; silhouette scores guide cluster count selection.

Forecast features use prior-row lags and rolling averages, with no current-row target leakage.

## Installation

### Windows

Requirements:

- Python 3.11+
- Node.js 18+
- npm

```powershell
git clone https://github.com/dhruvrathod45/GreenTrack.git
cd GreenTrack

cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

cd ..\frontend
npm install
```

## Run

Start the backend:

```powershell
cd D:\GreenTrack\backend
python -m uvicorn main:app --reload --port 8000
```

Start the frontend:

```powershell
cd D:\GreenTrack\frontend
npm run dev -- --host 0.0.0.0
```

- Frontend: `http://localhost:5173`
- API: `http://localhost:8000`
- API documentation: `http://localhost:8000/docs`

Docker:

```powershell
docker compose up --build
```

## Project Structure

```text
backend/
  main.py
  test_main.py
  anomaly_detection_results.csv
  data.csv
  ml/
    preprocessing.py
    models.py
  models/
frontend/
  src/
    components/
    pages/
    services/
    App.jsx
docker-compose.yml
README.md
STUDENT_GUIDE.md
```

## Screenshots

Place verified screenshots in `screenshots/`:

- `screenshots/overview.png`
- `screenshots/energy-analytics.png`
- `screenshots/carbon-intelligence.png`
- `screenshots/ml-forecasting.png`
- `screenshots/anomaly-detection.png`
- `screenshots/sustainability-reports.png`

## Developer

**Dhruv Rathod**
B.Tech Computer Science and Engineering — Artificial Intelligence &amp; Machine Learning

GitHub: [https://github.com/dhruvrathod45](https://github.com/dhruvrathod45)
