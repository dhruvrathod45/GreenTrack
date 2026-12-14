import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Analytics from './pages/Analytics';
import CarbonIntelligence from './pages/CarbonIntelligence';
import Forecasting from './pages/Forecasting';
import AnomalyDetection from './pages/AnomalyDetection';
import MonthlyReports from './pages/MonthlyReports';

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/energy" element={<Analytics />} />
          <Route path="/carbon" element={<CarbonIntelligence />} />
          <Route path="/forecast" element={<Forecasting />} />
          <Route path="/anomalies" element={<AnomalyDetection />} />
          <Route path="/reports" element={<MonthlyReports />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
