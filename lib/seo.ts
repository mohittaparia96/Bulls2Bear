// Structured data (schema.org JSON-LD) so Google can show richer results for courses and the organisation.
// Values are JSON-encoded and "<" is escaped so nothing can break out of the <script> tag.
import { faqs } from '@/data/faq';
import { contact, business, socials } from '@/data/site';

const safe = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c');

type CourseLike = { slug: string; title: string; description: string; pricePaise: number; level: string; chapters: { durationSec: number }[] };

export function courseJsonLd(c: CourseLike, base: string) {
  const seconds = c.chapters.reduce((s, x) => s + x.durationSec, 0);
  return safe({
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: c.title,
    description: c.description,
    url: `${base}/courses/${c.slug}`,
    inLanguage: 'en-IN',
    educationalLevel: c.level,
    provider: { '@type': 'Organization', name: 'bulls2bear', sameAs: base },
    offers: { '@type': 'Offer', category: c.pricePaise === 0 ? 'Free' : 'Paid', price: (c.pricePaise / 100).toFixed(0), priceCurrency: 'INR', availability: 'https://schema.org/InStock' },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: `PT${Math.max(1, Math.round(seconds / 60))}M` },
  });
}

export function orgJsonLd(base: string) {
  return safe({
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: business.legalName || 'bulls2bear',
    alternateName: 'Bulls2Bear',
    url: base,
    logo: `${base}/icon.png`,
    email: contact.email,
    sameAs: socials.filter((x) => x.url).map((x) => x.url),
    address: { '@type': 'PostalAddress', streetAddress: contact.addressLines.join(', '), addressCountry: 'IN' },
  });
}

export function faqJsonLd() {
  return safe({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  });
}
