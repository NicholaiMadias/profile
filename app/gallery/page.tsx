import React from 'react';
import { pageMetadata } from '../../lib/page-metadata';

export const metadata = pageMetadata('/gallery', {
  title: 'Media Gallery | Nicholai.online',
  description: 'Photos and video clips published on Nicholai.online.',
});

// TODO(owner): replace these generic labels with what each clip shows.
// The gallery stays out of the main navigation until those captions exist.
const clips = [
  { file: '/gallery/clip-1.mp4', poster: '/gallery/clip-1.jpg', label: 'Gallery video 1', size: '2.2 MB' },
  { file: '/gallery/clip-2.mp4', poster: '/gallery/clip-2.jpg', label: 'Gallery video 2', size: '0.9 MB' },
  { file: '/gallery/clip-3.mp4', poster: '/gallery/clip-3.jpg', label: 'Gallery video 3', size: '0.5 MB' },
];

const frame = { border: '1px solid #ccc', borderRadius: '8px', overflow: 'hidden' };

export default function GalleryPage() {
  return (
    <div style={{ padding: 'clamp(1rem, 4vw, 2rem)', maxWidth: '1200px', margin: '0 auto', fontFamily: 'system-ui' }}>
      <h1 style={{ fontSize: '2.5rem', marginBottom: '1.5rem', textAlign: 'center' }}>Media Gallery</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '2rem' }}>
        <div style={frame}>
          <img src="/gallery/photo.jpg" alt="Gallery photo" width={1400} height={788} loading="lazy" decoding="async" style={{ display: 'block', width: '100%', height: '300px', objectFit: 'cover' }} />
          <p style={{ margin: 0, padding: '0.75rem' }}>Gallery photo (0.2 MB)</p>
        </div>
        {clips.map(({ file, poster, label, size }) => (
          <figure key={file} style={{ ...frame, background: '#000', color: '#fff', margin: 0 }}>
            <video src={file} poster={poster} aria-label={label} controls playsInline preload="none" style={{ display: 'block', width: '100%', height: '300px', objectFit: 'contain' }} />
            <figcaption style={{ padding: '0.75rem' }}>
              <a href={file} download style={{ color: '#bae6fd' }}>Download {label.toLowerCase()} (.MOV, {size})</a>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
