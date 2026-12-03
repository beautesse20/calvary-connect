import type { Metadata } from 'next';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import SearchBar from '@/components/SearchBar';
import BusinessCard from '@/components/BusinessCard';
import { createClient } from '@/lib/supabase/server';
import { getCategories, searchBusinesses, SEARCH_PAGE_SIZE } from '@/lib/data/businesses';
import { getLocale } from '@/lib/i18n/get-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import { quote } from '@/lib/format';

export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return locale === 'en'
    ? { title: 'Search businesses | Calvary Connect', description: 'Search the Calvary Connect business directory.' }
    : { title: 'Rechercher une entreprise | Calvary Connect', description: "Recherchez dans l'annuaire d'entreprises Calvary Connect." };
}

export default async function RecherchePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categorie?: string; ville?: string; profil?: string; page?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const page = Math.max(1, parseInt(params.page || '1', 10) || 1);

  const [categories, { businesses, total }] = await Promise.all([
    getCategories(),
    searchBusinesses({ q: params.q, categorySlug: params.categorie, city: params.ville, profileType: params.profil, page }),
  ]);

  const activeCategory = categories.find((c) => c.slug === params.categorie);
  const resultWord = total === 1 ? dict.search.resultCount : dict.search.resultCountPlural;
  const totalPages = Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE));

  // Préserve q/categorie/ville dans les liens de pagination.
  const pageHref = (p: number) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.categorie) sp.set('categorie', params.categorie);
    if (params.ville) sp.set('ville', params.ville);
    if (params.profil) sp.set('profil', params.profil);
    if (p > 1) sp.set('page', String(p));
    const qs = sp.toString();
    return qs ? `/recherche?${qs}` : '/recherche';
  };

  return (
    <>
      <SiteHeader />
      <section className="hero" style={{ paddingBottom: 24 }}>
        <div className="container">
          <div className="kicker">{dict.search.results}</div>
          <h1 style={{ fontSize: 32 }}>
            {activeCategory
              ? (locale === 'en' ? activeCategory.name_en : activeCategory.name_fr)
              : params.q
                ? `${dict.search.searchFor} : ${quote(params.q, locale)}`
                : params.profil === 'registered'
                  ? dict.business.registered
                  : params.profil === 'independent'
                    ? dict.business.independent
                    : params.ville
                      ? `${dict.search.allBusinesses} · ${params.ville}`
                      : dict.search.allBusinesses}
          </h1>
          <p className="lede">
            {total} {resultWord} {dict.search.inDirectory}
          </p>
          <SearchBar
            initialQuery={params.q}
            initialCity={params.ville}
            categorySlug={params.categorie}
            profileType={params.profil}
          />
        </div>
      </section>

      <section className="section">
        <div className="container">
          {businesses.length === 0 ? (
            <div className="empty-state">
              <h3>{dict.search.noResults}</h3>
              <p>{dict.search.noResultsText}</p>
            </div>
          ) : (
            <>
              <div className="results-grid">
                {businesses.map((b) => (
                  <BusinessCard key={b.id} business={b} loggedIn={Boolean(user)} locale={locale} />
                ))}
              </div>
              {totalPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, marginTop: 32 }}>
                  {page > 1 ? (
                    <Link href={pageHref(page - 1)} className="btn btn-outline btn-sm">
                      {dict.search.prevPage}
                    </Link>
                  ) : (
                    <span className="btn btn-outline btn-sm" style={{ opacity: 0.4, pointerEvents: 'none' }}>
                      {dict.search.prevPage}
                    </span>
                  )}
                  <span style={{ color: 'var(--muted)', fontSize: 14 }}>
                    {dict.search.page} {page}/{totalPages}
                  </span>
                  {page < totalPages ? (
                    <Link href={pageHref(page + 1)} className="btn btn-outline btn-sm">
                      {dict.search.nextPage}
                    </Link>
                  ) : (
                    <span className="btn btn-outline btn-sm" style={{ opacity: 0.4, pointerEvents: 'none' }}>
                      {dict.search.nextPage}
                    </span>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
