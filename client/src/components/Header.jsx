import { Link, NavLink } from 'react-router-dom';

export default function Header({ user, cartCount, onLogout }) {
  const provider = user?.user_type === 'provider';
  const admin = user?.user_type === 'admin';
  // Admins only have the dashboard, which has its own side menu.
  const tabs = admin ? [] : [['/', 'Home']];
  if (!provider && !admin) tabs.push(['/browse', 'Browse']); // providers manage their own shop; they don't shop the market
  if (user && !admin) tabs.push(['/orders', 'Orders']);
  if (provider) tabs.push(['/listings', 'My shop'], ['/documents', 'Documents']);

  return (
    <header className={admin ? 'topbar admin-topbar' : 'topbar'}>
      <div className="topbar-inner">
        <Link className="brand" to={admin ? '/admin' : '/'}>Herfa<span>.</span>{admin && <small className="brand-tag">Admin</small>}</Link>
        <nav className="tabs">
          {tabs.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => (isActive ? 'tab on' : 'tab')}>{label}</NavLink>
          ))}
        </nav>
        {cartCount !== null && (
          <NavLink to="/cart" className={({ isActive }) => (isActive ? 'tab on cart-link' : 'tab cart-link')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 7h12l-1 13H7L6 7z" /><path d="M9 7a3 3 0 0 1 6 0" />
            </svg>
            Cart{cartCount > 0 && <span className="badge" aria-label={`${cartCount} items`}>{cartCount}</span>}
          </NavLink>
        )}
        {user ? (
          <div className="who">
            <span className="avatar">{user.full_name?.[0]}</span>
            <span className="who-name">{user.full_name}<small>{user.user_type}</small></span>
            <button className="btn ghost" onClick={onLogout}>Log out</button>
          </div>
        ) : (
          <Link className="btn" to="/login">Log in</Link>
        )}
      </div>
    </header>
  );
}
