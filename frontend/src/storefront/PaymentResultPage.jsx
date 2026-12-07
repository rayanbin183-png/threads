export function PaymentResultPage({ successful, go }) {
  return (
    <main className="catalog-page commerce-page payment-result-page">
      <section className="surface payment-result-card" aria-labelledby="payment-result-title">
        <span className={`payment-result-icon ${successful ? 'is-success' : 'is-failure'}`} aria-hidden="true">
          {successful ? '✓' : '!'}</span>
        <span className="eyebrow">{successful ? 'PAYMENT CONFIRMED' : 'PAYMENT NOT COMPLETED'}</span>
        <h1 id="payment-result-title">{successful ? 'Thank you for your order' : 'Your payment could not be confirmed'}</h1>
        <p className="muted">{successful
          ? 'Your payment was verified and your order is being prepared.'
          : 'Retry from checkout. The same request key safely resumes an existing order or creates it once if the first attempt did not reach the server.'}</p>
        <div className="payment-result-actions">
          {successful
            ? <button className="black-button" type="button" onClick={() => go('orders')}>View my orders</button>
            : <><button className="black-button" type="button" onClick={() => go('checkout')}>Retry payment</button><button className="outline-button" type="button" onClick={() => go('orders')}>View my orders</button></>}
        </div>
      </section>
    </main>
  );
}
