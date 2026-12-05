import type { Metadata, Viewport } from 'next';
import { Inter, Poppins } from 'next/font/google';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Reveal from '@/components/Reveal';
import { themeBootScript } from '@/lib/theme';
import { flag } from '@/lib/settings';
import { MeProvider } from '@/components/Me';
import MaintenanceGate from '@/components/MaintenanceGate';
import Analytics from '@/components/Analytics';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['500', '600', '700', '800'], style: ['normal', 'italic'], variable: '--font-poppins', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || 'https://bulls2bear.com'),
  title: { default: 'bulls2bear — Stock Market, F&O & Technical Analysis Courses', template: '%s · bulls2bear' },
  description: 'Learn the stock market the right way. Structured video courses on market basics, technical analysis, futures & options, Greeks and trading psychology. Start with free lessons.',
  icons: { icon: [{ url: '/icon.png', type: 'image/png' }], apple: '/apple-icon.png' },
  openGraph: { title: 'bulls2bear — Trade smart. Learn. Grow.', description: 'Structured stock-market video courses for Indian learners. Education only, no tips.', images: ['/og'], type: 'website', siteName: 'bulls2bear', locale: 'en_IN' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#07080b' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const maintenance = await flag('site.maintenance');
  return (
    <html lang="en-IN" className={`${inter.variable} ${poppins.variable}`} data-theme="dark" data-nav="full" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeBootScript }} /></head>
      <body>
        <div className="aurora" aria-hidden><span /><span /><span /></div>
        <MeProvider>
          <Header />
          <div id="mobile-nav-slot" />
          <main><MaintenanceGate on={maintenance}>{children}</MaintenanceGate></main>
          <Footer />
        </MeProvider>
        <Reveal />
        <Analytics />
      </body>
    </html>
  );
}
