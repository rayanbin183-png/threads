import { ProductCard } from './ProductCard.jsx';
import { finalPrice, money, placeholder } from './catalogUtils.js';

export function ShopPage({
  listing,
  coupons,
  searchText,
  setSearchText,
  setFilters,
  filters,
  categories,
  busy,
  openProduct,
  addToCart,
  toggleWishlist,
  wishedIds,
}) {
  return (
    <main className="catalog-page">
      <div className="catalog-page-heading">
        <div>
          <span className="eyebrow">THE THREADS COLLECTION</span>
          <h1>Shop all</h1>
          <p>Everyday pieces, made to be worn on repeat.</p>
        </div>
        <span>{listing.total} pieces</span>
      </div>
      {coupons.length > 0 && <section className="store-coupons" aria-label="Available coupons">
        <div className="store-coupons-heading"><span className="eyebrow">A LITTLE EXTRA</span><h2>Available coupons</h2></div>
        <div className="store-coupon-list">{coupons.map((coupon) => <article className="store-coupon-card" key={coupon._id}>
          <div><b>{coupon.discountPercent}% OFF</b><p>{coupon.description || 'Save on your next THREADS order.'}</p><small>{Number(coupon.minOrderAmount) ? `On orders above ${money(coupon.minOrderAmount)}` : 'No minimum order'} · Expires {new Date(coupon.expiresAt).toLocaleDateString()}</small></div>
          <span className="store-coupon-code" aria-label={`Coupon code ${coupon.code}`}>{coupon.code}</span>
        </article>)}</div>
      </section>}
      <form
        className="shop-search-form"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters((current) => ({ ...current, search: searchText.trim(), page: 1 }));
        }}
      >
        <div className="catalog-search">
          <span>⌕</span>
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search products"
            aria-label="Search products"
          />
          <button type="submit">Search</button>
          <button
            type="button"
            onClick={() => {
              setSearchText('');
              setFilters((current) => ({ ...current, search: '', page: 1 }));
            }}
          >
            Clear
          </button>
        </div>
      </form>
      <form
        className="catalog-filter-panel"
        onSubmit={(event) => event.preventDefault()}
      >
        <label>
          Category
          <select
            value={filters.category}
            onChange={(event) =>
              setFilters((current) => ({ ...current, category: event.target.value, page: 1 }))
            }
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sort by
          <select
            value={filters.sort}
            onChange={(event) =>
              setFilters((current) => ({ ...current, sort: event.target.value, page: 1 }))
            }
          >
            <option value="latest">Recently added</option>
            <option value="priceAsc">Price: low to high</option>
            <option value="priceDesc">Price: high to low</option>
            <option value="nameAsc">Name: A–Z</option>
            <option value="nameDesc">Name: Z–A</option>
          </select>
        </label>
        <label>
          Min price
          <input
            type="number"
            min="0"
            value={filters.minPrice}
            onChange={(event) =>
              setFilters((current) => ({ ...current, minPrice: event.target.value, page: 1 }))
            }
          />
        </label>
        <label>
          Max price
          <input
            type="number"
            min="0"
            value={filters.maxPrice}
            onChange={(event) =>
              setFilters((current) => ({ ...current, maxPrice: event.target.value, page: 1 }))
            }
          />
        </label>
      </form>
      {busy ? (
        <p className="catalog-status">Loading products…</p>
      ) : listing.products.length ? (
        <div className="catalog-grid">
          {listing.products.map((product) => (
            <ProductCard
              key={product._id}
              product={product}
              onOpen={openProduct}
              onCart={addToCart}
              onWishlist={toggleWishlist}
              wished={wishedIds.has(String(product._id))}
            />
          ))}
        </div>
      ) : (
        <div className="catalog-empty">
          <h2>No products found</h2>
          <p>Try a different search or clear your filters.</p>
        </div>
      )}
      {listing.pages > 1 && (
        <div className="catalog-pagination">
          <button
            disabled={filters.page <= 1}
            onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
          >
            Previous
          </button>
          <span>
            Page {listing.page} of {listing.pages}
          </span>
          <button
            disabled={filters.page >= listing.pages}
            onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
          >
            Next
          </button>
        </div>
      )}
    </main>
  );
}
