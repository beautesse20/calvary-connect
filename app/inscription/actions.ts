'use server';

import { createClient } from '@/lib/supabase/server';
import { cleanText, isValidEmail, sanitizeFileName } from '@/lib/sanitize';
import { friendlyDbError } from '@/lib/errors';
import type { ProfileType } from '@/lib/types';

export interface RegisterBusinessInput {
  profileType: ProfileType;
  name: string;
  managerName: string;
  city: string;
  phone: string;
  email: string;
  description: string;
  categoryId: string;
  logoUrl: string | null;
  documentPaths: { file_path: string; doc_type: string }[];
}

export async function registerBusiness(input: RegisterBusinessInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { error: 'Vous devez être connecté pour inscrire une entreprise.' };

  const name = cleanText(input.name, 120);
  const email = cleanText(input.email, 200);
  if (!name) return { error: "Le nom de l'entreprise est obligatoire." };
  if (input.profileType !== 'registered' && input.profileType !== 'independent') {
    return { error: 'Type de profil invalide.' };
  }
  if (email && !isValidEmail(email)) return { error: "L'adresse courriel n'est pas valide." };

  // Les chemins de documents et l'URL du logo viennent du navigateur : on
  // vérifie qu'ils pointent bien vers les fichiers que CET utilisateur vient
  // de téléverser (son propre dossier de stockage), et pas vers le fichier
  // de quelqu'un d'autre ou une image hébergée n'importe où.
  const ownFolder = `${user.id}/`;
  const documentPaths = (input.documentPaths || []).filter(
    (d) =>
      typeof d.file_path === 'string' &&
      d.file_path.startsWith(ownFolder) &&
      (d.doc_type === 'enregistrement' || d.doc_type === 'identite')
  );
  const logoPrefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/business-logos/${ownFolder}`;
  const logoUrl = input.logoUrl && input.logoUrl.startsWith(logoPrefix) ? input.logoUrl : null;

  // Le dashboard business (tableau-bord-entreprise) ne charge jamais que la
  // fiche la plus récente d'un propriétaire (limit(1)) — sans ce garde-fou,
  // une 2e inscription sous le même compte rendait la première fiche
  // orpheline : invisible, injoignable, mais potentiellement toujours
  // publiée. On bloque donc ici avant l'insert plutôt que de laisser un état
  // incohérent se créer.
  const { data: existingBusiness } = await supabase
    .from('businesses')
    .select('id')
    .eq('owner_id', user.id)
    .limit(1)
    .maybeSingle();
  if (existingBusiness) {
    return { error: 'Vous avez déjà une entreprise inscrite. Modifiez votre fiche existante depuis votre tableau de bord.' };
  }

  const { data: business, error } = await supabase
    .from('businesses')
    .insert({
      owner_id: user.id,
      name,
      profile_type: input.profileType,
      category_id: input.categoryId || null,
      city: cleanText(input.city, 100) || null,
      description:
        `${cleanText(input.description, 3000)}${input.managerName ? `\n\nResponsable : ${cleanText(input.managerName, 120)}` : ''}`.trim() ||
        null,
      phone: cleanText(input.phone, 40) || null,
      email: email || null,
      logo_url: logoUrl,
      status: 'pending',
      payment_status: 'none',
    })
    .select()
    .single();

  if (error) return { error: friendlyDbError(error.message) };

  if (documentPaths.length > 0) {
    const { error: docsError } = await supabase.from('business_documents').insert(
      documentPaths.map((d) => ({ business_id: business.id, file_path: d.file_path, doc_type: d.doc_type }))
    );
    if (docsError) return { error: friendlyDbError(docsError.message), business };
  }

  // Le profil devient 'business' pour refléter son rôle dans la navigation —
  // mais seulement s'il s'agit d'un simple membre ('user'). Sans cette
  // vérification, un administrateur qui inscrit une entreprise avec sa
  // propre adresse courriel se ferait écraser son rôle 'admin'/'super_admin'
  // par 'business', perdant ainsi son accès au tableau de bord admin.
  const { data: currentProfile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (currentProfile?.role === 'user') {
    await supabase.from('profiles').update({ role: 'business' }).eq('id', user.id);
  }

  return { success: true, businessId: business.id };
}

// Les Server Actions de Next.js n'acceptent pas de manière fiable un objet
// File passé directement comme argument ("Only plain objects, and a few
// built-ins, can be passed to Server Actions. Classes or null prototypes are
// not supported."). On passe donc le fichier à travers un FormData, qui fait
// partie des quelques types intégrés explicitement supportés.
export async function uploadLogo(formData: FormData) {
  try {
    const file = formData.get('file') as File | null;
    if (!file) return { error: 'Fichier manquant.' };

    const supabase = await createClient();
    // On dérive l'utilisateur de sa session plutôt que de faire confiance à
    // un "userId" fourni par le client : sans ça, un appel direct à cette
    // Server Action pouvait construire le chemin de stockage avec l'id de
    // n'importe qui (la policy RLS "logos_owner_insert" l'aurait rejeté,
    // mais autant ne jamais dépendre uniquement de la RLS pour ça).
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: 'Vous devez être connecté.' };

    const path = `${user.id}/${Date.now()}-${sanitizeFileName(file.name)}`;
    const { error } = await supabase.storage.from('business-logos').upload(path, file, {
      contentType: file.type || 'application/octet-stream',
    });
    if (error) return { error: error.message };
    const { data } = supabase.storage.from('business-logos').getPublicUrl(path);
    return { url: data.publicUrl };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Échec de l'envoi du logo." };
  }
}

export async function uploadDocument(formData: FormData) {
  try {
    const file = formData.get('file') as File | null;
    if (!file) return { error: 'Fichier manquant.' };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: 'Vous devez être connecté.' };

    const path = `${user.id}/${Date.now()}-${sanitizeFileName(file.name)}`;
    const { error } = await supabase.storage.from('business-documents').upload(path, file, {
      contentType: file.type || 'application/octet-stream',
    });
    if (error) return { error: error.message };
    return { path };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Échec de l'envoi du document." };
  }
}
