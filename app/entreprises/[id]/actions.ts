'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { friendlyDbError } from '@/lib/errors';

const MAX_REVIEW_LENGTH = 2000;
const MAX_MESSAGE_LENGTH = 5000;

// Vérifie que la fiche existe, est publiée, et n'appartient pas à
// l'utilisateur courant (on ne s'évalue pas et on ne s'écrit pas à soi-même).
async function loadTargetBusiness(supabase: Awaited<ReturnType<typeof createClient>>, businessId: string, userId: string) {
  const { data } = await supabase.from('businesses').select('id, owner_id, status').eq('id', businessId).maybeSingle();
  if (!data || data.status !== 'approved') return { error: 'Cette entreprise est introuvable.' };
  if (data.owner_id === userId) return { error: 'Vous ne pouvez pas faire cette action sur votre propre entreprise.' };
  return { business: data };
}

export async function submitReview(businessId: string, rating: number, comment: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Vous devez être connecté pour laisser un avis.' };

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'Note invalide.' };
  const cleanComment = (comment || '').trim();
  if (!cleanComment) return { error: 'Le commentaire ne peut pas être vide.' };
  if (cleanComment.length > MAX_REVIEW_LENGTH) {
    return { error: `Le commentaire ne doit pas dépasser ${MAX_REVIEW_LENGTH} caractères.` };
  }

  const target = await loadTargetBusiness(supabase, businessId, user.id);
  if ('error' in target) return { error: target.error };

  // Le statut n'est volontairement PAS envoyé : avant, l'upsert forçait
  // status = 'visible', ce qui permettait à un auteur de republier lui-même
  // un avis retiré par un administrateur. Un nouvel avis prend la valeur par
  // défaut 'visible' ; un avis existant garde son statut (aussi garanti par le
  // trigger protect_review_columns côté base).
  const { error } = await supabase
    .from('reviews')
    .upsert(
      { business_id: businessId, author_id: user.id, rating, comment: cleanComment },
      { onConflict: 'business_id,author_id' }
    );

  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath(`/entreprises/${businessId}`);
  revalidatePath('/mon-compte');
  return { success: true };
}

export async function sendBusinessMessage(businessId: string, content: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: 'Vous devez être connecté pour contacter cette entreprise.' };

  const cleanContent = (content || '').trim();
  if (!cleanContent) return { error: 'Le message ne peut pas être vide.' };
  if (cleanContent.length > MAX_MESSAGE_LENGTH) {
    return { error: `Le message ne doit pas dépasser ${MAX_MESSAGE_LENGTH} caractères.` };
  }

  const target = await loadTargetBusiness(supabase, businessId, user.id);
  if ('error' in target) return { error: target.error };

  const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).single();

  const { error } = await supabase.from('messages').insert({
    business_id: businessId,
    sender_id: user.id,
    sender_name: profile?.full_name || user.email,
    sender_email: user.email,
    content: cleanContent,
  });

  if (error) return { error: friendlyDbError(error.message) };
  revalidatePath('/mon-compte');
  return { success: true };
}
