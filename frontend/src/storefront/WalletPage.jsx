import { useEffect, useState } from 'react';
import { money } from './catalogUtils.js';

export function WalletPage({ api, go, notify }) {
  const [wallet, setWallet] = useState({ balance: 0, transactions: [] });
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    api('/customer/wallet').then(setWallet).catch((error) => notify(error.message)).finally(() => setLoading(false));
  }, []);

  return <main className="catalog-page commerce-page wallet-page">
    <div className="catalog-page-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h1>My wallet</h1><p className="muted">Return refunds are added here after the store approves your return.</p></div></div>
    <section className="wallet-balance-card surface"><span>AVAILABLE BALANCE</span><strong>{money(wallet.balance)}</strong><button className="black-button" type="button" onClick={() => go('shop')}>Shop with wallet</button></section>
    <section className="wallet-history surface"><h2>Wallet activity</h2>
      {loading ? <p className="muted">Loading wallet…</p> : wallet.transactions.length ? <div className="wallet-transactions">{wallet.transactions.map((entry) => <article className="wallet-transaction" key={entry._id}><div><b>{entry.description}</b><small>{new Date(entry.createdAt).toLocaleString()}</small></div><strong className={`wallet-amount wallet-${entry.type}`}>{entry.type === 'credit' ? '+' : '−'}{money(entry.amount)}</strong></article>)}</div> : <div className="catalog-empty"><h3>No wallet activity yet</h3><p>Approved return refunds and wallet purchases will appear here.</p></div>}
    </section>
  </main>;
}
