import { SiteAnalytics } from "../components/SiteAnalytics";
import type { Metadata, Viewport } from 'next';
import './globals.css';
import Link from 'next/link';
import Image from 'next/image';
import { ProgressProvider } from '../components/ProgressProvider';
import { SiteNavigation } from '../components/SiteNavigation';

export const metadata: Metadata = {
  title: 'Nicholai Maro Madias | Open Doors Digital',
  description: 'Open Doors Digital portfolio for Nicholai Maro Madias, featuring platform engineering, Google Workspace, endpoint management, and automation.',
  metadataBase: new URL('https://opendoorsdigital.org'),
  verification: {
    google: 'c1JTxDKqR2ueEiGZGCEMioU6Km8hzu1jXyMCh6HNHp8',
  },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '32x32' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
    ],
  },
  openGraph: {
    type: 'website',
    siteName: 'Open Doors Digital',
    title: 'Nicholai Maro Madias | Open Doors Digital',
    description: 'Open Doors Digital portfolio for Nicholai Maro Madias, featuring platform engineering, Google Workspace, endpoint management, and automation.',
    images: [{
      url: '/portfolio-preview.png',
      width: 1200,
      height: 630,
      alt: 'Open Doors Digital portfolio',
    }],
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/portfolio-preview.png'],
  },
};

export const viewport: Viewport = {
  themeColor: '#080d0b',
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <ProgressProvider>
          <header className="site-header">
            <div className="header-inner">
              <Link className="nav-brand" href="/" aria-label="Open Doors Digital home">
                <Image src="/opendoorsdigital-preview/brand/mark.svg" alt="" width={44} height={44} priority unoptimized />
                <span>Open Doors Digital</span>
              </Link>
              <SiteNavigation />
            </div>
          </header>
          <main id="main" tabIndex={-1}>{children}</main>
          <footer className="site-footer">
            <span>Nicholai Maro Madias</span>
            <div>
              <a href="https://amazinggracehl.org">
                <Image src="/amazing-grace-mark.webp" alt="" width={32} height={32} unoptimized />
                Amazing Grace Home Living
              </a>
              <a href="https://voiceofjesusministry.net">
                <Image src="/voice-of-jesus-mark.webp" alt="" width={32} height={32} unoptimized />
                Voice of Jesus Ministry
              </a>
              <a href="https://limitlessnexus.com">Limitless Nexus</a>
              <Link href="/privacy">Privacy</Link>
            </div>
          </footer>
        </ProgressProvider>
        <SiteAnalytics />
      </body>
    </html>
  );
}
