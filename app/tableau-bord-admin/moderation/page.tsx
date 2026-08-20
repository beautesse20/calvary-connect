import { redirect } from 'next/navigation';
import SiteHeader from '@/components/SiteHeader';
import DashSidebar from '@/components/DashSidebar';
import ReviewModerationClient, { type ReviewWithMeta } from '@/components/ReviewModerationClient';
import { createClient } from '@/lib/supabase/server';
import { getLocale } from '@/lib/i18n/get-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';

export const revalidate = 0;

export default async function ReviewModerationPage() {
  const supabase = await createClient();
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/connexion?next=/tableau-bord-admin/moderation');

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!profile || (profile.role !== 'admin' && profile.role !== 'super_admin')) {
    redirect('/');
  }

  // La policy RLS reviews_admin_all autorise l'admin à voir TOUS les avis
  // (visible/flagged/removed), pas seulement les visibles comme sur une
  // fiche publique — nécessaire pour pouvoir republier un avis déjà retiré.
  const { data: reviewsData } = await supabase
    .from('reviews')
    .select('*, businesses(name), profiles(full_name)')
    .order('created_at', { ascending: false });

  const reviews = (reviewsData || []) as unknown as ReviewWithMeta[];

  return (
    <>
      <SiteHeader />
      <div className="dash-shell">
        <DashSidebar
          items={[
            {
              href: '/tableau-bord-admin',
              label: dict.dashboardAdmin.sidebarPending,
              active: false,
              icon: (
                <svg className="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
              ),
            },
            {
              href: '/tableau-bord-admin/moderation',
              label: dict.dashboardAdmin.sidebarReviews,
              active: true,
              icon: (
                <svg className="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              ),
            },
          ]}
        />
        <ReviewModerationClient reviews={reviews} />
      </div>
    </>
  );
}
