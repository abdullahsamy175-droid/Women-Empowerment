import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { KINDS } from '../kinds.js';
import ItemCard from '../components/ItemCard.jsx';
import Empty from '../components/Empty.jsx';
import PageHead from '../components/PageHead.jsx';
import Banner from '../components/Banner.jsx';
import { CardSkeletons } from '../components/Skeleton.jsx';

const NO_FILTERS = { category_id: '', min_price: '', max_price: '', sort: 'newest' };

export default function Browse({ user, cart }) {
  const [params] = useSearchParams();
  const [kind, setKind] = useState(() => (KINDS[params.get('kind')] ? params.get('kind') : 'food'));
  const [q, setQ] = useState('');
  const [items, setItems] = useState(null); // null = loading
  const [msg, setMsg] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [categories, setCategories] = useState([]);
  const k = KINDS[kind];

  // Filtering happens on the server (see ItemModel.search). The dropdown offers this tab's subcategories.
  useEffect(() => { api('/categories').then(setCategories).catch(() => {}); }, []);
  const parent = categories.find((c) => c.category_name === k.category);
  const subcategories = categories.filter((c) => parent && c.parent_category_id === parent.category_id);
  const filtered = q !== '' || Object.keys(NO_FILTERS).some((f) => filters[f] !== NO_FILTERS[f]);
  const filter = (name) => (e) => setFilters({ ...filters, [name]: e.target.value });
  const clear = () => { setQ(''); setFilters(NO_FILTERS); };

  useEffect(() => {
    setItems(null);
    let stale = false; // a slow earlier request must not overwrite newer results
    const t = setTimeout(() => api(`${k.path}?${new URLSearchParams({ q, ...filters })}`)
      .then((found) => { if (!stale) setItems(found); })
      .catch((e) => { if (!stale) { setItems([]); setMsg({ error: true, text: e.message }); } }), 250);
    return () => { stale = true; clearTimeout(t); };
  }, [kind, q, filters]);

  // Adding only fills the cart; the order is placed from the cart page.
  function add(item) {
    const result = cart.add(kind, item);
    if (result === 'max') return setMsg({ error: true, text: <>You already have all {item.stock_quantity} "{item.title}" in your cart. <Link to="/cart">View cart</Link></> });
    if (result === 'other-store') {
      const store = cart.lines[0].store_name;
      return setMsg({
        text: <>
          Your cart has items from {store}. One order can only come from one store.{' '}
          <span className="banner-actions">
            <button className="btn sm" onClick={() => { cart.add(kind, item, { replace: true }); setMsg({ text: <>Started a new cart with "{item.title}". <Link to="/cart">View cart</Link></> }); }}>
              Empty cart and add
            </button>
            <button className="btn ghost sm" onClick={() => setMsg(null)}>Keep my cart</button>
          </span>
        </>,
      });
    }
    setMsg({ text: <>Added "{item.title}" to your cart. <Link to="/cart">View cart</Link></> });
  }

  const canBuy = !user || user.user_type === 'customer';

  return (
    <>
      <PageHead eyebrow="Market" title="Browse" />

      <div className="toolbar">
        <div className="segmented" role="tablist">
          {Object.entries(KINDS).map(([key, v]) => (
            <button key={key} role="tab" aria-selected={kind === key} className={kind === key ? 'on' : ''} onClick={() => { setKind(key); setFilters({ ...filters, category_id: '' }); }}>{v.label}</button>
          ))}
        </div>
        <input className="search" type="search" placeholder={`Search ${k.label.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="filters">
        <select aria-label="Category" value={filters.category_id} onChange={filter('category_id')}>
          <option value="">All categories</option>
          {subcategories.map((c) => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}
        </select>
        <input type="number" min="0" aria-label="Minimum price in EGP" placeholder={kind === 'service' ? 'Min EGP / hr' : 'Min EGP'} value={filters.min_price} onChange={filter('min_price')} />
        <input type="number" min="0" aria-label="Maximum price in EGP" placeholder={kind === 'service' ? 'Max EGP / hr' : 'Max EGP'} value={filters.max_price} onChange={filter('max_price')} />
        <select aria-label="Sort by" value={filters.sort} onChange={filter('sort')}>
          <option value="newest">Newest first</option>
          <option value="price">Price: low to high</option>
          <option value="-price">Price: high to low</option>
        </select>
        {filtered && <button className="btn ghost sm" onClick={clear}>Clear filters</button>}
      </div>

      <Banner msg={msg} onClose={() => setMsg(null)} />

      {items === null ? <CardSkeletons /> : items.length ? (
        <div className="grid">
          {items.map((item, i) => (
            <ItemCard key={item[k.id]} item={item} kind={kind} index={i} onAdd={canBuy ? add : null} />
          ))}
        </div>
      ) : (
        <Empty title="Nothing here yet">
          {filtered ? `No ${k.label.toLowerCase()} match your search and filters. Try changing or clearing them.` : 'Verified providers have not listed anything in this category yet.'}
        </Empty>
      )}
    </>
  );
}
