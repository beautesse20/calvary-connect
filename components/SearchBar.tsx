'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { IconSearch } from './icons';
import { useLocale } from './LocaleProvider';

export default function SearchBar({
  initialQuery = '',
  initialCity = '',
  categorySlug,
  profileType,
}: {
  initialQuery?: string;
  initialCity?: string;
  categorySlug?: string;
  profileType?: string;
}) {
  const router = useRouter();
  const { dict } = useLocale();
  const [q, setQ] = useState(initialQuery);
  const [city, setCity] = useState(initialCity);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city.trim()) params.set('ville', city.trim());
    // Garde la catégorie / le type de profil déjà choisis quand on affine
    // la recherche depuis la page de résultats.
    if (categorySlug) params.set('categorie', categorySlug);
    if (profileType) params.set('profil', profileType);
    const qs = params.toString();
    router.push(qs ? `/recherche?${qs}` : '/recherche');
  }

  return (
    <form className="search-card" onSubmit={handleSubmit} role="search">
      <IconSearch className="i" width={20} height={20} />
      <input
        type="text"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={dict.home.searchPlaceholder}
        aria-label={dict.home.searchButton}
      />
      <input
        type="text"
        className="search-city"
        value={city}
        onChange={(e) => setCity(e.target.value)}
        placeholder={dict.home.cityPlaceholder}
        aria-label={dict.home.cityPlaceholder}
      />
      <button className="btn btn-primary btn-lg" type="submit">
        {dict.home.searchButton}
      </button>
    </form>
  );
}
