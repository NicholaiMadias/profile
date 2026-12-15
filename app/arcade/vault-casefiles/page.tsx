import Link from 'next/link';
import { pageMetadata } from '../../../lib/page-metadata';
import VaultGame from './vault-game';

export const metadata = pageMetadata('/arcade/vault-casefiles', {
  title: 'Vault Case Files | Nicholai.Online',
  description: 'Practice Google Vault eDiscovery with scenario-based questions.',
});

export default function VaultCaseFilesPage() {
  return <main className="container page narrow"><Link className="text-link" href="/arcade">← All games & Arcade</Link><VaultGame /></main>;
}
