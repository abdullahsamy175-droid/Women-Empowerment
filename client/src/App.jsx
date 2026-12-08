import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import { useCart } from './cart.js';
import Header from './components/Header.jsx';
import Empty from './components/Empty.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import Browse from './pages/Browse.jsx';
import Login from './pages/Login.jsx';
import Cart from './pages/Cart.jsx';
import Orders from './pages/Orders.jsx';
import OrderDetail from './pages/OrderDetail.jsx';
import Sell from './pages/Sell.jsx';
import Listings from './pages/Listings.jsx';
import Slots from './pages/Slots.jsx';
import Documents from './pages/Documents.jsx';
import Admin from './pages/Admin.jsx';

// Holds the logged-in user and the cart, and maps URLs to pages.
export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!localStorage.getItem('token')); // wait for /auth/me before guarding routes
  const cart = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api('/auth/me').then(setUser).catch(() => localStorage.removeItem('token')).finally(() => setReady(true));
  }, []);

  // A provider waiting for verification gets the new status on the next page change, not only after logging in again.
  useEffect(() => {
    if (user?.user_type === 'provider' && user.verification_status !== 'accepted') api('/auth/me').then(setUser).catch(() => {});
  }, [location.pathname]);

  const logout = () => { localStorage.removeItem('token'); setUser(null); navigate('/'); };

  // Only lets in logged-in users of the given roles; others go to /login and come back after.
  const guard = (page, ...roles) => {
    if (!ready) return null;
    if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    if (roles.length && !roles.includes(user.user_type)) return <Navigate to="/" replace />;
    return page;
  };

  // Guests can fill a cart; they log in at checkout.
  const shopper = !user || user.user_type === 'customer';

  // Admins only use the dashboard: the shop pages send them there.
  const admin = user?.user_type === 'admin';
  const notAdmin = (page) => (admin ? <Navigate to="/admin" replace /> : page);

  return (
    <>
      <Header user={user} cartCount={shopper ? cart.count : null} onLogout={logout} />
      {/* The dashboard keeps its data while the admin moves between its sections. */}
      <main className={admin ? 'shell admin-shell' : 'shell'} key={admin ? 'admin' : location.pathname}>
        <Routes>
          <Route path="/" element={notAdmin(<Home user={user} />)} />
          <Route path="/browse" element={user?.user_type === 'provider' ? <Navigate to="/listings" replace /> : notAdmin(<Browse user={user} cart={cart} />)} />
          <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login onDone={setUser} />} />
          <Route path="/cart" element={shopper ? <Cart user={user} cart={cart} /> : <Navigate to="/" replace />} />
          <Route path="/orders" element={guard(notAdmin(<Orders user={user} />))} />
          <Route path="/orders/:id" element={guard(notAdmin(<OrderDetail user={user} />))} />
          <Route path="/sell" element={guard(<Sell user={user} />, 'provider')} />
          <Route path="/listings" element={guard(<Listings user={user} />, 'provider')} />
          <Route path="/listings/services/:id/slots" element={guard(<Slots user={user} />, 'provider')} />
          <Route path="/documents" element={guard(<Documents user={user} />, 'provider')} />
          <Route path="/admin/*" element={guard(<Admin />, 'admin')} />
          <Route path="*" element={<Empty title="Page not found">That link doesn't go anywhere. Use the menu above.</Empty>} />
        </Routes>
      </main>
      {!admin && <Footer user={user} />}
    </>
  );
}
