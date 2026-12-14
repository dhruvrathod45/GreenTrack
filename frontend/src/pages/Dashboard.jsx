import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import MetricCard from '../components/MetricCard';
import { apiGet } from '../services/api';

export default function Dashboard() {
  const [overview, setOverview] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [anomalies, setAnomalies] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      apiGet('/api/overview'),
      apiGet('/api/ml/forecast'),
      apiGet('/api/ml/anomalies'),
    ])
      .then(([overviewData, forecastData, anomalyData]) => {
        setOverview(overviewData);
        setForecast(forecastData);
        setAnomalies(anomalyData);
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="p-8 text-cyan-300">Loading GreenTrack overview...</div>;
  }

  if (error) {
    return <div className="m-8 rounded-lg border border-red-500/30 bg-red-950/30 p-5 text-red-200">{error}</div>;
  }

  return (
    <div className="pb-20 md:pb-8">
      <div className="border-b border-white/10 px-6 py-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">GreenTrack overview</p>
        <h1 className="mt-2 text-2xl font-semibold">Industrial Carbon &amp; Energy Analytics</h1>
        <p className="mt-2 text-sm text-slate-400">
          Demonstration results from the supplied CSV telemetry. Not verified plant data.
        </p>
      </div>

      <section className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Total Energy"
          value={overview.total_energy_consumption_kwh.toLocaleString()}
          unit="kWh"
          note="Latest cumulative electricity and fuel values."
        />
        <MetricCard
          title="Production Output"
          value="N/A"
          unit=""
          note={overview.production_status}
        />
        <MetricCard
          title="Estimated CO₂"
          value={overview.estimated_co2_kg.toLocaleString()}
          unit="kg"
          note="Illustrative configurable factor; no official inventory claim."
        />
        <MetricCard
          title="Energy per tonne"
          value={overview.energy_per_tonne_kwh ?? 'N/A'}
          unit={overview.energy_per_tonne_kwh ? 'kWh/t' : ''}
          note="Unavailable because the dataset has no production tonnage."
        />
      </section>

      <section className="grid grid-cols-1 gap-6 px-6 pb-6 xl:grid-cols-[2fr_1fr]">
        <article className="rounded-xl border border-white/10 bg-[#323546] p-5">
          <h2 className="mb-5 text-lg font-semibold">Monthly Energy Trend</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overview.monthly_energy_trend}>
                <CartesianGrid stroke="#4b5563" strokeDasharray="3 3" />
                <XAxis dataKey="month" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#282A3A', border: '1px solid #475569' }} />
                <Line type="monotone" dataKey="total_energy_kwh" stroke="#67e8f9" strokeWidth={3} dot />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="rounded-xl border border-emerald-400/20 bg-[#323546] p-5">
          <h2 className="mb-4 text-lg font-semibold">ML Summary</h2>
          <div className="space-y-4 text-sm">
            <div className="rounded-lg bg-white/5 p-4">
              <p className="text-slate-400">Random Forest R²</p>
              <p className="mt-1 text-xl font-bold text-cyan-300">
                {forecast.random_forest.r2}
              </p>
            </div>
            <div className="rounded-lg bg-white/5 p-4">
              <p className="text-slate-400">Anomalous readings</p>
              <p className="mt-1 text-xl font-bold text-amber-300">
                {anomalies.anomaly_count}
              </p>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                Unusual observations; not confirmed equipment failures.
              </p>
            </div>
          </div>
        </article>
      </section>

      <footer className="px-6 text-xs text-slate-500">
        GreenTrack · Developed by Dhruv Rathod
      </footer>
    </div>
  );
}
