import Link from 'next/link';
import Image from 'next/image';
import HeaderUser from './HeaderUser';
import MegaNav from './MegaNav';
import ThemeToggle from './ThemeToggle';
import { headerFitScript } from '@/lib/headerFit';

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="bulls2bear home">
      <Image src="/logo-mark.jpg" alt="" width={46} height={46} priority />
      <span className="brand-text">
        <span className="brand-name">bulls<span className="two">2</span>bear</span>
        <span className="brand-tag">TRADE SMART. LEARN. GROW.</span>
      </span>
    </Link>
  );
}

export function SearchBox({ className = '' }: { className?: string }) {
  return (
    <form action="/search" method="get" role="search" className={`header-search ${className}`}>
      <span aria-hidden>⌕</span>
      <input name="q" type="search" placeholder="Search courses, shorts, topics…" aria-label="Search" />
    </form>
  );
}

export default function Header() {
  return (
    <>
    <header className="header">
      <div className="header-inner">
        <Brand />
        <MegaNav />
        <div className="header-cta">
          <SearchBox className="hide-m" />
          <ThemeToggle />
          <HeaderUser />
        </div>
      </div>
    </header>
    <script dangerouslySetInnerHTML={{ __html: headerFitScript }} />
    </>
  );
}
