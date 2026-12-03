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

export const SEARCH_PAGE_SIZE = 24;

export async function searchBusinesses(opts: {
  q?: string;
  categorySlug?: string;
  city?: string;
  profileType?: string;
  limit?: number;
  page?: number;
}): Promise<{ businesses: Business[]; total: number }> {
  const supabase = await createClient();

  // Le filtre par catégorie se fait côté SQL via un inner join
  // (categories!inner) plutôt qu'un .filter() JS après coup : ça permet
  // d'appliquer .limit()/.range() directement dans la requête. Avant,
  // catégorie + limite était appliqué en JS après avoir rapatrié TOUTES les
  // entreprises approuvées de la base à chaque recherche — un problème de
  // performance qui empire à mesure que le nombre d'entreprises grandit.
  const categoriesSelect = opts.categorySlug ? 'categories!inner(*)' : 'categories(*)';
  let query = supabase
    .from('businesses')
    .select(`*, ${categoriesSelect}`, { count: 'exact' })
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
  if (opts.profileType === 'registered' || opts.profileType === 'independent') {
    query = query.eq('profile_type', opts.profileType);
  }
  if (opts.categorySlug) {
    query = query.eq('categories.slug', opts.categorySlug);
  }

  // .range() gère la pagination directement en SQL (LIMIT/OFFSET) — jamais
  // de rapatriement de la liste complète, quelle que soit la taille de
  // l'annuaire. `limit` reste supporté seul (ex: page d'accueil, top 6) pour
  // ne pas casser les appels existants qui ne paginent pas.
  if (opts.page && opts.page > 1) {
    const pageSize = opts.limit || SEARCH_PAGE_SIZE;
    const from = (opts.page - 1) * pageSize;
    query = query.range(from, from + pageSize - 1);
  } else if (opts.limit) {
    query = query.limit(opts.limit);
  } else {
    query = query.limit(SEARCH_PAGE_SIZE);
  }

  const { data, count } = await query;
  return { businesses: (data || []) as Business[], total: count || 0 };
}

export async function getBusinessById(id: string): Promise<Business | null> {
  const supabase = await createClient();
  const { data } = await supabase.from('businesses').select('*, categories(*)').eq('id', id).single();
  return (data as Business) || null;
}
