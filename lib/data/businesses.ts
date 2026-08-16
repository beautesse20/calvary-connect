import { createClient } from '@/lib/supabase/server';
import type { Business, Category } from '@/lib/types';

export async function getCategories(): Promise<Category[]> {
  const supabase = await createClient();
  const { data } = await supabase.from('categories').select('*').order('name_fr');
  return data || [];
}

export async function getCategoryCounts(): Promise<Record<string, number>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from('businesses')
    .select('category_id')
    .eq('status', 'approved');
  const counts: Record<string, number> = {};
  (data || []).forEach((row: { category_id: string | null }) => {
    if (!row.category_id) return;
    counts[row.category_id] = (counts[row.category_id] || 0) + 1;
  });
  return counts;
}

export async function searchBusinesses(opts: {
  q?: string;
  categorySlug?: string;
  city?: string;
  limit?: number;
}): Promise<Business[]> {
  const supabase = await createClient();

  // Le filtre par catégorie se fait désormais côté SQL via un inner join
  // (categories!inner) plutôt qu'un .filter() JS après coup : ça permet
  // d'appliquer .limit() directement dans la requête. Avant, catégorie +
  // limite était appliqué en JS après avoir rapatrié TOUTES les entreprises
  // approuvées de la base à chaque recherche — un problème de performance
  // qui empire à mesure que le nombre d'entreprises grandit.
  const categoriesSelect = opts.categorySlug ? 'categories!inner(*)' : 'categories(*)';
  let query = supabase
    .from('businesses')
    .select(`*, ${categoriesSelect}`)
    .eq('status', 'approved')
    .order('created_at', { ascending: false });

  if (opts.q) {
    // Escape PostgREST filter special characters so a search containing
    // ",", "(", ")" or "%" doesn't break the .or() filter string or get
    // interpreted as a wildcard.
    const safe = opts.q.replace(/[,()%]/g, '');
    query = query.or(`name.ilike.%${safe}%,description.ilike.%${safe}%`);
  }
  if (opts.city) {
    query = query.ilike('city', `%${opts.city.replace(/[,()%]/g, '')}%`);
  }
  if (opts.categorySlug) {
    query = query.eq('categories.slug', opts.categorySlug);
  }
  if (opts.limit) {
    query = query.limit(opts.limit);
  }

  const { data } = await query;
  return (data || []) as Business[];
}

export async function getBusinessById(id: string): Promise<Business | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('businesses').select('*, categories(*)').eq('id', id).single();
  return (data as Business) || null;
}
