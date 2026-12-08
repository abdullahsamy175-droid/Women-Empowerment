import { Link } from 'react-router-dom';

export default function Footer({ user }) {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <strong>Herfa</strong>
          <p>Food, crafts and care, made at home by women.</p>
        </div>
        <nav aria-label="Footer">
          <Link to="/">Home</Link>
          {user?.user_type === 'provider' ? <Link to="/listings">My shop</Link> : <Link to="/browse">Browse</Link>}
          {user ? <Link to="/orders">Orders</Link> : <Link to="/login">Log in</Link>}
        </nav>
        <small>© {new Date().getFullYear()} Herfa</small>
      </div>
    </footer>
  );
}
