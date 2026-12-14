import { useEffect, useState } from 'react';
import { apiGet, getReportCsvUrl } from '../services/api';

export default function MonthlyReports() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiGet('/api/reports')
      .then((data) => setReports(data.reports))
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-cyan-300">Generating monthly reports...</div>;
  if (error) return <div className="m-8 rounded-lg border border-red-500/30 bg-red-950/30 p-5 text-red-200">{error}</div>;

  return (
    <div className="pb-20 md:pb-8">
      <div className="flex flex-col gap-4 border-b border-white/10 px-6 py-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">Sustainability reports</p>
          <h1 className="mt-2 text-2xl font-semibold">Monthly Summary</h1>
          <p className="mt-2 text-sm text-slate-400">Actual calculations from available sample rows.</p>
        </div>
        <a
          href={getReportCsvUrl()}
          className="inline-flex items-center justify-center rounded bg-cyan-400 px-4 py-2 text-sm font-semibold text-[#282A3A]"
        >
          Download CSV
        </a>
      </div>

      <section className="space-y-6 p-6">
        {reports.map((report) => (
          <article key={report.month} className="rounded-xl border border-white/10 bg-[#323546] p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-slate-400">Reporting month</p>
                <h2 className="mt-1 text-xl font-semibold">{report.month}</h2>
              </div>
              {report.previous_month && (
                <div className="rounded border border-cyan-400/20 bg-cyan-400/5 px-3 py-2 text-xs text-slate-300">
                  Previous month: {report.previous_month.month} — {report.previous_month.total_energy_kwh} kWh
                </div>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded bg-[#282A3A] p-4">
                <p className="text-xs text-slate-400">Energy</p>
                <p className="mt-2 font-semibold">{report.total_energy_kwh} kWh</p>
              </div>
              <div className="rounded bg-[#282A3A] p-4">
                <p className="text-xs text-slate-400">Production</p>
                <p className="mt-2 font-semibold">{report.total_production_tonnes ?? 'N/A'}</p>
              </div>
              <div className="rounded bg-[#282A3A] p-4">
                <p className="text-xs text-slate-400">Estimated CO₂</p>
                <p className="mt-2 font-semibold">{report.estimated_co2_kg} kg</p>
              </div>
              <div className="rounded bg-[#282A3A] p-4">
                <p className="text-xs text-slate-400">Energy intensity</p>
                <p className="mt-2 font-semibold">{report.energy_per_tonne_kwh ?? 'N/A'}</p>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="mb-2 text-sm font-semibold text-cyan-300">Observations</h3>
              <ul className="space-y-1 text-sm text-slate-300">
                {report.observations.map((observation) => (
                  <li key={observation}>• {observation}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
