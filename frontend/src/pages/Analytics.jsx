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

export default function Analytics() {
  const [energy, setEnergy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiGet('/api/energy')
      .then(setEnergy)
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-cyan-300">Loading energy analytics...</div>;
  if (error) return <div className="m-8 rounded-lg border border-red-500/30 bg-red-950/30 p-5 text-red-200">{error}</div>;

  const latestDaily = energy.daily.at(-1);
  const latestMonthly = energy.monthly.at(-1);

  return (
    <div className="pb-20 md:pb-8">
      <div className="border-b border-white/10 px-6 py-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">Energy analytics</p>
        <h1 className="mt-2 text-2xl font-semibold">Consumption by Source and Period</h1>
        <p className="mt-2 text-sm text-slate-400">{energy.calculation_note}</p>
      </div>

      <section className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="Latest Daily Electricity" value={(latestDaily?.electricity_kwh ?? 0).toLocaleString()} unit="kWh" />
        <MetricCard title="Latest Daily Fuel" value={(latestDaily?.fuel_kwh ?? 0).toLocaleString()} unit="kWh" />
        <MetricCard title="Latest Month" value={(latestMonthly?.total_energy_kwh ?? 0).toLocaleString()} unit="kWh" />
        <MetricCard title="Latest Gas Volume" value={(latestDaily?.gas_nm3 ?? 0).toLocaleString()} unit="Nm³" />
      </section>

      <section className="grid grid-cols-1 gap-6 px-6 pb-6 xl:grid-cols-2">
        <article className="rounded-xl border border-white/10 bg-[#323546] p-5">
          <h2 className="mb-5 text-lg font-semibold">Daily Electricity and Fuel</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={energy.daily}>
                <CartesianGrid stroke="#4b5563" strokeDasharray="3 3" />
                <XAxis dataKey="date" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#282A3A', border: '1px solid #475569' }} />
                <Legend />
                <Bar dataKey="electricity_kwh" name="Electricity" fill="#67e8f9" />
                <Bar dataKey="fuel_kwh" name="Fuel" fill="#34d399" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="rounded-xl border border-white/10 bg-[#323546] p-5">
          <h2 className="mb-5 text-lg font-semibold">Monthly Total Consumption</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={energy.monthly}>
                <CartesianGrid stroke="#4b5563" strokeDasharray="3 3" />
                <XAxis dataKey="month" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#282A3A', border: '1px solid #475569' }} />
                <Line type="monotone" dataKey="total_energy_kwh" name="Total energy" stroke="#67e8f9" strokeWidth={3} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>
    </div>
  );
}
