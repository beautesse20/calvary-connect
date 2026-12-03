import { redirect } from 'next/navigation';
import SiteHeader from '@/components/SiteHeader';
import DashSidebar from '@/components/DashSidebar';
import AdminDashboardClient from '@/components/AdminDashboardClient';
import { createClient } from '@/lib/supabase/server';
import { getLocale } from '@/lib/i18n/get-locale';
import { getDictionary } from '@/lib/i18n/dictionaries';
import type { Business, BusinessDocument, Message } from '@/lib/types';

export const revalidate = 0;

export default async function TableauBordAdminPage() {
  const supabase = await createClient();
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect('/connexion?next=/tableau-bord-admin');

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (!profile || (profile.role !== 'admin' && profile.role !== 'super_admin')) {
    redirect('/');
  }

  const [{ data: pendingData }, { data: activeData }, { data: documentsData }, { data: contactData }] = await Promise.all([
    supabase.from('businesses').select('*, categories(*)').eq('status', 'pending').order('created_at', { ascending: true }),
    supabase
      .from('businesses')
      .select('*, categories(*)')
      .in('status', ['approved', 'deactivated', 'suspended', 'rejected'])
      .order('updated_at', { ascending: false }),
    // Plus récent en premier : quand une entreprise remplace un document,
    // c'est la nouvelle version que l'admin doit voir (avant, .find()
    // tombait sur la plus ancienne).
    supabase.from('business_documents').select('*').order('uploaded_at', { ascending: false }),
    // Messages du formulaire de contact général (sans entreprise destinataire) :
    // jusqu'ici ils étaient enregistrés mais affichés nulle part.
    supabase
      .from('messages')
      .select('*')
      .is('business_id', null)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  // Le bucket "business-documents" est privé : on génère une URL signée
  // (valable 1h) pour chaque document afin que l'admin puisse le consulter
  // depuis le tableau de bord.
  const documents: BusinessDocument[] = await Promise.all(
    (documentsData || []).map(async (d) => {
      const { data: signed } = await supabase.storage.from('business-documents').createSignedUrl(d.file_path, 3600);
      return { ...d, signedUrl: signed?.signedUrl || null } as BusinessDocument;
    })
  );

  return (
    <>
      <SiteHeader />
      <div className="dash-shell">
        <DashSidebar
          items={[
            {
              href: '/tableau-bord-admin',
              label: dict.dashboardAdmin.sidebarPending,
              active: true,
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
              active: false,
              icon: (
                <svg className="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              ),
            },
          ]}
        />
        <AdminDashboardClient
          pending={(pendingData || []) as Business[]}
          active={(activeData || []) as Business[]}
          documents={documents}
          contactMessages={(contactData || []) as Message[]}
        />
      </div>
    </>
  );
}
