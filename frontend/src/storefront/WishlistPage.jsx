import { ProductCard } from './ProductCard.jsx';
import { finalPrice, money, placeholder } from './catalogUtils.js';

export function WishlistPage({ wishlist, user, go, openProduct, addToCart, api, refreshWishlist }) {
  return (
    <main className="catalog-page">
      <div className="catalog-page-heading">
        <div>
          <span className="eyebrow">SAVED FOR LATER</span>
          <h1>Your wishlist</h1>
        </div>
        <span>{wishlist.length} saved</span>
      </div>
      {!user ? (
        <div className="catalog-empty">
          <p>Sign in to see your wishlist.</p>
          <button className="black-button" onClick={() => go('login')}>
            Sign in
          </button>
        </div>
      ) : wishlist.length ? (
        <div className="catalog-grid">
          {wishlist.map((product) => (
            <article className="catalog-card" key={product._id}>
              <button
                className="catalog-image-button"
                onClick={() => product.isAvailable && openProduct(product)}
              >
                <img src={product.images?.[0] || placeholder} alt={product.name} />
              </button>
              <div className="catalog-card-copy">
                <span className="eyebrow">{product.category?.name || 'THREADS ESSENTIAL'}</span>
                <h3>{product.name}</h3>
                {product.isAvailable ? (
                  <div className="catalog-card-price">
                    <b>{money(finalPrice(product))}</b>
                  </div>
                ) : (
                  <b className="unavailable-text">Currently unavailable</b>
                )}
                <div className="catalog-card-actions">
                  {product.isAvailable && (
                    <button className="outline-button" onClick={() => addToCart(product)}>
                      Add to cart
                    </button>
                  )}
                  <button
                    className="text-link"
                    onClick={async () => {
                      await api(`/customer/wishlist/${product._id}`, { method: 'DELETE' });
                      refreshWishlist();
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="catalog-empty">
          <h2>Your wishlist is waiting</h2>
          <p>Save pieces you love and come back to them later.</p>
          <button className="black-button" onClick={() => go('shop')}>
            Explore products
          </button>
        </div>
      )}
    </main>
  );
}
