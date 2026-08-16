import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/tableau-bord-admin', '/tableau-bord-entreprise', '/mon-compte'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
