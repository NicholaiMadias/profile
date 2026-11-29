import type { MetadataRoute } from 'next';
import { articles } from '../lib/blog-index.js';

// Required for Next.js static HTML export.
export const dynamic = 'force-static';

const baseUrl = 'https://nicholai.online';

const publicRoutes = [
  '/',
  '/tools',
  '/tools/enterprise-endpoint',
  '/blog',
  ...articles.map(article => `/blog/${article.slug}`),
  '/academy',
  '/academy/md-102',
  '/agent',
  '/arcade',
  '/privacy',
];

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((path) => ({
    url: new URL(path, baseUrl).toString(),
    changeFrequency: 'monthly' as const,
    priority: path === '/' ? 1 : 0.7,
  }));
}
