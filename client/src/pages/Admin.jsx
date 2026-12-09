import { useEffect, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { api } from '../api.js';
import Banner from '../components/Banner.jsx';
import Empty from '../components/Empty.jsx';
import { RowSkeletons } from '../components/Skeleton.jsx';
import { RANGES } from './admin/shared.jsx';
import Overview from './admin/Overview.jsx';
import Orders from './admin/Orders.jsx';
import Providers from './admin/Providers.jsx';
import ProviderProfile from './admin/ProviderProfile.jsx';
import Customers from './admin/Customers.jsx';
import CustomerProfile from './admin/CustomerProfile.jsx';
import Finance from './admin/Finance.jsx';
import Deliveries from './admin/Deliveries.jsx';
import OrderView from './admin/OrderView.jsx';
import { isLate } from '../orderSteps.js';

const icon = (d) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const MENU = [
  ['/admin', 'Overview', icon(<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>)],
  ['/admin/orders', 'Orders', icon(<><path d="M6 7h12l-1 13H7L6 7z" /><path d="M9 7a3 3 0 0 1 6 0" /></>)],
  ['/admin/deliveries', 'Deliveries', icon(<><path d="M3 6h11v10H3z" /><path d="M14 9h4l3 3v4h-7" /><circle cx="7" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>)],
  ['/admin/providers', 'Providers', icon(<><path d="M3 9l1.5-5h15L21 9" /><path d="M4 9v11h16V9" /><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0" /></>)],
  ['/admin/customers', 'Customers', icon(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></>)],
  ['/admin/finance', 'Finance', icon(<><path d="M12 3v18" /><path d="M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3 2 2.7 4.5 3 4.5 1.3 4.5 3-2 3-4.5 3-4.5-1.3-4.5-3" /></>)],
];
const TITLES = { '': 'Overview', orders: 'Orders', deliveries: 'Deliveries', providers: 'Providers', customers: 'Customers', finance: 'Finance' };

// Admin dashboard: a side menu and one section at a time. The data loads once and is shared by every section.
export default function Admin() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [range, setRange] = useState('all');
  const { pathname } = useLocation();
  const section = pathname.split('/')[2] ?? '';
  const isProfile = pathname.split('/').length > 3;

  const load = () => api('/admin/dashboard').then(setData).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);

  const waiting = data?.providers.filter((p) => p.verification_status === 'pending').length ?? 0;
  const late = data?.orders.filter(isLate).length ?? 0;
  const ctx = { data, range, reload: load, setError };

  return (
    <div className="admin">
      <aside className="admin-side">
        <nav aria-label="Dashboard">
          {MENU.map(([to, label, svg]) => (
            <NavLink key={to} to={to} end={to === '/admin'} className={({ isActive }) => `side-link${isActive ? ' on' : ''}`}>
              {svg}<span>{label}</span>
              {label === 'Providers' && waiting > 0 && <span className="badge" aria-label={`${waiting} waiting`}>{waiting}</span>}
              {label === 'Deliveries' && late > 0 && <span className="badge" aria-label={`${late} late`}>{late}</span>}
            </NavLink>
          ))}
        </nav>
        {data && <p className="side-note">Commission: <b>{Math.round(data.commission_rate * 1000) / 10}%</b> of each completed order</p>}
      </aside>

      <div className="admin-main">
        {!isProfile && (
          <div className="admin-head">
            <div>
              <p className="eyebrow">Admin dashboard</p>
              <h1>{TITLES[section] ?? 'Dashboard'}</h1>
            </div>
            {['', 'orders', 'deliveries', 'finance', 'providers', 'customers'].includes(section) && (
              <label className="range">
                <span className="sr-only">Date range</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
                <select value={range} onChange={(e) => setRange(e.target.value)}>
                  {RANGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </label>
            )}
          </div>
        )}
        <Banner msg={error && { error: true, text: error }} onClose={() => setError('')} />
        {!data ? <RowSkeletons count={4} /> : (
          <Routes>
            <Route index element={<Overview {...ctx} />} />
            <Route path="orders" element={<Orders {...ctx} />} />
            <Route path="orders/:id" element={<OrderView {...ctx} />} />
            <Route path="deliveries" element={<Deliveries {...ctx} />} />
            <Route path="providers" element={<Providers {...ctx} />} />
            <Route path="providers/:id" element={<ProviderProfile {...ctx} />} />
            <Route path="customers" element={<Customers {...ctx} />} />
            <Route path="customers/:id" element={<CustomerProfile {...ctx} />} />
            <Route path="finance" element={<Finance {...ctx} />} />
            <Route path="*" element={<Empty title="Page not found">Pick a section from the menu.</Empty>} />
          </Routes>
        )}
      </div>
    </div>
  );
}
