import { money, placeholder } from './catalogUtils.js';

export function CartPage({
  cart,
  cartCount,
  maxCartItems,
  user,
  go,
  changeQuantity,
  removeCart,
  openProduct,
  notify,
  checkoutQuote,
  checkoutBusy,
  validateCheckout,
}) {
  const subtotal = cart.reduce((sum, item) => sum + item.total, 0);
  const delivery = Number(checkoutQuote?.delivery || 0);
  const tax = Number(checkoutQuote?.tax || 0);
  const payable = Number(checkoutQuote?.total ?? subtotal + delivery + tax);
  const valid = cart.length > 0 && cart.every((item) => item.isValid);
  return (
    <main className="catalog-page commerce-page">
      <div className="catalog-page-heading">
        <div>
          <span className="eyebrow">YOUR SELECTION</span>
          <h1>Shopping bag</h1>
        </div>
        <span>{cartCount} items</span>
      </div>
      {!user ? (
        <div className="catalog-empty">
          <p>Sign in to view your saved cart.</p>
          <button className="black-button" onClick={() => go('login')}>
            Sign in
          </button>
        </div>
      ) : cart.length ? (
        <div className="commerce-layout">
          <div className="commerce-lines">
            {cart.map((item) => (
              <article
                className={`commerce-line ${!item.isValid ? 'line-invalid' : ''}`}
                key={item.id}
              >
                <img
                  src={item.product?.images?.[0] || placeholder}
                  alt={item.product?.name || 'Unavailable product'}
                />
                <div className="commerce-line-copy">
                  <button
                    className="text-link"
                    onClick={() => item.product && openProduct(item.product)}
                  >
                    {item.product?.name || 'Product unavailable'}
                  </button>
                  <small>{item.product?.category?.name || 'THREADS'}</small>
                  {item.size && <small>Size: {item.size}</small>}
                  {!item.isValid && (
                    <b className="unavailable-text">
                      Unavailable or quantity exceeds available stock
                    </b>
                  )}
                  <button
                    className="text-link remove-line"
                    onClick={() => removeCart(item.id)}
                  >
                    Remove
                  </button>
                </div>
                <div className="quantity-stepper">
                  <button
                    aria-label="Decrease quantity"
                    disabled={item.quantity <= 1}
                    onClick={() => changeQuantity(item.id, item.quantity - 1)}
                  >
                    −
                  </button>
                  <span>{item.quantity}</span>
                  <button
                    aria-label="Increase quantity"
                    disabled={
                      !item.isValid || item.quantity >= item.maxQuantity || cartCount >= maxCartItems
                    }
                    onClick={() => changeQuantity(item.id, item.quantity + 1)}
                  >
                    +
                  </button>
                </div>
                <b>{money(item.total)}</b>
              </article>
            ))}
          </div>
          <aside className="order-summary">
            <h2>Order summary</h2>
            <p>
              <span>Subtotal</span>
              <b>{money(subtotal)}</b>
            </p>
            <p>
              <span>Shipping</span>
              <span>{delivery === 0 ? 'Free' : money(delivery)}</span>
            </p>
            <p><span>Additional taxes</span><span>{tax === 0 ? 'None' : money(tax)}</span></p>
            <p><b>Total payable</b><b>{money(payable)}</b></p>
            <button
              className="black-button"
              disabled={!valid || checkoutBusy}
              onClick={validateCheckout}
            >
              {checkoutBusy ? 'Checking cart…' : 'Continue to checkout'}
            </button>
            {checkoutQuote && (
              <div className="checkout-validation-note" role="status">
                <b>Cart verified</b>
                <span>Current total: {money(checkoutQuote.total ?? checkoutQuote.subtotal)}</span>
                <small>Stock and prices were checked against the latest product data.</small>
              </div>
            )}
            {!valid && <small>Remove unavailable items or correct quantities to continue.</small>}
          </aside>
        </div>
      ) : (
        <div className="catalog-empty">
          <h2>Your bag is empty</h2>
          <p>Browse the collection and find your everyday favourite.</p>
          <button className="black-button" onClick={() => go('shop')}>
            Shop now
          </button>
        </div>
      )}
    </main>
  );
}
