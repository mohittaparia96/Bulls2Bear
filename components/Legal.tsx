import type { ReactNode } from 'react';
import { business, contact } from '@/data/site';

const LAST_UPDATED = '5 December 2026';

/** Shared wrapper for legal pages: seller details and the grievance officer as required for online sellers in India. */
export default function Legal({ title, children }: { title: string; children: ReactNode }) {
  const g = business.grievance;
  const seller = business.legalName || 'bulls2bear';
  return (
    <article className="wrap legal">
      <span className="kicker">Legal</span>
      <h1 style={{ marginTop: 12 }}>{title}</h1>
      <p className="updated">Last updated: {LAST_UPDATED}</p>
      {children}
      <h2>Who we are</h2>
      <p>
        bulls2bear.com is operated by <b>{seller}</b>{business.entityType ? ` (${business.entityType})` : ''}
        {business.registeredAddress ? <>, registered office: {business.registeredAddress}</> : <>, {contact.address}</>}, India.
        {business.gstin && <> GSTIN: {business.gstin}.</>}
      </p>
      <h2>Contact and grievances</h2>
      <p>
        Customer care: <a className="link" href={`mailto:${contact.email}`}>{contact.email}</a> · {contact.phone} ({contact.hours}).<br />
        {g.designation}: {g.name || 'to be named shortly'}, <a className="link" href={`mailto:${g.email}`}>{g.email}</a>{g.phone ? ` · ${g.phone}` : ''}.
        We acknowledge every complaint within 48 hours and aim to resolve it within one month.
      </p>
    </article>
  );
}
