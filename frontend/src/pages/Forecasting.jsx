import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import MetricCard from '../components/MetricCard';
import { apiGet, apiPost } from '../services/api';

export default function Forecasting() {
  const [forecast, setForecast] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [horizon, setHorizon] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiGet('/api/ml/forecast')
      .then(setForecast)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  async function createPrediction(event) {
    event.preventDefault();
    setError('');
    try {
      const result = await apiPost('/api/ml/predict', { horizon: Number(horizon) });
      setPrediction(result);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (loading) return <div className="p-8 text-cyan-300">Training or loading forecast models...</div>;
  if (error) return <div className="m-8 rounded-lg border border-red-500/30 bg-red-950/30 p-5 text-red-200">{error}</div>;

  return (
    <div className="pb-20 md:pb-8">
      <div className="border-b border-white/10 px-6 py-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">ML forecasting</p>
        <h1 className="mt-2 text-2xl font-semibold">Chronological Energy Prediction</h1>
        <p className="mt-2 text-sm text-slate-400">
          80/20 chronological split. The CSV row order is used as the available time sequence.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Linear MAE" value={forecast.linear_regression.mae} unit="kW" />
        <MetricCard title="Linear R²" value={forecast.linear_regression.r2} unit="" />
        <MetricCard title="Random Forest MAE" value={forecast.random_forest.mae} unit="kW" />
        <MetricCard title="Random Forest R²" value={forecast.random_forest.r2} unit="" />
      </section>

      <div className="mx-6 mb-6 rounded-lg border border-amber-400/30 bg-amber-950/20 p-4 text-sm text-amber-100">
        <strong>Experimental forecasting.</strong> Dummy mean baseline — MAE {forecast.dummy_baseline?.mae ?? 'N/A'} kW,
        RMSE {forecast.dummy_baseline?.rmse ?? 'N/A'} kW, R² {forecast.dummy_baseline?.r2 ?? 'N/A'}.
        {' '}{forecast.status_reason}
      </div>

      <section className="grid grid-cols-1 gap-6 px-6 pb-6 xl:grid-cols-[2fr_1fr]">
        <article className="rounded-xl border border-white/10 bg-[#323546] p-5">
          <h2 className="mb-5 text-lg font-semibold">Held-out Actual vs Predicted</h2>
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={forecast.actual_vs_predicted}>
                <CartesianGrid stroke="#4b5563" strokeDasharray="3 3" />
                <XAxis dataKey="row" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#282A3A', border: '1px solid #475569' }} />
                <Legend />
                <Line type="monotone" dataKey="actual" name="Actual" stroke="#94a3b8" dot={false} />
                <Line type="monotone" dataKey="linear" name="Linear" stroke="#67e8f9" dot={false} />
                <Line type="monotone" dataKey="random_forest" name="Random Forest" stroke="#34d399" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-400 sm:grid-cols-4">
            <span>Linear RMSE: {forecast.linear_regression.rmse}</span>
            <span>Forest RMSE: {forecast.random_forest.rmse}</span>
            <span>Train rows: {forecast.split.train_rows}</span>
            <span>Test rows: {forecast.split.test_rows}</span>
          </div>
        </article>

        <aside className="rounded-xl border border-emerald-400/20 bg-[#323546] p-5">
          <h2 className="mb-4 text-lg font-semibold">Next-step Prediction</h2>
          <form onSubmit={createPrediction} className="space-y-4">
            <label className="block text-sm text-slate-300">
              Horizon (1–12 rows)
              <input
                type="number"
                min="1"
                max="12"
                value={horizon}
                onChange={(event) => setHorizon(event.target.value)}
                className="mt-2 w-full rounded border border-white/10 bg-[#282A3A] px-3 py-2"
              />
            </label>
            <button type="submit" className="w-full rounded bg-cyan-400 px-4 py-2 font-semibold text-[#282A3A]">
              Generate prediction
            </button>
          </form>

          {prediction && (
            <div className="mt-5 space-y-3">
              {prediction.random_forest.map((value, index) => (
                <div key={index} className="flex justify-between rounded bg-white/5 px-3 py-2 text-sm">
                  <span className="text-slate-400">Step {index + 1}</span>
                  <span className="font-semibold text-cyan-300">{value} kW</span>
                </div>
              ))}
              <p className="text-xs leading-5 text-slate-400">{prediction.note}</p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
}
