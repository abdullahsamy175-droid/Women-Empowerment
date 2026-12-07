import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { DELIVERY_FEE, KINDS } from '../kinds.js';
import { DOC_TYPES } from '../docTypes.js';
import ItemCard from '../components/ItemCard.jsx';

const CATEGORIES = {
  food: ['molokhia-with-rice', 'Home-cooked meals and sweets, made to order.'],
  craft: ['crochet-blanket', 'Crochet, knitting and beadwork made by hand.'],
  service: ['kitchen-deep-clean', 'Cleaning and help at home, booked by the hour.'],
};

const STEPS = [
  ['Pick', 'Browse food, crafts and home services from verified providers.'],
  ['Order', 'Add to your cart, choose an address and check out. One store per order.'],
  ['Follow', 'Track your order from pending to completed.'],
];

const SELLER_STEPS = [
  ['Create a store', 'Sign up, choose "Sell" and name your store.'],
  ['Get verified', `Upload your documents (${Object.values(DOC_TYPES).join(', ').toLowerCase()}). An admin reviews them.`],
  ['Start selling', 'List food, crafts or services and accept orders from home.'],
];

const FAQ = [
  ['Who is selling?', 'Women working from home. An admin checks a provider’s documents before she can list anything.'],
  ['How much is delivery?', `${DELIVERY_FEE} EGP per order with food or crafts. Services have no delivery fee.`],
  ['Can I order from two stores at once?', 'No. One order comes from one store, so place a separate order for each.'],
  ['Can I cancel an order?', 'Yes, while it is still pending.'],
  ['How do I book a service?', 'Add it to your cart and pick one of the provider’s free time slots at checkout.'],
];

function Steps({ steps }) {
  return (
    <ol className="cats how">
      {steps.map(([title, text], i) => (
        <li key={title} className="panel">
          <p className="eyebrow">Step {i + 1}</p>
          <h3>{title}</h3>
          <p className="lede">{text}</p>
        </li>
      ))}
    </ol>
  );
}

export default function Home({ user }) {
  const [crafts, setCrafts] = useState([]);
  // The section is extra: if the request fails or nothing is listed, it just isn't shown.
  useEffect(() => { api(KINDS.craft.path).then((items) => setCrafts(items.slice(0, 3))).catch(() => {}); }, []);

  return (
    <>
      <section className="hero">
        <img src="/images/hero.webp" alt="A woman working on her laptop at her kitchen table" width="736" height="414" />
        <div className="hero-copy">
          <p className="eyebrow">Made at home, sold direct</p>
          <h1>Order from the women who make it.</h1>
          <p className="lede">Every listing comes from a verified home-based provider. Pick a category, search, and order straight from the maker.</p>
          <div className="hero-actions">
            <Link className="btn" to="/browse">Browse the market</Link>
            {!user && <Link className="btn ghost" to="/login">Start selling</Link>}
          </div>
        </div>
      </section>

      <section className="home-section">
        <h2>Shop by category</h2>
        <div className="cats">
          {Object.entries(CATEGORIES).map(([kind, [img, text]]) => (
            <Link key={kind} className="item" to={`/browse?kind=${kind}`}>
              <img src={`/images/${img}.webp`} alt="" />
              <div className="item-body">
                <h3>{KINDS[kind].label}</h3>
                <p className="desc">{text}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {crafts.length > 0 && (
        <section className="home-section">
          <div className="section-head">
            <h2>Handmade picks</h2>
            <Link to="/browse?kind=craft">See all crafts</Link>
          </div>
          <div className="cats">
            {crafts.map((item, i) => <ItemCard key={item.craft_item_id} item={item} kind="craft" index={i} />)}
          </div>
        </section>
      )}

      <section className="home-section">
        <h2>How it works</h2>
        <Steps steps={STEPS} />
      </section>

      <section className="home-section">
        <h2>Sell from home</h2>
        <Steps steps={SELLER_STEPS} />
        {!user && <p><Link className="btn" to="/login">Open your store</Link></p>}
      </section>

      <section className="home-section">
        <h2>Common questions</h2>
        <div className="rows">
          {FAQ.map(([q, a]) => (
            <details key={q} className="faq">
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
