import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import CustomerDashboard from './components/customer/CustomerDashboard';
import MerchantLayout from './components/merchant/MerchantLayout';

export default function App() {
  return (
    <Router>
      <div className="font-sans min-h-screen text-slate-200">
        <div className="bg-aurora" />
        <Navbar />
        <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8 relative z-10">
          <Routes>
            <Route path="/" element={<CustomerDashboard />} />
            <Route path="/merchant/*" element={<MerchantLayout />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}
