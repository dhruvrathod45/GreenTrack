import { Link, useLocation } from 'react-router-dom';

const navigation = [
  { path: '/', label: 'Overview', icon: 'dashboard' },
  { path: '/energy', label: 'Energy Analytics', icon: 'bolt' },
  { path: '/carbon', label: 'Carbon Intelligence', icon: 'eco' },
  { path: '/forecast', label: 'ML Forecasting', icon: 'ssid_chart' },
  { path: '/anomalies', label: 'Anomaly Detection', icon: 'warning' },
  { path: '/reports', label: 'Sustainability Reports', icon: 'description' },
];

export default function Layout({ children }) {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-[#282A3A] text-white">
      <header className="fixed left-0 top-0 z-50 flex h-16 w-full items-center justify-between border-b border-white/10 bg-[#282A3A] px-6">
        <Link to="/" className="leading-tight">
          <span className="block text-xl font-black tracking-tight text-cyan-300">GreenTrack</span>
          <span className="block text-[9px] uppercase tracking-[0.16em] text-slate-400">
            Industrial Carbon, Energy &amp; AI Analytics
          </span>
        </Link>
        <span className="hidden text-xs text-slate-400 sm:block">Developed by Dhruv Rathod</span>
      </header>

      <aside className="fixed left-0 top-16 hidden h-[calc(100vh-64px)] w-[240px] border-r border-white/10 bg-[#323546] md:block">
        <nav className="flex flex-col py-4">
          {navigation.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-6 py-4 text-sm transition-colors ${
                  active
                    ? 'border-l-4 border-cyan-400 bg-cyan-400/10 text-cyan-300'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <nav className="fixed bottom-0 left-0 z-40 grid h-16 w-full grid-cols-6 border-t border-white/10 bg-[#323546] md:hidden">
        {navigation.map((item) => {
          const active = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center px-1 text-center text-[8px] ${
                active ? 'text-cyan-300' : 'text-slate-400'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">{item.icon}</span>
              {item.label.replace(' Analytics', '').replace(' Intelligence', '').replace(' Detection', '')}
            </Link>
          );
        })}
      </nav>

      <main className="min-h-[calc(100vh-64px)] pt-16 md:ml-[240px]">
        {children}
      </main>
    </div>
  );
}
