import MatrixGame from './MatrixGame';
import { pageMetadata } from '../../../lib/page-metadata';

export const metadata = pageMetadata('/nexus-os/matrix-of-conscience', {
  title: 'Matrix of Conscience | Nicholai.online',
  description: 'Explore ten sectors and unlock Afterlight by clearing them all.',
});

export default function MatrixOfConsciencePage() {
  return <MatrixGame />;
}
