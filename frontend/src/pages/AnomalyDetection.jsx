import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import MetricCard from '../components/MetricCard';
import { apiGet } from '../services/api';

export default function AnomalyDetection() {
  const [anomalies, setAnomalies] = useState(null);
  const [clusters, setClusters] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([apiGet('/api/ml/anomalies'), apiGet('/api/ml/clusters')])
      .then(([anomalyData, clusterData]) => {
        setAnomalies(anomalyData);
        setClusters(clusterData);
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-cyan-300">Detecting anomalies and consumption patterns...</div>;
  if (error) return <div className="m-8 rounded-lg border border-red-500/30 bg-red-950/30 p-5 text-red-200">{error}</div>;

  const normalPoints = anomalies.points.filter((point) => !point.is_anomaly);
  const anomalyPoints = anomalies.points.filter((point) => point.is_anomaly);
  const clusterSummary = clusters.profiles.map((profile) => ({
    cluster: profile.relative_group,
    readings: profile.reading_count,
  }));

  return (
    <div className="pb-20 md:pb-8">
      <div className="border-b border-white/10 px-6 py-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-300">Anomaly detection &amp; patterns</p>
        <h1 className="mt-2 text-2xl font-semibold">Isolation Forest and K-Means</h1>
        <p className="mt-2 text-sm text-slate-400">{anomalies.explanation}</p>
      </div>

      <section className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-3">
        <MetricCard title="Normal Readings" value={anomalies.normal_count} unit="rows" />
        <MetricCard title="Anomalous Readings" value={anomalies.anomaly_count} unit="rows" />
        <MetricCard title="K-Means Groups" value={clusters.cluster_count} unit="clusters" note="Selected using silhouette scores." />
      </section>

      <section className="grid grid-cols-1 gap-6 px-6 pb-6 xl:grid-cols-2">
        <article className="rounded-xl border border-white/10 bg-[#323546] p-5">
          <h2 className="mb-5 text-lg font-semibold">Energy vs Net Power</h2>
          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid stroke="#4b5563" strokeDasharray="3 3" />
                <XAxis type="number" dataKey="net_power_kw" name="Net power" stroke="#94a3b8" />
                <YAxis type="number" dataKey="input_energy_kw" name="Input energy" stroke="#94a3b8" />
                <ZAxis range={[20, 20]} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ background: '#282A3A', border: '1px solid #475569' }} />
                <Scatter name="Normal" data={normalPoints} fill="#67e8f9" />
                <Scatter name="Anomaly" data={anomalyPoints} fill="#f59e0b" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="rounded-xl border border-white/10 bg-[#323546] p-5">
          <h2 className="mb-5 text-lg font-semibold">Consumption Pattern Groups</h2>
          <p className="mb-4 text-xs leading-5 text-slate-400">
            Silhouette score supports statistical separation only. Cluster usefulness still requires operating-context review.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={clusterSummary}>
                <CartesianGrid stroke="#4b5563" strokeDasharray="3 3" />
                <XAxis dataKey="cluster" stroke="#94a3b8" />
                <YAxis stroke="#94a3b8" />
                <Tooltip contentStyle={{ background: '#282A3A', border: '1px solid #475569' }} />
                <Bar dataKey="readings" name="Readings" fill="#34d399" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-2">
            {clusters.profiles.map((profile) => (
              <div key={profile.cluster} className="flex justify-between rounded bg-white/5 px-3 py-2 text-xs">
                <span className="capitalize text-slate-300">{profile.relative_group} consumption</span>
                <span className="text-cyan-300">{profile.average_input_energy_kw} kW avg.</span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
}
