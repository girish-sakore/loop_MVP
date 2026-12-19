import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL!.replace(/\/$/, '');

// Public marketing pages only. Login is left out because it has no search value.
// Gameplay, library, profile, admin, preview and internal tools are auth-gated or
// internal, so they are not listed.
const PUBLIC_PATHS = [
  '/',
  '/pricing',
  '/privacy-policy',
  '/terms-of-service',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date('2026-12-09'); // bump when these pages change

  return PUBLIC_PATHS.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
  }));
}