import React from 'react';

const clips = [
  { file: '/IMG_5419.MOV', label: 'Gallery video 1' },
  { file: '/IMG_5507.MOV', label: 'Gallery video 2' },
  { file: '/IMG_5515.MOV', label: 'Gallery video 3' },
];

const frame = { border: '1px solid #ccc', borderRadius: '8px', overflow: 'hidden' };

export default function GalleryPage() {
  return (
    <div style={{ padding: 'clamp(1rem, 4vw, 2rem)', maxWidth: '1200px', margin: '0 auto', fontFamily: 'system-ui' }}>
      <h1 style={{ fontSize: '2.5rem', marginBottom: '1.5rem', textAlign: 'center' }}>Media Gallery</h1>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '2rem' }}>
        <div style={frame}>
          <img src="/IMG_20241115_190011777%201.jpg" alt="Gallery photo" loading="lazy" decoding="async" style={{ display: 'block', width: '100%', height: '300px', objectFit: 'cover' }} />
        </div>
        {clips.map(({ file, label }) => (
          <figure key={file} style={{ ...frame, background: '#000', color: '#fff', margin: 0 }}>
            <video src={file} aria-label={label} controls playsInline preload="none" style={{ display: 'block', width: '100%', height: '300px', objectFit: 'contain' }} />
            <figcaption style={{ padding: '0.75rem' }}>
              <a href={file} download style={{ color: '#bae6fd' }}>Download {label.toLowerCase()} (.MOV)</a>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
