'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { cleanText, isValidEmail, normalizeWebsite, sanitizeFileName } from '@/lib/sanitize';
import { friendlyDbError } from '@/lib/errors';

export async function updateMyBusiness(
  businessId: string,
  fields: {
    name: string;
    city: string;
    phone: string;
    email: string;
    website: string;
    description: string;
    categoryId: string;
  }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Non connecté.' };

  const { data: existing } = await supabase.from('businesses').select('owner_id, status').eq('id', businessId).single();
  if (!existing || existing.owner_id !== user.id) return { error: 'Fiche introuvable.' };

  const name = cleanText(fields.name, 120);
  const email = cleanText(fields.email, 200);
  const website = normalizeWebsite(cleanText(fields.website, 300));
  if (!name) return { error: "Le nom de l'entreprise est obligatoire." };
  if (email && !isValidEmail(email)) return { error: "L'adresse courriel n'est pas valide." };
  if (website === null) return { error: "L'adresse du site web n'est pas valide (ex. https://monsite.ca)." };

  // Toute modification d'une fiche déjà tranchée (approuvée OU refusée) la
  // renvoie en file d'attente admin. Sans le cas 'rejected' ici, une fiche
  // refusée restait bloquée à ce statut pour toujours : le propriétaire
  // pouvait corriger son annonce mais elle ne repassait jamais devant
  // l'admin (le trigger protect_business_admin_columns autorise justement
  // ce retour à 'pending' côté base, mais l'app ne l'utilisait que pour le
  // cas 'approved').
  const needsReReview = existing.status === 'approved' || existing.status === 'rejected';

  const { error } = await supabase
    .from('businesses')
    .update({
      name,
      city: cleanText(fields.city, 100) || null,
      phone: cleanText(fields.phone, 40) || null,
      email: email || null,
      website: website || null,
      description: cleanText(fields.description, 3000) || null,
      category_id: fields.categoryId || null,
      // rejection_reason n'a pas besoin d'être remis à zéro ici : le trigger
      // protect_business_admin_columns (base de données) le reverte de
      // toute façon pour tout update non-admin — il n'est réellement effacé
      // qu'au moment où un admin approuve ou rejette à nouveau la fiche.
      status: needsReReview ? 'pending' : existing.status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', businessId);

  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-entreprise');
  return { success: true, revalidationTriggered: needsReReview };
}

async function assertOwnsBusiness(supabase: Awaited<ReturnType<typeof createClient>>, businessId: string, userId: string) {
  const { data: existing } = await supabase.from('businesses').select('owner_id').eq('id', businessId).single();
  return !!existing && existing.owner_id === userId;
}

export async function markMessageRead(messageId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Non connecté.' };

  const { data: msg } = await supabase.from('messages').select('business_id').eq('id', messageId).single();
  if (!msg || !(await assertOwnsBusiness(supabase, msg.business_id as string, user.id))) {
    return { error: 'Message introuvable.' };
  }

  const { error } = await supabase.from('messages').update({ status: 'read' }).eq('id', messageId);
  if (error) return { error: friendlyDbError(error.message) };

  revalidatePath('/tableau-bord-entreprise');
  revalidatePath('/tableau-bord-entreprise/messagerie');
  return { success: true };
}

export async function replyToMessage(messageId: string, replyContent: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Non connecté.' };
  if (!replyContent.trim()) return { error: 'La réponse ne peut pas être vide.' };
  if (replyContent.length > 5000) return { error: 'La réponse ne doit pas dépasser 5000 caractères.' };

  const { data: msg } = await supabase.from('messages').select('business_id').eq('id', messageId).single();
  if (!msg || !(await assertOwnsBusiness(supabase, msg.business_id as string, user.id))) {
    return { error: 'Message introuvable.' };
  }

  const { error } = await supabase
    .from('messages')
    .update({ reply_content: replyContent.trim(), replied_at: new Date().toISOString(), status: 'read' })
    .eq('id', messageId);

  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/tableau-bord-entreprise/messagerie');
  revalidatePath('/mon-compte');
  return { success: true };
}

export async function updateBusinessLogo(formData: FormData) {
  try {
    const file = formData.get('file') as File | null;
    const businessId = formData.get('businessId') as string | null;
    if (!file || !businessId) return { error: 'Fichier manquant.' };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: 'Non connecté.' };
    if (!(await assertOwnsBusiness(supabase, businessId, user.id))) return { error: 'Fiche introuvable.' };

    const path = `${user.id}/${Date.now()}-${sanitizeFileName(file.name)}`;
    const { error: uploadError } = await supabase.storage.from('business-logos').upload(path, file, {
      contentType: file.type || 'application/octet-stream',
    });
    if (uploadError) return { error: friendlyDbError(uploadError.message) };

    const { data } = supabase.storage.from('business-logos').getPublicUrl(path);
    const { error } = await supabase.from('businesses').update({ logo_url: data.publicUrl }).eq('id', businessId);
    if (error) return { error: friendlyDbError(error.message) };

    revalidatePath('/tableau-bord-entreprise');
    return { success: true, url: data.publicUrl };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Échec de l'envoi du logo." };
  }
}

export async function addBusinessDocument(formData: FormData) {
  try {
    const file = formData.get('file') as File | null;
    const businessId = formData.get('businessId') as string | null;
    const docType = formData.get('docType') as string | null;
    if (!file || !businessId || !docType) return { error: 'Fichier manquant.' };
    if (docType !== 'enregistrement' && docType !== 'identite') return { error: 'Type de document invalide.' };

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: 'Non connecté.' };
    if (!(await assertOwnsBusiness(supabase, businessId, user.id))) return { error: 'Fiche introuvable.' };

    const path = `${user.id}/${Date.now()}-${sanitizeFileName(file.name)}`;
    const { error: uploadError } = await supabase.storage.from('business-documents').upload(path, file, {
      contentType: file.type || 'application/octet-stream',
    });
    if (uploadError) return { error: friendlyDbError(uploadError.message) };

    const { error } = await supabase
      .from('business_documents')
      .insert({ business_id: businessId, file_path: path, doc_type: docType });
    if (error) return { error: friendlyDbError(error.message) };

    revalidatePath('/tableau-bord-entreprise');
    return { success: true };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Échec de l'envoi du document." };
  }
}
