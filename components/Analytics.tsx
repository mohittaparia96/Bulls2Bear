'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Analytics and ad measurement (Google Analytics 4, Google Ads, Meta pixel).
 * - Each tool is off until its ID is set in Netlify (NEXT_PUBLIC_* variables, then redeploy).
 * - Nothing loads until the visitor accepts the cookie banner (privacy policy promises this).
 * - Campaign tags (utm_*) from the first visit are kept in this browser and sent with sign-ups,
 *   so the admin overview can show which channel brought each student.
 * - Other components report key steps with: window.dispatchEvent(new CustomEvent('b2b:track', { detail: { event, value? } }))
 */
const GA4 = process.env.NEXT_PUBLIC_GA4_ID || '';
const ADS = process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || '';              // AW-XXXXXXXXX
const ADS_SIGNUP = process.env.NEXT_PUBLIC_GOOGLE_ADS_SIGNUP_LABEL || ''; // conversion label for sign-ups
const ADS_PURCHASE = process.env.NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL || '';
const PIXEL = process.env.NEXT_PUBLIC_META_PIXEL_ID || '';
const ANY = Boolean(GA4 || ADS || PIXEL);

type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { q?: unknown[] } };
const META: Record<string, string> = { sign_up: 'CompleteRegistration', join_waitlist: 'Lead', newsletter_signup: 'Subscribe', purchase: 'Purchase', begin_checkout: 'InitiateCheckout', generate_lead: 'Lead' };

function loadScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s);
}

function start() {
  const w = window as W;
  if (GA4 || ADS) {
    w.dataLayer = w.dataLayer || [];
    w.gtag = function gtag() { w.dataLayer!.push(arguments); };
    w.gtag('js', new Date());
    if (GA4) w.gtag('config', GA4, { anonymize_ip: true });
    if (ADS) w.gtag('config', ADS);
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${GA4 || ADS}`);
  }
  if (PIXEL && !w.fbq) {
    const f = function fbq(...a: unknown[]) { (f.q = f.q || []).push(a); } as W['fbq'] & { callMethod?: unknown };
    w.fbq = f;
    // Standard Meta loader: queue calls until the library arrives.
    (w as unknown as { _fbq: unknown })._fbq = f;
    (f as unknown as { push: unknown; loaded: boolean; version: string }).push = f;
    (f as unknown as { loaded: boolean }).loaded = true;
    (f as unknown as { version: string }).version = '2.0';
    loadScript('https://connect.facebook.net/en_US/fbevents.js');
    w.fbq('init', PIXEL);
    w.fbq('track', 'PageView');
  }
}

function track(event: string, value?: number) {
  const w = window as W;
  if (w.gtag) {
    w.gtag('event', event, value ? { value, currency: 'INR' } : {});
    if (ADS && event === 'sign_up' && ADS_SIGNUP) w.gtag('event', 'conversion', { send_to: `${ADS}/${ADS_SIGNUP}` });
    if (ADS && event === 'purchase' && ADS_PURCHASE) w.gtag('event', 'conversion', { send_to: `${ADS}/${ADS_PURCHASE}`, value, currency: 'INR' });
  }
  if (w.fbq && META[event]) w.fbq('track', META[event], value ? { value, currency: 'INR' } : {});
}

export default function Analytics() {
  const path = usePathname();
  const [choice, setChoice] = useState<'yes' | 'no' | null | 'unknown'>('unknown');

  // First-touch campaign tags (kept even without analytics consent: first-party, used only for sign-up attribution).
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const source = sp.get('utm_source');
      if (source && !localStorage.getItem('b2b_utm')) {
        const utm = { source, medium: sp.get('utm_medium') || '', campaign: sp.get('utm_campaign') || '', at: new Date().toISOString() };
        localStorage.setItem('b2b_utm', JSON.stringify(utm));
      }
      setChoice((localStorage.getItem('b2b_consent') as 'yes' | 'no' | null) ?? null);
    } catch { setChoice(null); }
    const reopen = () => setChoice(null);
    window.addEventListener('b2b:cookie-settings', reopen);
    return () => window.removeEventListener('b2b:cookie-settings', reopen);
  }, []);

  useEffect(() => {
    if (choice !== 'yes' || !ANY) return;
    start();
    const onTrack = (e: Event) => { const d = (e as CustomEvent).detail || {}; if (d.event) track(d.event, d.value); };
    window.addEventListener('b2b:track', onTrack);
    return () => window.removeEventListener('b2b:track', onTrack);
  }, [choice]);

  // Page views on in-app navigation (GA4 counts these itself via enhanced measurement).
  useEffect(() => {
    const w = window as W;
    if (choice === 'yes' && w.fbq) w.fbq('track', 'PageView');
  }, [path, choice]);

  if (!ANY || choice !== null) return null;
  const decide = (v: 'yes' | 'no') => { try { localStorage.setItem('b2b_consent', v); } catch { /* private mode */ } setChoice(v); };
  return (
    <div className="cookie-bar" role="dialog" aria-label="Cookie choices">
      <p>We use essential cookies to keep you logged in. With your OK we also use analytics and advertising cookies (Google, Meta) to measure and improve our marketing. <a href="/privacy" className="link">Privacy policy</a></p>
      <div className="admin-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => decide('no')}>Essential only</button>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => decide('yes')}>Accept</button>
      </div>
    </div>
  );
}

/** Footer link that reopens the cookie banner. */
export function CookieSettingsLink() {
  if (!ANY) return null;
  return <button type="button" className="link" style={{ background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer', color: 'inherit' }} onClick={() => { try { localStorage.removeItem('b2b_consent'); } catch { /* */ } window.dispatchEvent(new Event('b2b:cookie-settings')); }}>Cookie settings</button>;
}
