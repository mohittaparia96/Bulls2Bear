import type { Metadata, Viewport } from 'next';
import { Inter, Poppins } from 'next/font/google';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Reveal from '@/components/Reveal';
import { themeBootScript } from '@/lib/theme';
import { headers } from 'next/headers';
import { getCurrentUser } from '@/lib/auth';
import { flag } from '@/lib/settings';
import { isStaff } from '@/lib/roles';

const OPEN_DURING_MAINTENANCE = ['/login', '/admin', '/account', '/forgot-password', '/reset-password', '/newsletter/unsubscribe'];

async function maintenanceBlocks() {
  if (!(await flag('site.maintenance'))) return false;
  const path = (await headers()).get('x-path') ?? '/';
  if (OPEN_DURING_MAINTENANCE.some((p) => path === p || path.startsWith(p + '/'))) return false;
  return !isStaff((await getCurrentUser())?.role);
}
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['500', '600', '700', '800'], style: ['normal', 'italic'], variable: '--font-poppins', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || 'https://bulls2bear.com'),
  title: { default: 'bulls2bear — Stock Market, F&O & Technical Analysis Courses', template: '%s · bulls2bear' },
  description: 'Learn the stock market the right way. Structured video courses on market basics, technical analysis, futures & options, Greeks and trading psychology. Start with free lessons.',
  icons: { icon: '/logo.jpg', apple: '/logo.jpg' },
  openGraph: { title: 'bulls2bear — Trade smart. Learn. Grow.', description: 'Structured stock-market video courses for Indian investors and traders.', images: ['/logo.jpg'], type: 'website' },
};

export const viewport: Viewport = { themeColor: '#07080b' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const paused = await maintenanceBlocks();
  return (
    <html lang="en-IN" className={`${inter.variable} ${poppins.variable}`} data-theme="dark" data-nav="full" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootScript }} /></head>
      <body>
        <div className="aurora" aria-hidden><span /><span /><span /></div>
        <Header />
        <div id="mobile-nav-slot" />
        <main>{paused ? (
          <div className="wrap" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', textAlign: 'center', padding: '80px 0' }}>
            <div>
              <span className="kicker">🛠️ Back soon</span>
              <h1 style={{ marginTop: 14 }}>We&apos;re making bulls2bear better.</h1>
              <p className="muted" style={{ marginTop: 12 }}>The site is under scheduled maintenance. Please check back shortly, or write to info@bulls2bear.com.</p>
            </div>
          </div>
        ) : children}</main>
        <Footer />
        <Reveal />
      </body>
    </html>
  );
}
