import { SiteAnalytics } from "../components/SiteAnalytics";
import type { Metadata, Viewport } from 'next';
import './globals.css';
import Link from 'next/link';
import Image from 'next/image';
import { ProgressProvider } from '../components/ProgressProvider';
import { SiteNavigation } from '../components/SiteNavigation';

export const metadata: Metadata = {
  title: 'Nicholai Maro Madias | Registered Agent and System Administrator (Senior Platform Engineer)',
  description: 'Registered Agent and System Administrator (Senior Platform Engineer) focused on enterprise systems operations, endpoint management, identity, hybrid cloud security, and PowerShell and Python automation.',
  metadataBase: new URL('https://nicholai.online'),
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
    siteName: 'Nicholai.online',
    title: 'Nicholai Maro Madias | Registered Agent and System Administrator (Senior Platform Engineer)',
    description: 'Registered Agent and System Administrator (Senior Platform Engineer) focused on enterprise systems operations, endpoint management, identity, hybrid cloud security, and PowerShell and Python automation.',
    images: [{
      url: '/portfolio-preview.png',
      width: 1200,
      height: 630,
      alt: 'Nicholai Maro Madias, Registered Agent and System Administrator (Senior Platform Engineer)',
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
              <Link className="nav-brand" href="/" aria-label="Nicholai.Online home">
                <Image src="/nicholai-online-logo.webp" alt="" width={560} height={76} loading="eager" unoptimized />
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
