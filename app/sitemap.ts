import type { MetadataRoute } from 'next';
import { createClient } from '@/lib/supabase/server';
import { SITE_URL } from '@/lib/site';

const STATIC_ROUTES = ['', '/entreprises', '/categories', '/recherche', '/tarifs', '/a-propos', '/contact', '/connexion', '/creer-compte', '/inscription'];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = await createClient();
  const { data: businesses } = await supabase
    .from('businesses')
    .select('id, updated_at')
    .eq('status', 'approved');

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date(),
    changeFrequency: path === '' ? 'daily' : 'weekly',
    priority: path === '' ? 1 : 0.7,
  }));

  const businessEntries: MetadataRoute.Sitemap = (businesses || []).map((b) => ({
    url: `${SITE_URL}/entreprises/${b.id}`,
    lastModified: b.updated_at ? new Date(b.updated_at) : new Date(),
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...staticEntries, ...businessEntries];
}
