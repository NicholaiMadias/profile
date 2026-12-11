import Link from 'next/link';
import { CertQuizGame } from '../../../components/CertQuizGame';
import { pageMetadata } from '../../../lib/page-metadata';

export const metadata = pageMetadata('/arcade/cert-arena', {
  title: 'CompTIA Certification Arena (A+, Network+, Security+) | Nicholai.online',
  description: 'Unofficial A+, Network+, and Security+ practice questions. These are original items, not CompTIA exam content.',
});

export default function CertQuizPage() {
  return (
    <div className="container page narrow">
      <Link className="text-link" href="/arcade">
        ← All games & Arcade
      </Link>
      <p className="eyebrow">TECH & SECURITY MASTERY</p>
      <h1>CompTIA Certification Arena</h1>
      <p style={{ color: '#94a3b8', marginBottom: '2rem' }}>
        Practice unofficial questions on <strong>CompTIA A+</strong>, <strong>Network+</strong>, and <strong>Security+</strong> topics. These are original practice items, not CompTIA exam content. Use the official objectives to plan full exam preparation.
      </p>
      <CertQuizGame />
    </div>
  );
}
