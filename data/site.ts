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
  { key: 'youtube', label: 'YouTube', icon: '▶', url: '', blurb: 'Free lessons, market explainers and webinar replays.' },
  { key: 'telegram', label: 'Telegram', icon: '✈', url: '', blurb: 'Daily learning nuggets and new-lesson alerts. No tips, ever.' },
  { key: 'instagram', label: 'Instagram', icon: '◎', url: '', blurb: 'Reels, carousels and 60-second concepts.' },
  { key: 'whatsapp', label: 'WhatsApp channel', icon: '✆', url: '', blurb: 'One message a day: a concept, a chart or a quiz.' },
  { key: 'x', label: 'X (Twitter)', icon: '𝕏', url: '', blurb: 'Quick takes on concepts and market structure.' },
] as const;

export const intro = [
  'At Bulls2Bear, we believe that financial success is built on knowledge, strategic thinking, disciplined investing and effective risk management.',
  'Founded by two Chartered Accountants, CA A. Prajapati and CA A. Dixit, Bulls2Bear brings together complementary financial expertise and a combined 28 years of experience in the derivatives market, along with extensive knowledge of stock markets, investment strategies and wealth creation.',
  'Our founders share a common vision: to make financial markets more accessible, investment knowledge more practical and wealth-building strategies more structured.',
];

export const vision = 'To become a trusted financial ecosystem empowering individuals and investors through knowledge, smarter investment strategies and sustainable wealth creation.';
export const mission = 'To simplify financial markets, deliver practical stock market education and promote disciplined investment approaches that enable informed decisions and long-term wealth growth.';

export const standFor = [
  { ic: '📈', t: 'Stock Market Education', d: 'Building practical knowledge of equity markets, technical analysis and market dynamics.', accent: 'green' },
  { ic: '⚖️', t: 'Derivatives & F&O Strategies', d: 'Understanding futures, options, strategy development and risk management.', accent: 'gold' },
  { ic: '💼', t: 'Investment Solutions', d: 'Promoting informed investment decisions across different asset classes.', accent: 'cyan' },
  { ic: '🏛️', t: 'HNI Wealth Growth', d: 'Focusing on strategic wealth management approaches, portfolio growth and investment opportunities for High-Net-Worth Individuals.', accent: 'violet' },
  { ic: '💪', t: 'Financial Empowerment', d: 'Helping individuals develop the knowledge and confidence to make informed financial decisions.', accent: 'pink' },
];

export const whatWeDo = [
  { ic: '🎓', t: 'Educate', d: 'Stock market, derivatives, F&O and technical analysis training.', accent: 'green', href: '/academy' },
  { ic: '🚀', t: 'Empower', d: 'Investment knowledge, market insights and strategic financial learning.', accent: 'gold', href: '/research' },
  { ic: '🌱', t: 'Enable', d: 'Wealth creation approaches and investment solutions for individuals and HNIs.', accent: 'cyan', href: '/contact' },
];

export const howWeDoIt = [
  { ic: '🧑‍🏫', t: 'Experience-driven learning', d: 'Practical, experience-driven learning led by market professionals.' },
  { ic: '🎙️', t: 'Structured training', d: 'Structured training, webinars and hands-on market analysis.' },
  { ic: '🔬', t: 'Research-oriented', d: 'Research-oriented investment insights and strategic approaches.' },
  { ic: '🛡️', t: 'Discipline & risk first', d: 'Focus on risk management, disciplined investing and long-term wealth creation.' },
];


export const team = [
  { name: 'CA A. Prajapati', initials: 'AP', role: 'Co-Founder', exp: '18 years in derivatives', bio: 'With 18 years of experience in the derivatives market, CA A. Prajapati brings extensive knowledge of stock markets, options and futures, investment strategies, technical analysis and risk management. His approach focuses on disciplined market participation, strategic investing and long-term wealth creation.', accent: 'green' },
  { name: 'CA A. Dixit', initials: 'AD', role: 'Co-Founder', exp: '10 years in derivatives', bio: 'With 10 years of experience in the derivatives market, CA A. Dixit brings strong knowledge of stock markets, derivatives, investment opportunities and financial strategies. His focus includes identifying market opportunities, developing structured investment approaches and supporting wealth growth.', accent: 'gold' },
];
