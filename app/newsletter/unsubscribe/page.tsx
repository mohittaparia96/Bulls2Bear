import type { Metadata } from 'next';
import UnsubscribeButton from './UnsubscribeButton';

export const metadata: Metadata = { title: 'Unsubscribe', robots: { index: false } };

export default async function Unsubscribe({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  return (
    <div className="wrap" style={{ padding: '80px 0 120px', maxWidth: 560 }}>
      <div className="admin-card" style={{ textAlign: 'center' }}>
        <h1 style={{ fontSize: 28 }}>Unsubscribe from the newsletter?</h1>
        {t ? <UnsubscribeButton token={t} /> : <p className="muted">This link is incomplete. Use the Unsubscribe link at the bottom of any newsletter email, or write to info@bulls2bear.com.</p>}
      </div>
    </div>
  );
}
