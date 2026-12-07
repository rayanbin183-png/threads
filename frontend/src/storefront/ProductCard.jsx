import { finalPrice, money, placeholder } from './catalogUtils.js';

export function ProductCard({ product, onOpen, onCart, onWishlist, wished }) {
  return (
    <article className="catalog-card">
      <button
        className="catalog-image-button"
        onClick={() => onOpen(product)}
        aria-label={`View ${product.name}`}
      >
        <img src={product.images?.[0] || placeholder} alt={product.name} />
      </button>
      <div className="catalog-card-copy">
        <span className="eyebrow">{product.category?.name || 'THREADS ESSENTIAL'}</span>
        <h3>{product.name}</h3>
        <div className="catalog-card-price">
          <b>{money(finalPrice(product))}</b>
          {product.discount > 0 && <del>{money(product.price)}</del>}
        </div>
        <div className="catalog-card-actions">
          <button className="outline-button" onClick={() => onCart(product)}>
            Add to cart
          </button>
          <button
            className={`wishlist-button ${wished ? 'is-saved' : ''}`}
            aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            title={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            onClick={() => onWishlist(product)}
          >
            {wished ? '♥' : '♡'}
          </button>
        </div>
      </div>
    </article>
  );
}
