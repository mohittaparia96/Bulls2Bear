// Editable site content (About us text supplied by the founders).

export const phones = [
  { label: '+91 91360 89690', href: 'tel:+919136089690' },
  { label: '+91 96695 65190', href: 'tel:+919669565190' },
];

export const contact = {
  email: 'info@bulls2bear.com',
  phone: phones.map((p) => p.label).join(' · '),
  phoneHref: phones[0].href,
  whatsappHref: '', // e.g. 'https://wa.me/919876543210'
  address: 'R-1103, Marina Enclave, Malad West, Mumbai – 400 095',
  addressLines: ['R-1103, Marina Enclave', 'Malad West, Mumbai – 400 095'],
  mapHref: 'https://www.google.com/maps/search/?api=1&query=R-1103+Marina+Enclave+Malad+West+Mumbai+400095',
  website: 'www.bulls2bear.com',
  hours: 'Mon–Sat, 10:00 am – 7:00 pm IST',
};

export const tagline = 'Trade Smart. Learn. Grow.';

// Paste each channel's public URL. Empty = shown as "Coming soon".
export const socials = [
  { key: 'linkedin', label: 'LinkedIn', icon: 'in', url: '', blurb: 'Company updates, articles and hiring news.' },
  { key: 'youtube', label: 'YouTube', icon: '▶', url: 'https://www.youtube.com/@Bulls2bear', blurb: 'Free lessons, market explainers and webinar replays.' },
  { key: 'telegram', label: 'Telegram', icon: '✈', url: '', blurb: 'Daily learning nuggets and new-lesson alerts. No tips, ever.' },
  { key: 'instagram', label: 'Instagram', icon: '◎', url: '', blurb: 'Reels, carousels and 60-second concepts.' },
  { key: 'whatsapp', label: 'WhatsApp channel', icon: '✆', url: '', blurb: 'One message a day: a concept, a chart or a quiz.' },
  { key: 'x', label: 'X (Twitter)', icon: '𝕏', url: '', blurb: 'Quick takes on concepts and market structure.' },
] as const;

// ── Education-only wording (5 Dec 2026). Until bulls2bear holds a SEBI registration, nothing here may offer
// advice, portfolio management, "investment solutions" or wealth services. Founders: approve or edit, keeping that rule.

export const intro = [
  'At Bulls2Bear, we believe good market decisions start with understanding: how markets work, how risk works, and how to keep emotions out of the process.',
  'Bulls2Bear was founded by two Chartered Accountants with a combined 28 years of experience in the derivatives market. We turn that experience into structured, practical lessons for Indian learners.',
  'We teach concepts, tools and risk management. We do not give stock tips, buy or sell calls, or personalised investment advice.',
];

export const vision = 'To be India\'s most trusted place to learn how financial markets really work: clearly, honestly and without hype.';
export const mission = 'To simplify financial markets through structured, practical education, so learners understand risk and make their own informed decisions.';

export const standFor = [
  { ic: '📈', t: 'Stock Market Education', d: 'How equity markets work: exchanges, indices, orders, charts and market dynamics.', accent: 'green' },
  { ic: '⚖️', t: 'Derivatives Education', d: 'Futures and options explained from first principles, with risk front and centre.', accent: 'gold' },
  { ic: '🛡️', t: 'Risk Management', d: 'Position sizing, stop-losses, journaling and the maths of losses, before any strategy.', accent: 'cyan' },
  { ic: '🧠', t: 'Trading Psychology', d: 'Discipline, process and emotional control: the skills most traders skip.', accent: 'violet' },
  { ic: '💪', t: 'Financial Literacy', d: 'Helping individuals build the knowledge and confidence to make their own informed decisions.', accent: 'pink' },
];

export const whatWeDo = [
  { ic: '🎓', t: 'Educate', d: 'Structured courses on the stock market, derivatives, F&O and technical analysis.', accent: 'green', href: '/academy' },
  { ic: '🚀', t: 'Explain', d: 'Plain-language explainers for every market segment, using historical examples only.', accent: 'gold', href: '/research' },
  { ic: '🌱', t: 'Engage', d: 'Free shorts, a weekly newsletter and live learning sessions with Q&A.', accent: 'cyan', href: '/newsletter' },
];

export const howWeDoIt = [
  { ic: '🧑‍🏫', t: 'Experience-led teaching', d: 'Lessons built from decades of real derivatives-market experience.' },
  { ic: '🎙️', t: 'Structured learning', d: 'Courses, learning paths, shorts and live sessions, from beginner to advanced.' },
  { ic: '📚', t: 'Historical examples', d: 'Concepts taught with past market data (at least 30 days old), never live tips.' },
  { ic: '🛡️', t: 'Risk first', d: 'Every course puts risk and capital protection before returns.' },
];

/** Founders: add full names and photos (public/team/<file>.jpg) here. Initials show until a photo is set. */
export const team = [
  { name: 'CA A. Prajapati', initials: 'AP', photo: '', role: 'Co-Founder', exp: '18 years in derivatives', bio: 'With 18 years of experience in the derivatives market, CA A. Prajapati teaches stock-market basics, options and futures, technical analysis and risk management. His teaching focuses on discipline, process and understanding risk before return.', accent: 'green' },
  { name: 'CA A. Dixit', initials: 'AD', photo: '', role: 'Co-Founder', exp: '10 years in derivatives', bio: 'With 10 years of experience in the derivatives market, CA A. Dixit teaches derivatives, market structure and structured, rules-based thinking about risk. His focus is helping learners understand how markets work before they participate.', accent: 'gold' },
];

/**
 * Legal and grievance details required on the site for an online seller in India.
 * Founders: fill these in. While legalName is empty, legal pages show a "details being added" note.
 */
export const business = {
  legalName: '',            // e.g. 'Bulls2Bear Education LLP'
  entityType: '',           // e.g. 'LLP', 'Private Limited Company', 'Proprietorship'
  registeredAddress: '',    // registered office address
  gstin: '',                // leave empty if not GST-registered
  grievance: { name: '', designation: 'Grievance Officer', email: 'info@bulls2bear.com', phone: '' },
};

/** WhatsApp number for the "Ask on WhatsApp" buttons, digits only with country code (e.g. '919136089690'). Empty hides the buttons. */
export const whatsappNumber: string | null = null;
