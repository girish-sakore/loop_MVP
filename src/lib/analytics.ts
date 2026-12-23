export const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? '';
export const CONSENT_KEY = 'loop_consent';

export type ConsentChoice = 'granted' | 'denied';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Inline script that runs before React hydrates.
 * - Sets Consent Mode defaults to denied.
 * - Applies a stored choice.
 * - Auto-accepts for users whose browser timezone is Asia/Kolkata (India),
 *   unless they've already made a choice.
 */
export function consentInitScript(gaId: string) {
  const id = JSON.stringify(gaId);
  const key = JSON.stringify(CONSENT_KEY);
  return `(function(){
  window.dataLayer = window.dataLayer || [];
  function gtag(){ dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('consent','default',{
    analytics_storage:'denied', ad_storage:'denied',
    ad_user_data:'denied', ad_personalization:'denied', wait_for_update:500
  });
  var stored = null, tz = '';
  try { stored = localStorage.getItem(${key}); } catch(e) {}
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch(e) {}
  if (!stored && tz === 'Asia/Kolkata') {
    stored = 'granted';
    try { localStorage.setItem(${key}, 'granted'); } catch(e) {}
  }
  if (stored === 'granted') gtag('consent','update',{analytics_storage:'granted'});
  gtag('js', new Date());
  gtag('config', ${id}, { send_page_view: false });
})();`;
}

export function getStoredConsent(): ConsentChoice | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(choice: ConsentChoice) {
  try {
    localStorage.setItem(CONSENT_KEY, choice);
  } catch {}
  window.gtag?.('consent', 'update', { analytics_storage: choice });
}

/** Sends a GA4 event. No-ops on /admin* and when GA isn't loaded. */
export function trackEvent(name: string, params: Record<string, string | number | boolean> = {}) {
  if (typeof window === 'undefined' || !window.gtag) return;
  if (window.location.pathname.startsWith('/admin')) return;
  window.gtag('event', name, params);
}