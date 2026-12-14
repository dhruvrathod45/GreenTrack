export default function MetricCard({ title, value, unit, note }) {
  return (
    <article className="rounded-xl border border-emerald-400/20 bg-[#323546] p-5 shadow-lg">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</p>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold text-white">{value}</span>
        {unit && <span className="text-sm font-medium text-cyan-300">{unit}</span>}
      </div>
      {note && <p className="mt-3 text-xs leading-5 text-slate-400">{note}</p>}
    </article>
  );
}
