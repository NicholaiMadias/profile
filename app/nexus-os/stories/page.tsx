import React from 'react';
import Link from 'next/link';
import { pageMetadata } from '../../../lib/page-metadata';

export const metadata = pageMetadata('/nexus-os/stories', {
  title: 'Story archives | Nicholai.online',
  description: 'Story titles from the Nexus OS archive.',
});

const stories: { title: string; href?: string }[] = [
  { title: 'Matrix of Conscience', href: '/nexus-os/matrix-of-conscience' },
  { title: 'Sparkfall Uprising', href: '/nexus-os/star-matrix/courage' },
  { title: 'Children of the Shadow' },
  { title: 'Seven-Star Origins' },
  { title: "Ella's Archive" },
  { title: 'Nexus Chronicles' },
];

const card = { padding: '15px', border: '1px solid var(--shadow-violet)', borderRadius: '4px' };

export default function Stories() {
  return (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <h1 style={{ fontSize: '2rem', borderBottom: '1px solid var(--matrix-green)', paddingBottom: '10px', marginBottom: '20px' }}>STORY ARCHIVES</h1>
      <ul style={{ listStyleType: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: '15px' }}>
        {stories.map(story => (
          <li key={story.title} style={card}>
            <h3 style={{ color: 'var(--nexus-blue)', margin: 0 }}>
              {story.href ? <Link href={story.href}>{story.title}</Link> : story.title}
            </h3>
            {story.href ? null : <p style={{ margin: '6px 0 0', color: 'var(--memory-white)', cursor: 'default' }}>Coming soon</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
