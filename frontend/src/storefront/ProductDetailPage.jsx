import { useEffect, useState } from 'react';
import { ProductCard } from './ProductCard.jsx';
import { finalPrice, money, placeholder } from './catalogUtils.js';

const STANDARD_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

export function ProductDetailPage({
  detail,
  galleryIndex,
  setGalleryIndex,
  zoomed,
  setZoomed,
  go,
  addToCart,
  toggleWishlist,
  wishedIds,
  openProduct,
  recentViewed = [],
  user,
  submitReview,
  notify,
}) {
  const [pincode, setPincode] = useState('');
  const [deliveryMessage, setDeliveryMessage] = useState('');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSort, setReviewSort] = useState('recent');
  const [reviewBusy, setReviewBusy] = useState(false);
  const product = detail?.product;
  const availableSizes = STANDARD_SIZES;
  const [selectedSize, setSelectedSize] = useState('');
  useEffect(() => setSelectedSize(availableSizes[0] || ''), [product?._id, product?.size]);
  const reviews = [...(product?.reviews || [])].sort((a, b) =>
    reviewSort === 'highest'
      ? b.rating - a.rating || new Date(b.createdAt) - new Date(a.createdAt)
      : reviewSort === 'lowest'
        ? a.rating - b.rating || new Date(b.createdAt) - new Date(a.createdAt)
        : new Date(b.createdAt) - new Date(a.createdAt)
  );
  const ratingTotal = reviews.reduce((total, review) => total + review.rating, 0);
  const averageRating = reviews.length ? ratingTotal / reviews.length : 0;
  const ownReview = reviews.find((review) => String(review.customer) === String(user?.id || user?._id));
  useEffect(() => {
    if (ownReview) {
      setReviewRating(ownReview.rating);
      setReviewComment(ownReview.comment);
    } else {
      setReviewRating(5);
      setReviewComment('');
    }
  }, [product?._id, ownReview?._id]);
  if (!product) return <main className="catalog-status">Loading product…</main>;
  const activeImage = product.images?.[galleryIndex] || product.images?.[0] || placeholder;
  async function handleReviewSubmit(event) {
    event.preventDefault();
    if (!user) {
      notify('Sign in to write a review.');
      go('login');
      return;
    }
    setReviewBusy(true);
    try {
      await submitReview(product._id, reviewRating, reviewComment);
      setReviewComment('');
      notify(ownReview ? 'Your review was updated.' : 'Thanks for your review.');
    } catch (error) {
      notify(error.message);
    } finally {
      setReviewBusy(false);
    }
  }
  return (
    <main className="catalog-page product-detail-page">
      <div className="product-breadcrumb">
        <button onClick={() => go('home')}>Home</button>
        <span>/</span>
        <button onClick={() => go('shop')}>Shop</button>
        <span>/</span>
        <span>{product.category?.name || 'Product'}</span>
      </div>
      <section className="product-detail">
        <div className="product-gallery">
          <button
            className={`product-main-image ${zoomed ? 'zoomed' : ''}`}
            onClick={() => setZoomed((value) => !value)}
            aria-label="Toggle image zoom"
          >
            <img src={activeImage} alt={product.name} />
          </button>
          <div className="product-thumbnails">
            {product.images?.map((image, index) => (
              <button
                className={galleryIndex === index ? 'active' : ''}
                key={image.slice(-40)}
                onClick={() => setGalleryIndex(index)}
              >
                <img src={image} alt={`${product.name} view ${index + 1}`} />
              </button>
            ))}
          </div>
        </div>
        <div className="product-detail-copy">
          <span className="eyebrow">{product.category?.name || 'THREADS ESSENTIAL'}</span>
          <h1>{product.name}</h1>
          <div className="catalog-detail-price">
            <b>{money(finalPrice(product))}</b>
            {product.discount > 0 && (
              <>
                <del>{money(product.price)}</del>
                <span>{product.discount}% off</span>
              </>
            )}
          </div>
          <div className="product-offers">
            <b>Best Offer</b>
            <span>Get at {money(finalPrice(product))}</span>
            <small>{product.offerText || 'BUY 3 & GET 20% OFF'}</small>
          </div>
          {product.stock > 0 ? (
            <p className="stock-available">{product.stock <= 10 ? `${product.stock} left` : `In stock · ${product.stock} available`}</p>
          ) : (
            <div className="stock-unavailable">
              <b>Currently unavailable</b>
              <p>
                This piece is temporarily out of stock. You can browse the rest of the collection.
              </p>
              <button className="outline-button" onClick={() => go('shop')}>
                Back to products
              </button>
            </div>
          )}
          <p className="product-description">{product.description}</p>
          {product.color && (
            <p className="product-color-line">
              Color: <span className="product-color-swatch" style={{ backgroundColor: product.color }} />{' '}
              {product.color}
            </p>
          )}
          {availableSizes.length > 0 && (
            <div className="product-size-picker">
              <div className="product-size-heading">
                <b>Select Size</b>
                <button type="button" className="text-link" onClick={() => setSizeGuideOpen(true)}>
                  Size Guide
                </button>
              </div>
              <div className="product-size-options" role="group" aria-label="Choose size">
                {availableSizes.map((size) => (
                  <button
                    type="button"
                    key={size}
                    className={selectedSize === size ? 'selected' : ''}
                    aria-pressed={selectedSize === size}
                    onClick={() => setSelectedSize(size)}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          )}
          {sizeGuideOpen && (
            <div className="size-guide-backdrop" role="presentation" onClick={() => setSizeGuideOpen(false)}>
              <section
                className="size-guide-panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby="size-guide-title"
                onClick={(event) => event.stopPropagation()}
              >
                <button className="size-guide-close" type="button" onClick={() => setSizeGuideOpen(false)} aria-label="Close size guide">×</button>
                <h2 id="size-guide-title">Size Guide</h2>
                <p>Select your usual size. If you prefer a relaxed fit, choose one size up.</p>
                <div className="size-guide-table">
                  <span>Available sizes</span>
                  <b>{availableSizes.join(' · ') || 'One size'}</b>
                </div>
              </section>
            </div>
          )}
          <form
            className="delivery-check"
            onSubmit={(event) => {
              event.preventDefault();
              setDeliveryMessage(
                /^\d{6}$/.test(pincode)
                  ? 'Delivery availability will be confirmed at checkout.'
                  : 'Enter a valid 6-digit pincode.'
              );
            }}
          >
            <b>Delivery Details</b>
            <div>
              <span aria-hidden="true">⌖</span>
              <input
                value={pincode}
                onChange={(event) => setPincode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                placeholder="Enter Pincode"
                aria-label="Enter pincode"
              />
              <button type="submit">Check</button>
            </div>
            {deliveryMessage && <small>{deliveryMessage}</small>}
          </form>
          {product.highlights?.length > 0 && (
            <div className="product-highlights">
              <b>Product highlights</b>
              <ul>
                {product.highlights.map((highlight) => (
                  <li key={highlight}>{highlight}</li>
                ))}
              </ul>
            </div>
          )}
          {product.stock > 0 && (
            <div className="product-detail-actions">
              <button className="black-button" onClick={() => addToCart(product, selectedSize)}>
                ADD TO CART
              </button>
              <button
                className={`outline-button ${wishedIds.has(String(product._id)) ? 'is-saved' : ''}`}
                onClick={() => toggleWishlist(product)}
              >
                {wishedIds.has(String(product._id)) ? '♥ Saved' : '♡ Save to wishlist'}
              </button>
            </div>
          )}
        </div>
      </section>
      <section className="product-information">
        <h2>Key Highlights</h2>
        <dl>
          {[
            ['Product Category', product.category?.name],
            ['Product Type', product.productType],
            ['Fit', product.fit],
            ['Closure', product.closure],
            ['Length', product.length],
            ['Fabric', product.fabric],
          ].filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <h2>Product Information</h2>
        <details open><summary>Product Description</summary><p>{product.description}</p></details>
        <details><summary>Manufacture, Care and Fit</summary><p>{[product.fit, product.fabric].filter(Boolean).join(' · ') || 'Please refer to the product description for care information.'}</p></details>
        <details><summary>Shipping Info</summary><p>We offer free shipping across India.</p></details>
        <details><summary>7 Days Returns &amp; Exchange</summary><p>Eligible items can be returned or exchanged within 7 days of delivery. Terms apply.</p></details>
      </section>
      <section className="product-reviews">
        <div className="reviews-header">
          <div>
            <span className="eyebrow">CUSTOMER REVIEWS</span>
            <h2>Customer Reviews</h2>
            <p>Based on {reviews.length} {reviews.length === 1 ? 'review' : 'reviews'}</p>
          </div>
          <div className="reviews-average">
            <b>{reviews.length ? averageRating.toFixed(1) : '—'}</b>
            <span aria-label={`${averageRating.toFixed(1)} out of 5 stars`}>
              {'★'.repeat(Math.round(averageRating))}{'☆'.repeat(5 - Math.round(averageRating))}
            </span>
          </div>
        </div>
        <div className="reviews-layout">
          <div className="review-breakdown" aria-label="Rating breakdown">
            {[5, 4, 3, 2, 1].map((rating) => {
              const count = reviews.filter((review) => review.rating === rating).length;
              const percentage = reviews.length ? (count / reviews.length) * 100 : 0;
              return (
                <div className="review-breakdown-row" key={rating}>
                  <span>{rating} ★</span>
                  <span className="review-bar"><i style={{ width: `${percentage}%` }} /></span>
                  <small>{count}</small>
                </div>
              );
            })}
          </div>
          <form className="review-form" onSubmit={handleReviewSubmit}>
            <h3>{ownReview ? 'Update your review' : 'Write a review'}</h3>
            <label>Rating</label>
            <div className="review-star-picker" role="group" aria-label="Choose a rating">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  type="button"
                  key={rating}
                  aria-label={`${rating} star${rating === 1 ? '' : 's'}`}
                  aria-pressed={reviewRating === rating}
                  onClick={() => setReviewRating(rating)}
                >
                  {rating <= reviewRating ? '★' : '☆'}
                </button>
              ))}
            </div>
            <label htmlFor="product-review-comment">Your review</label>
            <textarea
              id="product-review-comment"
              value={reviewComment}
              onChange={(event) => setReviewComment(event.target.value)}
              minLength="3"
              maxLength="1200"
              required
              placeholder="Share what you liked about this product…"
            />
            {!user && <small>Sign in to submit a review.</small>}
            <button className="black-button" disabled={reviewBusy}>
              {reviewBusy ? 'Submitting…' : ownReview ? 'Update review' : 'Submit review'}
            </button>
          </form>
        </div>
        <div className="reviews-list-heading">
          <h3>{reviews.length ? 'Reviews' : 'No reviews yet'}</h3>
          <label>Sort by
            <select value={reviewSort} onChange={(event) => setReviewSort(event.target.value)}>
              <option value="recent">Most Recent</option>
              <option value="highest">Highest Rated</option>
              <option value="lowest">Lowest Rated</option>
            </select>
          </label>
        </div>
        {reviews.length > 0 ? (
          <div className="reviews-list">
            {reviews.map((review) => (
              <article className="review-card" key={review._id}>
                <div className="review-card-heading">
                  <b>{review.customerName}</b>
                  <time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString('en-IN')}</time>
                </div>
                <div className="review-card-stars" aria-label={`${review.rating} out of 5 stars`}>
                  {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                </div>
                <p>{review.comment}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="reviews-empty">Be the first to share your thoughts on this product.</p>
        )}
      </section>
      {detail.related?.length > 0 && (
        <section className="related-products">
          <div className="section-title">
            <div>
              <span className="eyebrow">MORE TO LOVE</span>
              <h2>You may also like</h2>
            </div>
          </div>
          <div className="catalog-grid">
            {detail.related.map((item) => (
              <ProductCard
                key={item._id}
                product={item}
                onOpen={openProduct}
                onCart={addToCart}
                onWishlist={toggleWishlist}
                wished={wishedIds.has(String(item._id))}
              />
            ))}
          </div>
        </section>
      )}
      {recentViewed.length > 0 && (
        <section className="related-products recently-viewed-products">
          <div className="section-title">
            <div><span className="eyebrow">YOUR BROWSING</span><h2>Recently Viewed Products</h2></div>
          </div>
          <div className="catalog-grid">
            {recentViewed.slice(0, 4).map((item) => (
              <ProductCard
                key={item._id}
                product={item}
                onOpen={openProduct}
                onCart={addToCart}
                onWishlist={toggleWishlist}
                wished={wishedIds.has(String(item._id))}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
