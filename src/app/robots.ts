import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL!.replace(/\/$/, '');

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin',
          '/admin-preview/',
          '/api/',
          '/links-builder',
          '/map',
          '/library',
          '/profile',
          '/summary',
          '/edition/',
          '/replay/',
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}