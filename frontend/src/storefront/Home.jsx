import { FeaturedProducts } from './FeaturedProducts.jsx';
import letterTShirt from './letter-tshirt.svg';

export function Home({ api, user, go, notify }) {
  return (
    <main className="store-home-page">
      <section className="store-hero">
        <div className="editorial-hero-copy">
          <span className="eyebrow">FASHION THAT MOVES WITH YOU</span>
          <div className="editorial-hero-actions">
            <button className="black-button shop-button" onClick={() => go('shop')}>
              SHOP NOW
            </button>
            <button className="editorial-explore" onClick={() => go('shop')}>
              EXPLORE COLLECTION <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
        <div className="editorial-wordmark" aria-hidden="true">THREADS</div>
        <div className="editorial-collection-note">
          <span>NEW COLLECTION</span>
          <b>EVERYDAY<br />2026</b>
          <i />
        </div>
      </section>
      <section className="benefits">
        <div>
          ◉ &nbsp;100% Organic Cotton<small>Pure breathable combed fabric</small>
        </div>
        <div>
          ↗ &nbsp;Free Delivery<small>On every order across India</small>
        </div>
        <div>
          ◷ &nbsp;7-Day Easy Returns<small>Hassle-free size exchanges</small>
        </div>
        <div>
          ♧ &nbsp;Ethically Crafted<small>Sustainable supply chain</small>
        </div>
      </section>
      <section className="letter-tee-feature">
        <div className="letter-tee-copy">
          <span className="eyebrow">THE THREADS SIGNATURE</span>
          <h2>The T Mark Tee</h2>
          <p>A clean, confident T at the center of an everyday essential. Designed to make the letter unmistakably yours.</p>
          <button className="black-button" onClick={() => go('shop')}>EXPLORE THE T-SHIRT</button>
        </div>
        <div className="letter-tee-art">
          <img src={letterTShirt} alt="Cream T-shirt featuring a large burgundy letter T" />
        </div>
      </section>
      <section className="products" id="shop">
        <div className="section-title">
          <div>
            <span className="eyebrow">CURATED SELECTS</span>
            <h2>Featured T-Shirts</h2>
          </div>
          <button className="text-link" onClick={() => go('shop')}>
            VIEW ALL →
          </button>
        </div>
        <FeaturedProducts api={api} user={user} go={go} notify={notify} />
      </section>
      <section className="craft" id="about">
        <div>
          <span className="eyebrow">CRAFT &amp; MATERIAL</span>
          <h2>Heavyweight 240 GSM combed cotton. Built to never lose shape.</h2>
          <p>
            We spent two years perfecting our timeless silhouette, pre-shrunk wash formulas, and
            triple-stitched seams. The result is an essential foundation garment that keeps its
            structure through every wash.
          </p>
          <div className="stats">
            <b>
              240 GSM<small>Standard cotton</small>
            </b>
            <b>
              0% Shrink<small>Pre-shrunk</small>
            </b>
            <b>
              Reinforced<small>Double stitched</small>
            </b>
          </div>
        </div>
        <img
          src="https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80"
          alt="Close-up of cotton fabric"
        />
      </section>
    </main>
  );
}
