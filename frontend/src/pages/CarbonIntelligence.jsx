import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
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
import { apiGet } from '../services/api';

export default function CarbonIntelligence() {
  const [carbon, setCarbon] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiGet('/api/carbon')
      .then(setCarbon)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-cyan-300">Loading carbon intelligence...</div>;
  if (error) return <div className="m-8 rounded-lg border border-red-500/30 bg-red-950/30 p-5 text-red-200">{error}</div>;

  const sourceData = [
    { source: 'Electricity', emissions_kg: carbon.electricity_emissions_kg },
    { source: 'Fuel', emissions_kg: carbon.fuel_emissions_kg },
  ];

  return (
    <div className="pb-20 md:pb-8">
      <div className="border-b border-white/10 px-6 py-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">Carbon intelligence</p>
        <h1 className="mt-2 text-2xl font-semibold">Estimated Emissions by Source</h1>
        <p className="mt-2 text-sm text-slate-400">{carbon.assumption}</p>
      </div>

      <section className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Electricity Emissions" value={carbon.electricity_emissions_kg.toLocaleString()} unit="kg CO₂" />
        <MetricCard title="Fuel Emissions" value={carbon.fuel_emissions_kg.toLocaleString()} unit="kg CO₂" />
        <MetricCard title="Total Estimated CO₂" value={carbon.total_emissions_kg.toLocaleString()} unit="kg" />
        <MetricCard title="Emissions per tonne" value={carbon.emissions_per_tonne_kg ?? 'N/A'} unit={carbon.emissions_per_tonne_kg ? 'kg/t' : ''} />
      </section>

      <section className="grid grid-cols-1 gap-6 px-6 pb-6 xl:grid-cols-2">
        <article className="rounded-xl border border-white/10 bg-[#323546] p-5">
          <h2 className="mb-5 text-lg font-semibold">Emissions by Source</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sourceData}>
                <CartesianGrid stroke="#4b5563" strokeDasharray="3 3" />
                <XAxis dataKey="source" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#282A3A', border: '1px solid #475569' }} />
                <Legend />
                <Bar dataKey="emissions_kg" name="Estimated kg CO₂" fill="#34d399" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="rounded-xl border border-white/10 bg-[#323546] p-5">
          <h2 className="mb-5 text-lg font-semibold">Monthly Carbon Trend</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={carbon.monthly_trend}>
                <CartesianGrid stroke="#4b5563" strokeDasharray="3 3" />
                <XAxis dataKey="month" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#282A3A', border: '1px solid #475569' }} />
                <Line type="monotone" dataKey="total_emissions_kg" name="Total CO₂ kg" stroke="#67e8f9" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-4 text-xs leading-5 text-slate-400">
            Electricity factor: {carbon.electricity_emission_factor} kg/kWh. Fuel factor: {carbon.fuel_emission_factor} kg/kWh.
          </p>
        </article>
      </section>
    </div>
  );
}
