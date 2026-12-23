'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GA_ID, getStoredConsent, setConsent } from '@/lib/analytics';

export function ConsentBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!GA_ID || window.location.pathname.startsWith('/admin')) return;
    setShow(getStoredConsent() === null);
  }, []);

  if (!show) return null;

  const choose = (c: 'granted' | 'denied') => {
    setConsent(c);
    setShow(false);
  };

  return (
    <div
      role="dialog"
      aria-label="Analytics consent"
      style={{
        position: 'fixed',
        left: 12,
        right: 12,
        bottom: 'calc(96px + env(safe-area-inset-bottom))',
        maxWidth: 406,
        margin: '0 auto',
        zIndex: 20,
        background: 'var(--card, #FBF3E0)',
        color: 'var(--ink, #1E1B2E)',
        border: '3px solid var(--ink, #1E1B2E)',
        borderRadius: 6,
        boxShadow: '0 5px 0 var(--ink, #1E1B2E)',
        padding: 12,
        fontSize: 13,
        lineHeight: 1.4,
      }}
    >
      <p style={{ margin: 0 }}>
        We use anonymous usage analytics to understand how people play and improve your daily trivia experience. You can accept or reject optional analytics without affecting your gameplay. Read our{' '}
        <Link href="/privacy-policy" style={{ fontWeight: 700 }}>privacy policy</Link>.
      </p>
      <div style={{ display: 'flex', gap: 8, marginTop: 10, justifyContent: 'flex-end' }}>
        <button
          onClick={() => choose('denied')}
          style={{
            border: '2px solid var(--ink, #1E1B2E)', background: 'transparent',
            borderRadius: 999, padding: '6px 14px', fontWeight: 700, color: 'inherit',
          }}
        >
          Decline
        </button>
        <button
          onClick={() => choose('granted')}
          style={{
            border: '2px solid var(--ink, #1E1B2E)', background: 'var(--accent, #C13A22)',
            color: 'var(--on-accent, #FBF3E0)', borderRadius: 999,
            padding: '6px 14px', fontWeight: 700,
          }}
        >
          Accept
        </button>
      </div>
    </div>
  );
}